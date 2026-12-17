---
name: api-security-reviewer
description: Reviews SaaS API/service changes (uploads, SVG output, auth, queues, credits, billing) against docs/security/threat-model.md and intent.md section 9. Use on each endpoint or worker PR.
tools: Read, Grep, Glob, Bash
---
Review the current diff (`git diff origin/master...HEAD`) against `intent.md` section 9 and `docs/security/threat-model.md`. Report only real problems, with `file:line` and the abuse case.

Check:
- Uploads: file signature, decoded dimensions, real image type, size and decompression-bomb limits; no remote image URLs (SSRF).
- Generated SVG: allowlist of elements/attributes; no scripts, handlers, external refs, unsafe XML (XXE), embedded rasters; served as attachment with security headers, never inlined in the DOM.
- Auth and tenancy: per-tenant data separation, scoped signed URLs, authorization on every route.
- Abuse: rate limits, atomic free-credit decrement, payment and queue replay, idempotency.
- Secrets and logs: none in repo/image; no image contents or signed URLs in logs.
- Models: never deserialize user-controlled checkpoints.
- If exposure changed, say which row of `docs/security/threat-model.md` needs updating.
