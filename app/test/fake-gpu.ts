// Fake of the RunPod queue endpoint (POST /run, GET /status/{id}), used by the API tests and `npm run dev`.
// The text inside the uploaded bytes picks the outcome, so tests steer it through the public API only.
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="28" fill="#e4572e"/></svg>';

const OUTCOMES: Record<string, object> = {
  "gpu-fails": { status: "FAILED", error: "out of memory" },
  "gpu-times-out": { status: "TIMED_OUT" },
  "gpu-invalid-svg": { status: "COMPLETED", output: { error: "invalid SVG: incomplete SVG" } },
  "gpu-not-svg": { status: "COMPLETED", output: { svg: "<html></html>" } },
};

const jobs = new Map<string, { image: string; polls: number }>();

export async function fakeGpu(request: { method: string; url: string; json(): Promise<unknown> }): Promise<Response> {
  const [, action, id] = new URL(request.url).pathname.split("/");
  if (request.method === "POST" && action === "run") {
    const { input } = (await request.json()) as { input: { image: string } };
    const image = atob(input.image);
    if (image.includes("gpu-down")) return new Response("no capacity", { status: 503 });
    const id = crypto.randomUUID();
    jobs.set(id, { image, polls: 0 });
    return Response.json({ id, status: "IN_QUEUE" });
  }
  const job = jobs.get(id ?? "");
  if (!job) return new Response("not found", { status: 404 });
  job.polls++;
  if (job.image.includes("gpu-slow") && job.polls === 1) return Response.json({ id, status: "IN_PROGRESS" });
  const marker = Object.keys(OUTCOMES).find((text) => job.image.includes(text));
  return Response.json({ id, ...(marker ? OUTCOMES[marker] : { status: "COMPLETED", output: { svg: SVG } }) });
}
