import { prepareImage } from "./prepare.ts";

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
export const signIn = (link: { token: string; email: string }) =>
  request<Session>("/v1/session", { method: "POST", body: JSON.stringify(link) });
export const getCredits = () => request<{ balance: number }>("/v1/credits");
export const signOut = () => request("/v1/session", { method: "DELETE" });

const POLL_MS = 2_000;
const MAX_ATTEMPTS = 15; // half a minute offline does not lose the conversion

export async function convert(file: File, onProgress: (state: "queued" | "running") => void): Promise<Job> {
  const { uploadId } = await request<{ uploadId: string }>("/v1/uploads", {
    method: "POST",
    headers: { "Content-Type": file.type },
    body: await prepareImage(file),
  });
  // The same key on every attempt, so that an answer lost on the way does not cost a second credit.
  const headers = { "Idempotency-Key": crypto.randomUUID() };
  let job = await persist(() => request<Job>("/v1/jobs", { method: "POST", headers, body: JSON.stringify({ uploadId }) }));
  while (job.state === "queued" || job.state === "running") {
    onProgress(job.state);
    await pause();
    job = await persist(() => request<Job>(`/v1/jobs/${job.id}`));
  }
  return job;
}

const pause = () => new Promise((resolve) => setTimeout(resolve, POLL_MS));

async function persist<T>(send: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await send();
    } catch (error) {
      // A refusal, such as no_credits, stays the same however often it is asked.
      const { code = "internal_error" } = error as { code?: string };
      if (code !== "internal_error" || attempt === MAX_ATTEMPTS) throw error;
    }
    await pause();
  }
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
