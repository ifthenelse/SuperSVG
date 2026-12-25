// Fake of the RunPod queue endpoint (POST /run, GET /status/{id}), used by the API tests and `npm run dev`.
// The text inside the uploaded bytes picks the outcome, so tests steer it through the public API only.
// "gpu-returns <svg …" makes the GPU answer with exactly that text.
// The SVG names how often this image was submitted, so a test can see a second, paid GPU job in the download.
const svg = (run: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 64 64"><desc>run ${run}</desc><circle cx="32" cy="32" r="28" fill="#e4572e"/></svg>`;

const OUTCOMES: Record<string, object> = {
  "gpu-fails": { status: "FAILED", error: "out of memory" },
  "gpu-times-out": { status: "TIMED_OUT" },
  "gpu-invalid-svg": { status: "COMPLETED", output: { error: "invalid SVG: incomplete SVG" } },
  "gpu-not-svg": { status: "COMPLETED", output: { svg: "<html></html>" } },
};

const jobs = new Map<string, { image: string; run: number; polls: number }>();
const runs = new Map<string, number>();

export async function fakeGpu(request: { method: string; url: string; json(): Promise<unknown> }): Promise<Response> {
  const [, action, id] = new URL(request.url).pathname.split("/");
  if (request.method === "POST" && action === "run") {
    const { input } = (await request.json()) as { input: { image: string } };
    const image = atob(input.image);
    if (image.includes("gpu-down")) return new Response("no capacity", { status: 503 });
    const run = (runs.get(image) ?? 0) + 1;
    runs.set(image, run);
    if (image.includes("gpu-busy") && run === 1) return new Response("no capacity", { status: 503 });
    const id = crypto.randomUUID();
    jobs.set(id, { image, run, polls: 0 });
    return Response.json({ id, status: "IN_QUEUE" });
  }
  const job = jobs.get(id ?? "");
  if (!job) return new Response("not found", { status: 404 });
  job.polls++;
  if (job.image.includes("gpu-slow") && job.polls === 1) return Response.json({ id, status: "IN_PROGRESS" });
  if (job.image.includes("gpu-blips") && job.polls <= 3) return new Response("bad gateway", { status: 502 });
  if (job.image.includes("gpu-rejects-poll") && job.polls === 1) return new Response("unauthorized", { status: 401 });
  const returned = job.image.match(/gpu-returns (.*)/s)?.[1];
  if (returned) return Response.json({ id, status: "COMPLETED", output: { svg: returned } });
  const marker = Object.keys(OUTCOMES).find((text) => job.image.includes(text));
  return Response.json({ id, ...(marker ? OUTCOMES[marker] : { status: "COMPLETED", output: { svg: svg(job.run) } }) });
}
