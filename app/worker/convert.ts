import { releaseCredit } from "./credits.ts";
import { sanitizeSvg } from "./sanitize.ts";

interface GpuJob {
  id: string;
  status: "IN_QUEUE" | "IN_PROGRESS" | "COMPLETED" | "FAILED" | "CANCELLED" | "TIMED_OUT";
  output?: { svg?: unknown };
}

const MAX_ATTEMPTS = 3; // 1 + max_retries in wrangler.jsonc
const POLL_MS = 2_000;
const MAX_WAIT_MS = 14 * 60_000; // a queue consumer may run for 15 minutes

class GpuRejected extends Error {} // a 4xx answer: asking again right away does not help
class StillRunning extends Error {}

export async function handleConversion(message: Message<{ jobId: string }>, env: Env) {
  const { jobId } = message.body;
  try {
    await convert(jobId, env);
  } catch (error) {
    console.error(JSON.stringify({ message: "conversion attempt failed", jobId, attempt: message.attempts, error: String(error) }));
    if (message.attempts < MAX_ATTEMPTS) message.retry();
    else await finish(jobId, "failed", error instanceof StillRunning ? "timed_out" : "gpu_unavailable", env);
  }
}

async function convert(jobId: string, env: Env) {
  const job = await env.DB.prepare("SELECT user_id, upload_id, state, gpu_job_id FROM jobs WHERE id = ?")
    .bind(jobId)
    .first<{ user_id: string; upload_id: string; state: string; gpu_job_id: string | null }>();
  // Queues deliver at least once: a repeated message must not touch a finished job or start a second GPU job.
  if (!job || !["queued", "running"].includes(job.state)) return;
  const gpuJobId = job.gpu_job_id ?? (await submit(jobId, `uploads/${job.user_id}/${job.upload_id}`, env));

  const deadline = Date.now() + MAX_WAIT_MS;
  while (Date.now() < deadline) {
    // An outage while polling must not use up the attempts: the GPU job goes on and is paid for.
    const poll = await gpu(env, `/status/${gpuJobId}`).catch((error) => {
      if (error instanceof GpuRejected) throw error;
      console.warn(JSON.stringify({ message: "GPU poll failed", jobId, error: String(error) }));
    });
    const { status, output } = poll ?? {};
    if (status === "COMPLETED") {
      let svg;
      try {
        svg = sanitizeSvg(String(output?.svg));
      } catch (error) {
        console.error(JSON.stringify({ message: "result refused", jobId, reason: (error as Error).message }));
        return finish(jobId, "failed", "conversion_failed", env);
      }
      await env.FILES.put(`results/${jobId}.svg`, svg);
      return finish(jobId, "succeeded", null, env);
    }
    if (status === "TIMED_OUT") return finish(jobId, "failed", "timed_out", env);
    if (status === "FAILED" || status === "CANCELLED") return finish(jobId, "failed", "conversion_failed", env);
    if (status === "IN_PROGRESS") {
      await env.DB.prepare("UPDATE jobs SET state = 'running' WHERE id = ? AND state = 'queued'").bind(jobId).run();
    }
    await scheduler.wait(POLL_MS);
  }
  throw new StillRunning("GPU job still not finished");
}

async function submit(jobId: string, upload: string, env: Env) {
  const image = await env.FILES.get(upload);
  if (!image) throw new Error("upload is gone");
  // shortcut: RunPod caps a /run request at 10 MB, about 7.5 MB of image as base64; send a link instead with #33
  const body = JSON.stringify({ input: { image: new Uint8Array(await image.arrayBuffer()).toBase64() } });
  const { id } = await gpu(env, "/run", { method: "POST", headers: { "Content-Type": "application/json" }, body });
  await env.DB.prepare("UPDATE jobs SET gpu_job_id = ? WHERE id = ?").bind(id, jobId).run();
  return id;
}

export const finish = (jobId: string, state: "succeeded" | "failed", error: string | null, env: Env) =>
  env.DB.batch([
    env.DB.prepare("UPDATE jobs SET state = ?, error = ? WHERE id = ? AND state IN ('queued', 'running')").bind(state, error, jobId),
    releaseCredit(jobId, env),
  ]);

async function gpu(env: Env, path: string, init?: RequestInit) {
  const response = await fetch(env.GPU_URL + path, { ...init, signal: AbortSignal.timeout(30_000) });
  if (!response.ok) {
    const message = `GPU endpoint answered ${response.status}`;
    throw response.status < 500 ? new GpuRejected(message) : new Error(message);
  }
  return response.json<GpuJob>();
}
