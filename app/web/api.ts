export interface Job {
  id: string;
  state: "queued" | "running" | "succeeded" | "failed" | "canceled" | "expired";
  error?: string;
}

const POLL_MS = 2_000;

export async function convert(file: File, onProgress: (state: "queued" | "running") => void): Promise<Job> {
  const { uploadId } = await request<{ uploadId: string }>("/v1/uploads", {
    method: "POST",
    headers: { "Content-Type": file.type },
    body: file,
  });
  let job = await request<Job>("/v1/jobs", { method: "POST", body: JSON.stringify({ uploadId }) });
  while (job.state === "queued" || job.state === "running") {
    onProgress(job.state);
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
    job = await request<Job>(`/v1/jobs/${job.id}`);
  }
  return job;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, init).catch(() => {
    throw new Error("The service could not be reached. Check your connection and try again.");
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(body?.error?.message ?? "Something went wrong. Please try again.");
  return body;
}
