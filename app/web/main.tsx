import { type FormEvent, StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import { convert, type Job } from "./api.ts";
import "./style.css";

const FAILURES: Record<string, string> = {
  conversion_failed: "This image could not be converted.",
  timed_out: "The conversion took too long. Please try again.",
  gpu_unavailable: "The converter is not available right now. Please try again later.",
};

function App() {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Job>();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const file = new FormData(event.currentTarget).get("image") as File;
    setBusy(true);
    setResult(undefined);
    setStatus("Uploading…");
    try {
      const job = await convert(file, (state) => setStatus(state === "queued" ? "Waiting to start…" : "Converting…"));
      if (job.state === "succeeded") setResult(job);
      setStatus(job.state === "succeeded" ? "Your SVG is ready." : (FAILURES[job.error ?? ""] ?? "The conversion did not finish."));
    } catch (error) {
      setStatus((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h1>Convert an image to SVG</h1>
      <form onSubmit={submit}>
        <label htmlFor="image">PNG or JPEG, up to 10 MB</label>
        <input id="image" name="image" type="file" accept="image/png,image/jpeg" required />
        <button disabled={busy}>Convert</button>
      </form>
      <p role="status">{status}</p>
      {result && <a href={`/v1/jobs/${result.id}/download`}>Download SVG</a>}
    </>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
