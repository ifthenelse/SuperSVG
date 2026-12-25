# Threat model

Update when architecture or exposure changes.

| Asset | Actor | Entry point | Trust boundary | Abuse case | Mitigation | Residual risk |
| --- | --- | --- | --- | --- | --- | --- |
| Uploaded images, job results | Visitor or another user | Upload and job API (`app/worker/index.ts`) | Internet to Worker | Oversized or hostile files; guessing another user's job | 10 MB cap, every request checks the session and the owner, another user's job answers 404, parameterized SQL | File content not checked until #31. Do not deploy before it. |
| Accounts and sessions | Anonymous visitor, another site | Sign-in API (`app/worker/auth.ts`) | Internet to Worker | Guessing or stealing a link or session; signing a visitor in to someone else's account | 256-bit tokens stored as hashes, links work once for 15 minutes, `HttpOnly` `Secure` `SameSite=Lax` cookie, cross-site writes and plain HTTP refused, token kept out of server logs | Whoever reads the mailbox can sign in. A visitor who follows an attacker's own link and clicks "Sign in" lands in the attacker's account; the page names the account only afterwards. Revisit with credits (#36) and job history (#38). The page itself needs "Always Use HTTPS" on the domain. |
| Sender reputation, strangers' mailboxes | Anonymous visitor | `POST /v1/sign-in-links` | Worker to email provider | Mass requests flood a mailbox or use up the email quota | One fixed text, one recipient | No rate limit or bot check until #40. Do not open to the public before it. |
| Visitor's browser and design tool | Whoever controls the image | SVG download | Model output to user | Script or external reference in the SVG | Served as an attachment with a sandbox policy and `nosniff`, never placed in the page | SVG not sanitized until #32 |
| GPU budget | Signed-in user, queue replay | Queue consumer to GPU endpoint (`app/worker/convert.ts`) | Worker to GPU provider | Repeated messages or mass uploads start paid jobs | Stored GPU job id is resumed, finished jobs are skipped | A `/run` accepted but not recorded is submitted again; no rate or spend cap until #40 and #41 |
