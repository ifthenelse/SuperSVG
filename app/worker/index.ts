import { createSession, currentUser, endSession, sendSignInLink, type User } from "./auth.ts";
import { finish, handleConversion } from "./convert.ts";
import { BALANCE, balance, reserveCredit } from "./credits.ts";
import openapi from "./openapi.json";
import { inspectImage } from "./image.ts";
import { problem } from "./problem.ts";

interface Job {
  id: string;
  upload_id: string;
  state: string;
  error: string | null;
  created_at: string;
}

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const MAX_PIXELS = 4_000_000;
const UUID = "[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}";

export default {
  async fetch(request, env) {
    try {
      return await route(request, env);
    } catch (error) {
      console.error(JSON.stringify({ message: "unhandled error", error: String(error) }));
      return problem(500, "internal_error", "Something went wrong. Please try again.");
    }
  },

  async queue(batch, env) {
    for (const message of batch.messages) await handleConversion(message, env);
  },
} satisfies ExportedHandler<Env, { jobId: string }>;

async function route(request: Request, env: Env) {
  const { protocol, hostname, pathname, origin } = new URL(request.url);
  if (protocol === "http:" && hostname !== "localhost") {
    return problem(403, "https_required", "Open this page with https:// in its address.");
  }
  // Browsers name the page a request comes from: another site must not sign a visitor in or act for them.
  // Older browsers send only Origin.
  const foreign =
    !["same-origin", null].includes(request.headers.get("Sec-Fetch-Site")) || ![origin, null].includes(request.headers.get("Origin"));
  if (request.method !== "GET" && foreign) {
    return problem(403, "cross_site_request", "This request came from another site.");
  }
  const target = `${request.method} ${pathname}`;
  if (target === "POST /v1/sign-in-links") return sendSignInLink(request, env);
  if (target === "POST /v1/session") return createSession(request, env);
  if (target === "DELETE /v1/session") return endSession(request, env);
  if (target === "GET /v1/openapi.json") return Response.json(openapi);

  const user = await currentUser(request, env);
  if (target === "GET /v1/session") return Response.json({ email: user?.email ?? null });
  if (!user) return problem(401, "sign_in_required", "You are not signed in. Reload the page to sign in.");
  if (target === "GET /v1/credits") return Response.json({ balance: await balance(user.id, env) });
  if (target === "POST /v1/uploads") return createUpload(request, user, env);
  if (target === "POST /v1/jobs") return createJob(request, user, env);
  const [, id, download] = target.match(`^GET /v1/jobs/(${UUID})(/download)?$`) ?? [];
  if (!id) return problem(404, "not_found", "There is nothing at this address.");

  const job = await env.DB.prepare("SELECT * FROM jobs WHERE id = ? AND user_id = ?").bind(id, user.id).first<Job>();
  if (!job) return problem(404, "job_not_found", "This conversion does not exist.");
  return download ? downloadResult(job, env) : Response.json(toJson(job));
}

async function createUpload(request: Request, user: User, env: Env) {
  const unsupported = () => problem(415, "unsupported_type", "Only PNG and JPEG images can be converted.");
  if (!["image/png", "image/jpeg"].includes(request.headers.get("Content-Type") ?? "")) return unsupported();
  const length = request.headers.get("Content-Length");
  if (!length) return problem(411, "length_required", "Send the Content-Length of the image.");
  const size = Number(length);
  if (!size) return problem(400, "empty_upload", "The file is empty.");
  if (size > MAX_UPLOAD_BYTES) return problem(413, "too_large", "The file is larger than 10 MB.");
  // Everything is checked here, so a refused file is never stored and never reaches the GPU.
  const bytes = new Uint8Array(await request.arrayBuffer());
  const image = inspectImage(bytes);
  if (!image) return unsupported();
  if (!image.width || !image.height) return problem(400, "unreadable_image", "The image is damaged or incomplete and cannot be read.");
  if (image.width * image.height > MAX_PIXELS) {
    return problem(413, "too_many_pixels", "The image has more than 4 megapixels, such as 2000 × 2000. Make it smaller and try again.");
  }
  const uploadId = crypto.randomUUID();
  await env.FILES.put(`uploads/${user.id}/${uploadId}`, bytes);
  return Response.json({ uploadId }, { status: 201 });
}

async function createJob(request: Request, user: User, env: Env) {
  const key = request.headers.get("Idempotency-Key") ?? "";
  if (!key || key.length > 255) {
    return problem(400, "idempotency_key_required", "Send an Idempotency-Key header of 1 to 255 characters, new for each conversion.");
  }
  const body = await request.json<{ uploadId?: unknown } | null>().catch(() => null);
  const uploadId = body?.uploadId;
  if (typeof uploadId !== "string" || !uploadId.match(`^${UUID}$`)) {
    return problem(400, "invalid_request", "Send a JSON body with the uploadId of an uploaded image.");
  }
  if (!(await env.FILES.head(`uploads/${user.id}/${uploadId}`))) {
    return problem(404, "upload_not_found", "This upload does not exist.");
  }
  const id = crypto.randomUUID();
  // The balance is checked in the statement that creates the job, so that requests at the same moment cannot overspend.
  const [created] = await env.DB.batch<Job>([
    env.DB.prepare(
      `INSERT INTO jobs (user_id, id, upload_id, idempotency_key, created_at) SELECT ?1, ?2, ?3, ?4, ?5 WHERE ${BALANCE} > 0
       ON CONFLICT (user_id, idempotency_key) DO NOTHING RETURNING *`,
    ).bind(user.id, id, uploadId, key, new Date().toISOString()),
    reserveCredit(id, env),
  ]);
  const job = created!.results[0];
  if (!job) {
    const earlier = await env.DB.prepare("SELECT * FROM jobs WHERE user_id = ? AND idempotency_key = ?").bind(user.id, key).first<Job>();
    if (!earlier) return problem(402, "no_credits", "You have no conversions left.");
    if (earlier.upload_id !== uploadId) {
      return problem(422, "idempotency_key_reused", "This Idempotency-Key was already used for another image.");
    }
    return Response.json(toJson(earlier), { status: 202 });
  }
  try {
    await env.CONVERSIONS.send({ jobId: id });
  } catch (error) {
    await finish(id, "failed", "gpu_unavailable", env);
    throw error;
  }
  return Response.json(toJson(job), { status: 202 });
}

async function downloadResult(job: Job, env: Env) {
  const result = job.state === "succeeded" && (await env.FILES.get(`results/${job.id}.svg`));
  if (!result) return problem(409, "job_not_succeeded", "This conversion has no result to download.");
  // The SVG is sanitized before it is stored. These headers are a second barrier: a browser never opens it as a page here.
  return new Response(result.body, {
    headers: {
      "Content-Type": "image/svg+xml",
      "Cache-Control": "private, no-store",
      "Content-Disposition": `attachment; filename="${job.id}.svg"`,
      "Content-Security-Policy": "sandbox; default-src 'none'",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

const toJson = (job: Job) => ({
  id: job.id,
  state: job.state,
  createdAt: job.created_at,
  ...(job.error && { error: job.error }),
});
