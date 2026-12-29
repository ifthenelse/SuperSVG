import { type FormEvent, StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { convert, getCredits, getSession, sendSignInLink, signIn, signOut } from "./api.ts";
import { Compare } from "./compare.tsx";
import "./style.css";

const FAILURES: Record<string, string> = {
  conversion_failed: "This image could not be converted.",
  timed_out: "The conversion took too long. Please try again.",
  gpu_unavailable: "The converter is not available right now. Please try again later.",
};

function App() {
  const [link, setLink] = useState(readLink);
  const [email, setEmail] = useState<string | null>();
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getSession().then(
      (session) => setEmail(session.email),
      (error: Error) => setStatus(error.message),
    );
    // A link opened in a tab that already shows this page only changes the hash.
    const onHashChange = () => setLink(readLink());
    addEventListener("hashchange", onHashChange);
    return () => removeEventListener("hashchange", onHashChange);
  }, []);

  async function useLink() {
    setBusy(true);
    try {
      setEmail((await signIn(link!)).email);
      setStatus("");
      forgetLink();
    } catch (error) {
      setStatus((error as Error).message);
      // After any other failure, such as no connection, the link still works.
      if ((error as { code?: string }).code === "invalid_link") forgetLink();
    } finally {
      setBusy(false);
    }
  }

  function forgetLink() {
    history.replaceState(null, "", "/");
    setLink(undefined);
  }

  async function leave() {
    try {
      await signOut();
      setEmail(null);
    } catch (error) {
      setStatus((error as Error).message);
    }
  }

  return (
    <>
      <h1>Convert an image to SVG</h1>
      {link ? (
        <>
          <p>
            This link signs you in as <strong>{link.email}</strong>. If that is not your address, do not continue.
          </p>
          <button onClick={useLink} disabled={busy}>
            Sign in
          </button>{" "}
          <button onClick={forgetLink} disabled={busy}>
            Cancel
          </button>
        </>
      ) : email ? (
        <>
          <p>
            Signed in as {email} <button onClick={leave}>Sign out</button>
          </p>
          <Converter />
        </>
      ) : (
        email === null && <SignIn />
      )}
      <p role="status">{status}</p>
    </>
  );
}

function readLink() {
  const params = new URLSearchParams(location.hash.slice(1));
  const token = params.get("sign-in");
  const email = params.get("email");
  return token && email ? { token, email } : undefined;
}

function SignIn() {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = new FormData(event.currentTarget).get("email") as string;
    setBusy(true);
    try {
      await sendSignInLink(email);
      setStatus(`We sent a sign-in link to ${email}. It works for 15 minutes.`);
    } catch (error) {
      setStatus((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <form onSubmit={submit}>
        <label htmlFor="email">Sign in with your email address</label>
        <input id="email" name="email" type="email" autoComplete="email" required />
        <button disabled={busy}>Email me a sign-in link</button>
      </form>
      <p role="status">{status}</p>
    </>
  );
}

function Converter() {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ file: File; svgUrl: string }>();
  const [credits, setCredits] = useState<number>();

  // Without an answer the page shows no number; the API still refuses a job without credits.
  const refreshCredits = () => getCredits().then(({ balance }) => setCredits(balance), () => setCredits(undefined));
  useEffect(() => void refreshCredits(), []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const file = new FormData(event.currentTarget).get("image") as File;
    setBusy(true);
    setResult(undefined);
    setStatus("Uploading…");
    try {
      const job = await convert(file, (state) => setStatus(state === "queued" ? "Waiting to start…" : "Converting…"));
      if (job.state === "succeeded") setResult({ file, svgUrl: `/v1/jobs/${job.id}/download` });
      setStatus(job.state === "succeeded" ? "Your SVG is ready." : (FAILURES[job.error ?? ""] ?? "The conversion did not finish."));
    } catch (error) {
      setStatus((error as Error).message);
    } finally {
      await refreshCredits();
      setBusy(false);
    }
  }

  return (
    <>
      {credits !== undefined && (
        <p>
          Free conversions left: {credits}.{" "}
          {credits > 0 ? "A failed conversion costs nothing." : "Buying more is not possible yet."}
        </p>
      )}
      <form onSubmit={submit}>
        <label htmlFor="image">PNG or JPEG, up to 10 MB and 4 megapixels</label>
        <input id="image" name="image" type="file" accept="image/png,image/jpeg" required />
        <button disabled={busy || credits === 0}>Convert</button>
      </form>
      <p role="status">{status}</p>
      {result && (
        <>
          <a href={result.svgUrl}>Download SVG</a>
          <Compare {...result} />
        </>
      )}
    </>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
