# Architecture

One canonical location for the current architecture. Link to authoritative diagrams rather than copying them.

## System context
TODO: what the system does, its users and neighbouring systems.

## Components and boundaries
Launch web service (`app/`), decided in ADR 0002 and 0003:
- `web/`: React page, built by Vite and served as static assets of the Worker. Talks only to the `/v1` API. It turns an image upright and puts it on white before uploading (`web/prepare.ts`).
- `worker/index.ts`: the API. Checks each upload (`worker/image.ts`), stores it in R2, job state in D1, and puts one message per job on the queue.
- `worker/auth.ts`: sign-in by emailed link and sessions, both in D1 as token hashes. Email goes out through Cloudflare Email Service.
- `worker/credits.ts`: the credit ledger in D1. Entries are only added, and a balance is their sum. A credit is reserved in the transaction that creates the job and released in the one that fails it.
- `worker/convert.ts`: the queue consumer. Submits the image to the GPU endpoint, polls it, sanitizes the SVG (`worker/sanitize.ts`), stores it in R2 and ends the job.
- GPU endpoint: speaks the RunPod queue API (`/run`, `/status/{id}`). Faked by `test/fake-gpu.ts` until #33.

## Data flows and integration contracts
Sign in, upload, create job (202), poll job, download. Job states: queued, running, succeeded, failed, canceled, expired. The queue delivers at least once, so a repeated message resumes the GPU job once its id is stored. Creating a job takes an `Idempotency-Key`, stored with the job, so a repeated request returns the same job. Uploads and jobs belong to one user, and every request for them needs that user's session cookie; there are no links that work without it. API contract: `app/worker/openapi.json`.

## Trust boundaries
TODO: see [threat model](security/threat-model.md).
