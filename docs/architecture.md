# Architecture

One canonical location for the current architecture. Link to authoritative diagrams rather than copying them.

## System context
TODO: what the system does, its users and neighbouring systems.

## Components and boundaries
Launch web service (`app/`), decided in ADR 0002 and 0003:
- `web/`: React page, built by Vite and served as static assets of the Worker. Talks only to the `/v1` API.
- `worker/index.ts`: the API. Stores uploads in R2, job state in D1, and puts one message per job on the queue.
- `worker/convert.ts`: the queue consumer. Submits the image to the GPU endpoint, polls it, stores the SVG in R2 and ends the job.
- GPU endpoint: speaks the RunPod queue API (`/run`, `/status/{id}`). Faked by `test/fake-gpu.ts` until #33.

## Data flows and integration contracts
Upload, create job (202), poll job, download. Job states: queued, running, succeeded, failed, canceled, expired. The queue delivers at least once, so a repeated message resumes the stored GPU job instead of starting another. API contract: `app/worker/openapi.json`.

## Trust boundaries
TODO: see [threat model](security/threat-model.md).
