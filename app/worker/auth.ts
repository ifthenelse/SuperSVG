import { grantFreeCredits } from "./credits.ts";
import { problem } from "./problem.ts";

export interface User {
  id: string;
  email: string;
}

const LINK_MINUTES = 15;
const SESSION_DAYS = 30;
const EMAIL = /^[\w.!#$%&'*+/=?^`{|}~-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/;

export async function sendSignInLink(request: Request, env: Env) {
  const body = await request.json<{ email?: unknown } | null>().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (email.length > 254 || !EMAIL.test(email)) return problem(400, "invalid_email", "Enter a valid email address.");

  const token = newToken();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM sign_in_links WHERE expires_at <= ?").bind(fromNow(0)),
    env.DB.prepare("INSERT INTO sign_in_links (token_hash, email, expires_at) VALUES (?, ?, ?)").bind(
      await hash(token),
      email,
      fromNow(LINK_MINUTES),
    ),
  ]);
  // The address is in the link so that the page can name the account before the click: someone can send their own
  // link to a visitor. createSession refuses any other address, so the page cannot be made to name the wrong one.
  // After the # so that the token stays out of server logs. The page asks for a click before it uses the token,
  // because mail scanners open links and would use it up.
  const link = `${new URL(request.url).origin}/#sign-in=${token}&email=${encodeURIComponent(email)}`;
  await env.EMAIL.send({
    from: env.EMAIL_FROM,
    to: email,
    subject: "Your sign-in link",
    text: `Open this link to sign in:\n\n${link}\n\nIt works once, for ${LINK_MINUTES} minutes. If you did not ask for it, ignore this email.\n`,
  });
  return new Response(null, { status: 202 });
}

export async function createSession(request: Request, env: Env) {
  const body = await request.json<{ token?: unknown; email?: unknown } | null>().catch(() => null);
  const link =
    typeof body?.token === "string" &&
    typeof body.email === "string" &&
    // One statement, so that a link used twice at the same moment works once.
    (await env.DB.prepare("DELETE FROM sign_in_links WHERE token_hash = ? AND email = ? AND expires_at > ? RETURNING email")
      .bind(await hash(body.token), body.email, fromNow(0))
      .first<{ email: string }>());
  if (!link) return problem(400, "invalid_link", "This sign-in link has expired or was already used. Ask for a new one.");

  const token = newToken();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM sessions WHERE expires_at <= ?").bind(fromNow(0)),
    env.DB.prepare("INSERT INTO users (id, email, created_at) VALUES (?, ?, ?) ON CONFLICT (email) DO NOTHING").bind(
      crypto.randomUUID(),
      link.email,
      fromNow(0),
    ),
    grantFreeCredits(link.email, env),
    env.DB.prepare("INSERT INTO sessions (token_hash, user_id, expires_at) SELECT ?, id, ? FROM users WHERE email = ?").bind(
      await hash(token),
      fromNow(SESSION_DAYS * 24 * 60),
      link.email,
    ),
  ]);
  return Response.json({ email: link.email }, { status: 201, headers: { "Set-Cookie": cookie(request, token, SESSION_DAYS * 86_400) } });
}

export async function endSession(request: Request, env: Env) {
  await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(await hash(sessionToken(request))).run();
  return new Response(null, { status: 204, headers: { "Set-Cookie": cookie(request, "", 0) } });
}

export const currentUser = async (request: Request, env: Env) =>
  env.DB.prepare(
    "SELECT users.id, users.email FROM sessions JOIN users ON users.id = sessions.user_id WHERE token_hash = ? AND expires_at > ?",
  )
    .bind(await hash(sessionToken(request)), fromNow(0))
    .first<User>();

const sessionToken = (request: Request) => request.headers.get("Cookie")?.match(/(?:^|; )session=([^;]+)/)?.[1] ?? "";

// Safari drops Secure cookies on http://localhost, so only local development goes without.
const cookie = (request: Request, token: string, maxAge: number) =>
  `session=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${new URL(request.url).hostname === "localhost" ? "" : "; Secure"}`;

const newToken = () => crypto.getRandomValues(new Uint8Array(32)).toBase64({ alphabet: "base64url", omitPadding: true });

const hash = async (token: string) =>
  new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token))).toHex();

const fromNow = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();
