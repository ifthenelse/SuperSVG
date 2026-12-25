import { applyD1Migrations, createExecutionContext, createMessageBatch, type D1Migration, getQueueResult } from "cloudflare:test";
import { env, exports } from "cloudflare:workers";
import { beforeAll, expect, test, vi } from "vitest";
import worker from "../worker/index.ts";

beforeAll(() => applyD1Migrations(env.DB, (env as typeof env & { TEST_MIGRATIONS: D1Migration[] }).TEST_MIGRATIONS));

let user: string; // the session cookie most tests use
beforeAll(async () => {
  user = await signIn("user@example.com");
});

const outbox = new Map<string, string>(); // the last email text sent to each address
const EMAIL = {
  send: async ({ to, text }: { to: string; text: string }) => {
    outbox.set(to, text);
    return { messageId: "fake" };
  },
} as unknown as SendEmail;

const requestLink = (email: unknown) =>
  worker.fetch(new Request("https://app.test/v1/sign-in-links", { method: "POST", body: JSON.stringify({ email }) }), { ...env, EMAIL });

const linkToken = (email: string) => outbox.get(email)!.match(/https:\/\/app\.test\/#sign-in=(\S+)/)![1];

const useToken = (token: unknown) => api("/v1/session", { method: "POST", body: JSON.stringify({ token }) }, "");

async function signIn(email: string) {
  expect((await requestLink(email)).status).toBe(202);
  const response = await useToken(linkToken(email.trim().toLowerCase()));
  expect(response.status).toBe(201);
  return response.headers.get("Set-Cookie")!.split(";")[0]!;
}

const session = async (cookie: string) => (await api("/v1/session", {}, cookie)).json();

function api(path: string, init?: RequestInit, cookie = user) {
  const request = new Request(`https://app.test${path}`, init);
  request.headers.set("Cookie", cookie);
  return exports.default.fetch(request);
}

async function upload(bytes = "a png", cookie = user) {
  const response = await api("/v1/uploads", { method: "POST", headers: { "Content-Type": "image/png" }, body: bytes }, cookie);
  expect(response.status).toBe(201);
  return ((await response.json()) as { uploadId: string }).uploadId;
}

async function submit(uploadId: string, cookie = user) {
  const response = await api("/v1/jobs", { method: "POST", body: JSON.stringify({ uploadId }) }, cookie);
  expect(response.status).toBe(202);
  return (await response.json()) as { id: string; state: string };
}

const getJob = async (id: string, cookie = user) => (await api(`/v1/jobs/${id}`, {}, cookie)).json() as Promise<{ state: string; error?: string }>;

const finished = (id: string, cookie = user) =>
  vi.waitUntil(
    async () => {
      const job = await getJob(id, cookie);
      return !["queued", "running"].includes(job.state) && job;
    },
    { timeout: 12_000, interval: 50 },
  );

test("an emailed link signs a new user in", async () => {
  expect(await session("")).toEqual({ email: null });

  const cookie = await signIn("new@example.com");

  expect(await session(cookie)).toEqual({ email: "new@example.com" });
});

test("signing in again, on another device and with other capitals, reaches the same jobs", async () => {
  const phone = await signIn("two.devices@example.com");
  const { id } = await submit(await upload("a png", phone), phone);

  const laptop = await signIn("Two.Devices@Example.com ");

  expect((await api(`/v1/jobs/${id}`, {}, laptop)).status).toBe(200);
});

test("a sign-in link works once", async () => {
  await signIn("once@example.com");

  const again = await useToken(linkToken("once@example.com"));

  expect(again.status).toBe(400);
  expect(again.headers.get("Set-Cookie")).toBeNull();
  expect(await again.json()).toMatchObject({ error: { code: "invalid_link" } });
});

test("signing out ends the session", async () => {
  const cookie = await signIn("leaves@example.com");

  const response = await api("/v1/session", { method: "DELETE" }, cookie);

  expect(response.status).toBe(204);
  expect(response.headers.get("Set-Cookie")).toMatch(/^session=;.*Max-Age=0/);
  expect(await session(cookie)).toEqual({ email: null });
});

test("the session cookie is out of reach of scripts, other sites and plain HTTP", async () => {
  await requestLink("cookie@example.com");
  const response = await useToken(linkToken("cookie@example.com"));

  expect(response.headers.get("Set-Cookie")).toMatch(/; HttpOnly; SameSite=Lax; Max-Age=2592000; Secure$/);
});

test("another site cannot sign a visitor in", async () => {
  await requestLink("lured@example.com");
  const body = JSON.stringify({ token: linkToken("lured@example.com") });

  const response = await api("/v1/session", { method: "POST", body, headers: { "Sec-Fetch-Site": "cross-site" } }, "");

  expect(response.status).toBe(403);
  expect(response.headers.get("Set-Cookie")).toBeNull();
});

test("no sign-in link is sent over plain HTTP", async () => {
  const body = JSON.stringify({ email: "plain@example.com" });
  const response = await worker.fetch(new Request("http://app.test/v1/sign-in-links", { method: "POST", body }), { ...env, EMAIL });

  expect(response.status).toBe(403);
  expect(outbox.has("plain@example.com")).toBe(false);
});

// Not concurrent, so that no other test sees the moved clock.
test("links last 15 minutes and sessions 30 days", { concurrent: false }, async () => {
  const start = Date.now();
  const minute = 60_000;
  const day = 24 * 60 * minute;
  try {
    await requestLink("late@example.com");
    vi.useFakeTimers({ toFake: ["Date"], now: start + 16 * minute });
    expect((await useToken(linkToken("late@example.com"))).status).toBe(400);

    vi.setSystemTime(start);
    const cookie = await signIn("late@example.com");
    vi.setSystemTime(start + 29 * day);
    expect(await session(cookie)).toEqual({ email: "late@example.com" });
    vi.setSystemTime(start + 31 * day);
    expect(await session(cookie)).toEqual({ email: null });
  } finally {
    vi.useRealTimers();
  }
});

test("nobody else can reach a user's upload, job or result", async () => {
  const owner = await signIn("owner@example.com");
  const uploadId = await upload("private", owner);
  const { id } = await submit(uploadId, owner);
  await finished(id, owner);
  const other = await signIn("other@example.com");

  const theirJob = await api("/v1/jobs", { method: "POST", body: JSON.stringify({ uploadId }) }, other);
  expect(theirJob.status).toBe(404);
  expect(await theirJob.json()).toMatchObject({ error: { code: "upload_not_found" } });
  for (const path of [`/v1/jobs/${id}`, `/v1/jobs/${id}/download`]) {
    const response = await api(path, {}, other);
    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({ error: { code: "job_not_found" } });
    expect((await api(path, {}, "")).status).toBe(401);
  }
});

test("an uploaded image becomes a downloadable SVG", async () => {
  const job = await submit(await upload());
  expect(job.state).toBe("queued");

  expect(await finished(job.id)).toMatchObject({ id: job.id, state: "succeeded" });

  const download = await api(`/v1/jobs/${job.id}/download`);
  expect(download.status).toBe(200);
  expect(download.headers.get("Content-Type")).toBe("image/svg+xml");
  expect(download.headers.get("Content-Disposition")).toMatch(/^attachment/);
  expect(await download.text()).toContain("<circle");
});

test.each(["gpu-blips", "gpu-rejects-poll"])("%s while the GPU works: the job still succeeds with one GPU job", async (outcome) => {
  const { id } = await submit(await upload(outcome));

  expect(await finished(id)).toMatchObject({ state: "succeeded" });
  expect(await (await api(`/v1/jobs/${id}/download`)).text()).toContain("run 1");
});

test("a GPU without capacity is tried again", async () => {
  const { id } = await submit(await upload("gpu-busy"));

  expect(await finished(id)).toMatchObject({ state: "succeeded" });
});

test("a repeated queue message does not convert a finished job again", async () => {
  const { id } = await submit(await upload("delivered twice"));
  await finished(id);

  const context = createExecutionContext();
  const batch = createMessageBatch<{ jobId: string }>("supersvg-conversions", [
    { id: "again", timestamp: new Date(), body: { jobId: id }, attempts: 1 },
  ]);
  await worker.queue(batch, env);
  expect((await getQueueResult(batch, context)).retryMessages).toEqual([]);

  expect(await getJob(id)).toMatchObject({ state: "succeeded" });
  expect(await (await api(`/v1/jobs/${id}/download`)).text()).toContain("run 1");
});

test("a job is running while the GPU works on it", async () => {
  const { id } = await submit(await upload("gpu-slow"));

  await vi.waitUntil(async () => (await getJob(id)).state === "running", { timeout: 8000, interval: 50 });
  expect((await api(`/v1/jobs/${id}/download`)).status).toBe(409);

  expect(await finished(id)).toMatchObject({ state: "succeeded" });
});

test.each([
  ["gpu-fails", "conversion_failed"],
  ["gpu-invalid-svg", "conversion_failed"],
  ["gpu-not-svg", "conversion_failed"],
  ["gpu-times-out", "timed_out"],
  ["gpu-down", "gpu_unavailable"],
])("a conversion ending in %s fails the job with %s", async (outcome, error) => {
  const { id } = await submit(await upload(outcome));

  expect(await finished(id)).toMatchObject({ state: "failed", error });
  const download = await api(`/v1/jobs/${id}/download`);
  expect(download.status).toBe(409);
  expect(await download.json()).toMatchObject({ error: { code: "job_not_succeeded" } });
});

const svg = (content: string, attributes = "") => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"${attributes}>${content}</svg>`;

test("an SVG with everything the model draws is delivered unchanged, without its notes", async () => {
  const drawing = svg(
    `<title>Logo &amp; name</title>
<defs>
  <linearGradient id="a-1" gradientUnits="userSpaceOnUse" x1="0" x2="9"><stop offset="50%" stop-color="#fff" stop-opacity=".5"/></linearGradient>
  <pattern id="p" width="2" height="2" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><use href="#dot"/></pattern>
  <filter id="blur"><feGaussianBlur stdDeviation="1.5"/></filter>
  <clipPath id="c"><rect width="9" height="9" rx="1"/></clipPath>
  <circle id="dot" cx="1" cy="1" r="1e-1"/>
</defs>
<g transform="translate(1, 2) scale(-1 1)" clip-path="url(#c)" filter="url(#blur)" fill="none"><path d="M0,0L9 9-1.5z" fill="url(#a-1)" stroke="rgb(1, 2, 3)"/></g>
<text x="1" y="2" font-family="Arial, 'Microsoft YaHei', sans-serif">https://example.com <tspan dx="1">onload=1</tspan></text>`,
    ' width="1024" height="1024"',
  );
  const { id } = await submit(await upload(`gpu-returns ${drawing.replace("<text", '<text data-ocr="a: b/c" aria-label="x"')}`));

  expect(await finished(id)).toMatchObject({ state: "succeeded" });
  expect(await (await api(`/v1/jobs/${id}/download`)).text()).toBe(drawing);
});

test.each([
  ["a script", svg("<script>alert(1)</script>")],
  ["a script with a namespace prefix", svg('<s:script xmlns:s="http://www.w3.org/2000/svg">alert(1)</s:script>')],
  ["an event handler", svg("", ' onload="alert(1)"')],
  ["an event handler on a new line", svg("<path\nonclick\n=\n'alert(1)'/>")],
  ["an embedded page", svg('<foreignObject><body xmlns="http://www.w3.org/1999/xhtml"/></foreignObject>')],
  ["an embedded raster", svg('<image href="data:image/png;base64,AAAA"/>')],
  ["a raster loaded by a filter", svg('<filter id="f"><feImage href="#a"/></filter>')],
  ["a link", svg('<a href="https://evil.example"><path d="M0 0"/></a>')],
  ["an external use", svg('<use href="https://evil.example/a.svg#a"/>')],
  ["an external use in the old notation", svg('<use xlink:href="https://evil.example/a.svg#a" xmlns:xlink="http://www.w3.org/1999/xlink"/>')],
  ["a use of a relative file", svg('<use href="a.svg#a"/>')],
  ["a use of a data link", svg('<use href="data:image/svg+xml,a#a"/>')],
  ["an external paint", svg('<path fill="url(https://evil.example/a.svg#a)"/>')],
  ["an external paint without a scheme", svg('<path fill="url(evil.svg)"/>')],
  ["an external paint in capitals and quotes", svg("<path fill=\"URL('//evil.example')\"/>")],
  ["an external paint behind a CSS escape", svg('<path fill="\\75rl(evil.svg)"/>')],
  ["an external paint behind an entity", svg('<path fill="&#117;rl(evil.svg)"/>')],
  ["a second paint after a local one", svg('<path fill="url(#a) url(evil.svg)"/>')],
  ["a style sheet", svg("<style>@import 'https://evil.example'</style>")],
  ["a style attribute", svg('<path style="fill:url(https://evil.example)"/>')],
  ["an animation of a link", svg('<use href="#a"><set attributeName="href" to="https://evil.example"/></use>')],
  ["a document type with entities", `<!DOCTYPE svg [<!ENTITY a SYSTEM "file:///etc/passwd">]>${svg("<text>&a;</text>")}`],
  ["an entity nobody defined", svg("<text>&a;</text>")],
  ["a style sheet instruction", `<?xml-stylesheet href="https://evil.example"?>${svg("")}`],
  ["a comment that hides markup", svg("<!--><script>alert(1)</script>-->")],
  ["a CDATA section", svg("<text><![CDATA[<script>]]></text>")],
  ["another namespace", '<svg xmlns="http://www.w3.org/1999/xhtml"></svg>'],
  ["another namespace further in", svg('<g xmlns="http://www.w3.org/1999/xhtml"><title/></g>')],
  ["markup after the drawing", `${svg("")}<script>alert(1)</script>`],
  ["a second drawing", svg("") + svg("")],
  ["an open element", svg("<g>")],
  ["elements closed in the wrong order", svg("<g><text></g></text>")],
  ["a truncated drawing", '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0'],
  ["an attribute given twice", svg('<path d="M0 0" d="M1 1"/>')],
  ["an attribute without quotes", svg("<path d=M0/>")],
])("a result with %s never reaches the user", async (_, result) => {
  const { id } = await submit(await upload(`gpu-returns ${result}`));

  expect(await finished(id)).toMatchObject({ state: "failed", error: "conversion_failed" });
  expect((await api(`/v1/jobs/${id}/download`)).status).toBe(409);
});

const post = (body: BodyInit | null, headers: HeadersInit = {}) => ({ method: "POST", body, headers });
const missing = "00000000-0000-4000-8000-000000000000";

test.each([
  ["an upload that is not PNG or JPEG", "/v1/uploads", post("GIF89a", { "Content-Type": "image/gif" }), 415, "unsupported_type"],
  ["an empty upload", "/v1/uploads", post("", { "Content-Type": "image/png", "Content-Length": "0" }), 400, "empty_upload"],
  ["an upload of unknown length", "/v1/uploads", post(new ReadableStream({ start: (stream) => stream.close() }), { "Content-Type": "image/png" }), 411, "length_required"],
  ["an upload over 10 MB", "/v1/uploads", post(new Uint8Array(10 * 1024 * 1024 + 1), { "Content-Type": "image/png" }), 413, "too_large"],
  ["a job that is not JSON", "/v1/jobs", post("{"), 400, "invalid_request"],
  ["a job without an upload id", "/v1/jobs", post("null"), 400, "invalid_request"],
  ["a job for an unknown upload", "/v1/jobs", post(JSON.stringify({ uploadId: missing })), 404, "upload_not_found"],
  ["an unknown job", `/v1/jobs/${missing}`, {}, 404, "job_not_found"],
  ["a download of an unknown job", `/v1/jobs/${missing}/download`, {}, 404, "job_not_found"],
  ["a sign-in without an email", "/v1/sign-in-links", post("{}"), 400, "invalid_email"],
  ["a sign-in for two addresses", "/v1/sign-in-links", post(JSON.stringify({ email: "a@example.com,b@example.com" })), 400, "invalid_email"],
  ["an address with a line break", "/v1/sign-in-links", post(JSON.stringify({ email: "a@example.com\nBcc: b@example.com" })), 400, "invalid_email"],
  ["an unknown sign-in link", "/v1/session", post(JSON.stringify({ token: "guess" })), 400, "invalid_link"],
  ["a session without a token", "/v1/session", post("null"), 400, "invalid_link"],
  ["an unknown route", "/v1/nope", {}, 404, "not_found"],
])("%s is refused", async (_, path, init, status, code) => {
  const response = await api(path, init);
  expect(response.status).toBe(status);
  expect(await response.json()).toMatchObject({ error: { code, message: expect.any(String) } });
});

test("the OpenAPI description matches the routes", async () => {
  const response = await api("/v1/openapi.json");
  const { paths } = (await response.json()) as { paths: Record<string, Record<string, { responses: object }>> };
  expect(Object.keys(paths).sort()).toEqual([
    "/v1/jobs",
    "/v1/jobs/{id}",
    "/v1/jobs/{id}/download",
    "/v1/session",
    "/v1/sign-in-links",
    "/v1/uploads",
  ]);

  for (const [path, methods] of Object.entries(paths)) {
    for (const [method, { responses }] of Object.entries(methods)) {
      for (const cookie of ["", await signIn("reader@example.com")]) {
        const { status } = await api(path.replace("{id}", missing), { method: method.toUpperCase() }, cookie);
        expect(Object.keys(responses), `${method} ${path}`).toContain(String(status));
      }
    }
  }
});
