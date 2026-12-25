export interface Job {
  id: string;
  state: "queued" | "running" | "succeeded" | "failed" | "canceled" | "expired";
  error?: string;
}

export interface Session {
  email: string | null;
}

export const getSession = () => request<Session>("/v1/session");
export const sendSignInLink = (email: string) => request("/v1/sign-in-links", { method: "POST", body: JSON.stringify({ email }) });
export const signIn = (token: string) => request<Session>("/v1/session", { method: "POST", body: JSON.stringify({ token }) });
export const signOut = () => request("/v1/session", { method: "DELETE" });

const POLL_MS = 2_000;
const MAX_FAILED_POLLS = 15; // half a minute offline does not lose the conversion

export async function convert(file: File, onProgress: (state: "queued" | "running") => void): Promise<Job> {
  const { uploadId } = await request<{ uploadId: string }>("/v1/uploads", {
    method: "POST",
    headers: { "Content-Type": file.type },
    body: file,
  });
  let job = await request<Job>("/v1/jobs", { method: "POST", body: JSON.stringify({ uploadId }) });
  let failedPolls = 0;
  while (job.state === "queued" || job.state === "running") {
    onProgress(job.state);
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
    try {
      job = await request<Job>(`/v1/jobs/${job.id}`);
      failedPolls = 0;
    } catch (error) {
      if (++failedPolls === MAX_FAILED_POLLS) throw error;
    }
  }
  return job;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, init).catch(() => {
    throw new Error("The service could not be reached. Check your connection and try again.");
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw Object.assign(new Error(body?.error?.message ?? "Something went wrong. Please try again."), { code: body?.error?.code });
  }
  return body;
}
