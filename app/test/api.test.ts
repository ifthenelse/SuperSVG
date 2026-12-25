import { applyD1Migrations, createExecutionContext, createMessageBatch, type D1Migration, getQueueResult } from "cloudflare:test";
import { env, exports } from "cloudflare:workers";
import { beforeAll, expect, test, vi } from "vitest";
import worker from "../worker/index.ts";

beforeAll(() => applyD1Migrations(env.DB, (env as typeof env & { TEST_MIGRATIONS: D1Migration[] }).TEST_MIGRATIONS));

const api = (path: string, init?: RequestInit) => exports.default.fetch(new Request(`https://app.test${path}`, init));

async function upload(bytes = "a png") {
  const response = await api("/v1/uploads", { method: "POST", headers: { "Content-Type": "image/png" }, body: bytes });
  expect(response.status).toBe(201);
  return ((await response.json()) as { uploadId: string }).uploadId;
}

async function submit(uploadId: string) {
  const response = await api("/v1/jobs", { method: "POST", body: JSON.stringify({ uploadId }) });
  expect(response.status).toBe(202);
  return (await response.json()) as { id: string; state: string };
}

const getJob = async (id: string) => (await api(`/v1/jobs/${id}`)).json() as Promise<{ state: string; error?: string }>;

const finished = (id: string) =>
  vi.waitUntil(
    async () => {
      const job = await getJob(id);
      return !["queued", "running"].includes(job.state) && job;
    },
    { timeout: 12_000, interval: 50 },
  );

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
  ["an unknown route", "/v1/nope", {}, 404, "not_found"],
])("%s is refused", async (_, path, init, status, code) => {
  const response = await api(path, init);
  expect(response.status).toBe(status);
  expect(await response.json()).toMatchObject({ error: { code, message: expect.any(String) } });
});

test("the OpenAPI description matches the routes", async () => {
  const response = await api("/v1/openapi.json");
  const { paths } = (await response.json()) as { paths: Record<string, Record<string, { responses: object }>> };
  expect(Object.keys(paths).sort()).toEqual(["/v1/jobs", "/v1/jobs/{id}", "/v1/jobs/{id}/download", "/v1/uploads"]);

  for (const [path, methods] of Object.entries(paths)) {
    for (const [method, { responses }] of Object.entries(methods)) {
      const { status } = await api(path.replace("{id}", missing), { method: method.toUpperCase() });
      expect(Object.keys(responses), `${method} ${path}`).toContain(String(status));
    }
  }
});
