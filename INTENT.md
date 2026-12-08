# Product Intent: SuperSVG Vectorization Service

Status: Proposed specification for MVP
Date: 2026-12-08

This document records the product intent and engineering constraints, not an implementation plan with committed dates. Reconstructed from the product discussion and its research summary; the original generated Markdown attachment was not retrievable. Decisions marked proposed require validation.

## 1. Vision

Build a commercially sustainable, API-first service that transforms raster images into editable, scalable SVG vector graphics using SuperSVG. Users should be able to upload an image, inspect the vectorized result, and download an SVG without installing software or understanding vectorization algorithms.

The first successful conversion should be free, with subsequent usage paid. Minimize initial friction while protecting infrastructure costs and preventing abuse. The same service should support a React web application and future developer integrations.

## 2. Context and constraints

- Upstream: https://github.com/sjtuplayer/SuperSVG
- Fork: https://github.com/ifthenelse/SuperSVG
- Initial containerization: feature/docker-containerization-setup (merged into the fork's master in PR #1).
- SuperSVG is a research implementation of superpixel-based raster-to-vector synthesis, with coarse and refinement stages. Inference supports CPU and CUDA according to the upstream documentation; practical performance and output quality must be measured.
- Reuse the existing containerization as a starting point. Do not assume it is production-ready, or that its model weights, dependencies, security, and runtime configuration have been audited.
- Prefer Cloudflare for domains, frontend and control-plane infrastructure. AWS is available for inference if Cloudflare cannot meet requirements.
- **Commercial launch gate:** confirm explicit rights to use, modify, distribute where applicable, and commercially host SuperSVG code, model weights, and all dependencies. Public source availability does not establish a commercial license. Obtain written authorization or choose a suitably licensed alternative if necessary. Do not launch a paid or public service using unlicensed components.

## 3. Target users and positioning

Initial audience: designers, illustrators, print and signage operators, small businesses digitizing logos, and craft users needing SVG assets. Secondary audience: developers and businesses integrating automated conversion into existing workflows.

Prioritize clean and editable results for logos, icons, line art and illustrations. Treat photographic vectorization as an experimental category until quality is demonstrated. Differentiate on ease of use, transparent one-off pricing, privacy, and measurable output quality rather than claiming superiority to competitors without evidence.

## 4. Core user journey

1. Visit the web app and upload a supported image.
2. Validate file type, dimensions and size; provide immediate feedback.
3. Submit an asynchronous conversion job with a standard quality preset.
4. Display processing status and handle failures with actionable messages.
5. Present a side-by-side raster preview of the source and converted result, including zoom if useful.
6. Allow the first successful SVG download free. A failed conversion must not consume the entitlement.
7. For subsequent conversions, authenticate and purchase credits before expensive processing. Keep the free path low-friction; require verification only where needed to prevent abuse.
8. Download the sanitized, genuinely vector-based SVG and optionally delete the job and its assets.

## 5. MVP scope

### In scope

- PNG and JPEG ingestion; additional formats only after compatibility and security testing.
- One image per job; standard quality configuration.
- Actual vector paths and shapes, not a raster image embedded in an SVG wrapper.
- REST API with an OpenAPI contract; browser frontend built with React using Vite or Next.js.
- Asynchronous job state, private storage, short-lived download links and a preview.
- Free initial entitlement, authenticated accounts, purchased credit packs, payment webhooks, and usage history sufficient to reconcile charges.
- Deployment pipeline, reproducible model version, operational monitoring and configurable limits.

### Out of scope for initial release

- A full vector editor, mobile applications, manual tracing, custom model training, bulk conversion UI, enterprise administration, subscriptions with unlimited usage, and an external public API key sales program.
- GraphQL unless a concrete consumer need emerges.
- Guarantees of exact reconstruction, print readiness, or cutting-machine compatibility for every input.

The internal API should be designed to support future programmatic customers without coupling inference to the frontend.

## 6. Proposed architecture

Keep the control plane separate from the inference plane.

```mermaid
flowchart TD
    U[React web app] --> A[Cloudflare Worker API]
    U -->|Signed upload| R[Private R2 storage]
    A --> D[Job state and credit ledger]
    A --> Q[Durable queue]
    Q --> W[SuperSVG inference worker]
    W --> R
    W -->|Authenticated job result| A
    U -->|Job status| A
    A -->|Authorized short-lived download| U
    P[Payment provider] -->|Verified webhook| A
```

- Frontend: Cloudflare Pages or Workers, depending on framework requirements.
- API: Cloudflare Workers, handling authentication, authorization, upload signing, quotas, payments and job orchestration. Do not run PyTorch/DiffVG directly inside a regular Worker.
- Storage: private Cloudflare R2 buckets for inputs, outputs and raster previews; scoped signed URLs, lifecycle expiry and explicit deletion.
- State: durable transactional data store, e.g. D1 or a managed relational database. Verify transaction and concurrency semantics for the credit ledger before choosing.
- Queue: Cloudflare Queues or equivalent durable job dispatch. If using AWS inference, evaluate an authenticated pull consumer or an explicit bridge; do not assume direct queue interoperability.
- Inference: Python adapter around the pinned SuperSVG inference entry point. Keep checkpoints loaded where practical; isolate job workspaces, bound concurrency and clean up temporary files. Use FastAPI for internal HTTP interfaces if needed.
- Payments: hosted checkout with a provider such as Stripe (proposed), verified server-side webhooks and no handling of raw card details.
- DNS, TLS, WAF, rate limits and bot protection: Cloudflare.

## 7. Proposed REST contract

| Method | Path | Purpose |
| --- | --- | --- |
| POST | /v1/uploads | Authorize a bounded upload and return an upload ID and signed URL |
| POST | /v1/jobs | Submit uploaded image and quality preset; return 202 and job ID |
| GET | /v1/jobs/{id} | Return status, result metadata or safe error code |
| GET | /v1/jobs/{id}/preview | Authorize raster preview access |
| GET | /v1/jobs/{id}/download | Authorize SVG download subject to entitlement |
| DELETE | /v1/jobs/{id} | Request deletion and revoke asset access |
| GET | /v1/credits | Return available credit balance for authenticated users |
| POST | /v1/checkout | Create hosted checkout session |
| POST | /v1/webhooks/payments | Process authenticated and idempotent payment events |

Example submission:

```json
{
  "uploadId": "upl_example",
  "preset": "standard"
}
```

Return HTTP 202 with a job ID and status URL. Proposed states: queued, running, succeeded, failed, canceled, expired. Validate ownership on every request. Support an Idempotency-Key on job creation; retries must not generate duplicate jobs or debit credits twice. Define stable error codes, API versioning, retry policy and an explicit expiry time.

Reserve an entitlement or credit atomically before enqueueing. Settle once on success, release on permanent failure or cancellation according to documented policy. Queue deliveries and payment webhooks may repeat; state transitions and credit settlement must be idempotent. Include reconciliation for stalled jobs and interrupted transactions.

## 8. Infrastructure and performance decision

Benchmark the existing container before selecting a production runtime. Compare equivalent settings and record cost per successful output, not merely hourly compute price.

| Candidate | Role | Decision |
| --- | --- | --- |
| Cloudflare Workers | API/control plane | Preferred |
| Cloudflare Containers | CPU inference | Benchmark first if the container fits platform limits |
| AWS ECS on EC2 / ECS Managed Instances | GPU inference | Preferred AWS candidate if CUDA is required |
| AWS ECS Fargate | CPU inference | Alternative CPU runtime; no GPU support |
| AWS Lambda | CPU experiment | Only if runtime, memory, image size and cold start constraints fit |
| AWS EC2 GPU | Initial isolated benchmark or pilot | Simpler baseline; idle cost and operations must be measured |

Do not provision a persistent GPU fleet before measuring demand. Assess scale-to-zero or queue-driven capacity with explicit cold-start tradeoffs. GPU availability and region-specific costs are not yet established.

### Benchmark protocol

- Assemble a rights-cleared, representative set of logos, icons, illustrations and photos across varied resolutions and complexity.
- Compare CPU and CUDA with pinned model weights, fixed quality presets and equivalent input conditions.
- Record cold and warm latency (p50/p95), throughput, peak RAM/VRAM, failure rate, output size, path complexity, fidelity, editability and cost per successful job including idle capacity.
- Compare results to a traditional tracer and at least one commercial competitor where permitted.
- Define launch limits and service objectives based on actual results. An initial proposed ceiling is 10 MB per upload and 4 megapixels decoded; adjust based on evidence.
- Choose Cloudflare CPU inference if it satisfies quality, latency and economics; otherwise deploy the inference worker on AWS GPU capacity. Keep interfaces portable.

Scaling must use queue depth and oldest-job age, bounded worker concurrency, maximum capacity, job deadlines, retry limits and a dead-letter mechanism. Include daily spend limits and an emergency switch that disables new jobs.

## 9. Security, privacy and reliability

- Validate file signatures, decoded dimensions, actual image type and resource limits; reject malformed files and decompression bombs.
- Do not accept arbitrary remote image URLs in the MVP (SSRF risk).
- Treat uploads as untrusted. Use non-root containers, resource isolation, minimal network access, pinned dependencies and verified model artifacts. Never deserialize user-controlled checkpoints.
- Sanitize generated SVG using an allowlist of required elements and attributes; reject scripts, event handlers, external references, unsafe XML features, embedded raster payloads and active content.
- Render previews as raster images on an isolated processing path. Serve downloads with appropriate content type, attachment disposition and security headers; never inline untrusted SVG in the application DOM.
- Separate tenant data; scope signed URLs and service credentials; keep secrets out of the repo and container image.
- Apply bot protection, rate limits and atomic free-credit limits. Use minimal abuse-prevention data; avoid invasive fingerprinting.
- Establish retention and deletion policies (proposed default: 24 hours for job assets), GDPR privacy notice, data processor agreements, and user terms. Do not reuse customer images for training without explicit permission.
- Use TLS, least privilege and environment-specific credentials. Scan container dependencies and test authorization, payment replay, queue replay and failure recovery.
- Log correlation IDs, queue wait, inference duration, outcome, cost, credit changes and model version. Do not log image contents or signed URLs.

## 10. Commercial model

User requirement: reduce the barrier to trying the service without making ongoing usage free. Proposed launch hypothesis:

| Offer | Proposed price | Entitlement |
| --- | --- | --- |
| Trial | Free | One successful standard SVG |
| Starter | EUR 4.99 | 10 standard conversions |
| Creator | EUR 9.99 | 30 standard conversions |
| Professional | To validate | Larger packs or subscription after demand is proven |

Prices are hypotheses, not commitments. Establish tax-inclusive customer pricing, refunds, credit validity and payment costs before launch. Avoid unlimited usage until real cost distributions and abuse exposure are understood.

Competitor anchors from the research summary: Vectorizer.AI offers a USD 9.99/month unlimited browser plan and API credits starting at 50 images for USD 9.99; Vector Magic offers unlimited browser use for USD 9.95/month. Vectorizer.io and free tools such as Inkscape are additional alternatives. Recheck current prices before positioning or advertising.

Track acquisition, upload-to-success rate, successful free-to-paid conversion, revenue per paying user, repeat purchase rate, refund rate and infrastructure cost per successful job. Evaluate contribution margin including inference, storage, orchestration, payment fees, refunds and subsidized trial traffic.

Do not commit to a price until unit economics have been measured. Initial working target: positive contribution margin under realistic trial and conversion assumptions; test a 70% gross margin goal as a hypothesis.

Launch with a narrow landing page, real before/after examples, transparent pricing and comparison against common use cases. Validate willingness to pay with a limited pilot rather than building a large feature set first.

## 11. Branding

Domain budget: less than EUR 15/year via Cloudflare Registrar, including applicable charges. Candidate names from the discussion (availability, renewal price, supported TLD and trademark status are **unverified**):

1. vectorizeit.com
2. pixel2svg.com
3. pic2vector.com
4. rasterbegone.com
5. vectorize.it
6. pixel2curve.com
7. tracemyimage.com
8. rasterless.com
9. vectoric.com
10. snap2vector.com

Validate availability and standard registration/renewal price through the registrar and check relevant trademark registers before committing. Do not buy a domain as part of implementation without approval.

## 12. Delivery milestones

1. **Feasibility and rights:** inspect current fork, confirm code and weight licensing, establish a reproducible inference command and capture benchmark baselines.
2. **Inference adapter:** accept validated raster input, produce deterministic/versioned output metadata, isolate temporary files, sanitize SVG and generate preview; add regression tests.
3. **Infrastructure spike:** benchmark Cloudflare Containers CPU and AWS CUDA as appropriate; document the decision, actual costs and operational constraints.
4. **API and lifecycle:** implement private storage, durable state, queue, idempotency, job status, retries and cleanup; publish OpenAPI.
5. **Web experience:** build the React upload, processing, comparison and download flows with accessible error states.
6. **Monetization:** implement one free entitlement, credit ledger, hosted checkout, webhook verification and reconciliation.
7. **Private pilot:** verify quality and reliability, enforce cost caps, measure willingness to pay; resolve privacy, licensing and security blockers before commercial release.

## 13. MVP acceptance criteria

- Representative supported inputs produce valid SVG containing editable vector geometry and a matching raster preview; quality criteria are recorded against a benchmark dataset.
- A user completes the upload, status, preview and first free download flow without payment; a repeat conversion requires valid entitlement.
- Failed jobs release reserved credits. Duplicate requests, queue retries and payment webhook replays cannot double-charge or double-settle.
- Unauthorized users cannot read another user's jobs or assets; malicious uploads and unsafe SVG are rejected; retention and deletion work.
- Selected inference deployment meets explicitly recorded latency, throughput, memory and per-job cost targets on the benchmark suite.
- A tested concurrency ceiling, maximum queue age, budget limit, dead-letter path and emergency stop exist.
- Deployment is reproducible with pinned code, model versions and dependencies; monitoring identifies failures and cost regressions.
- Commercial usage rights, privacy obligations and payment/tax handling are documented before public paid launch.

## 14. Open decisions and risks

- Commercial permissions for SuperSVG code and checkpoints are unresolved; this may invalidate the engine choice entirely.
- The present Dockerfile and runtime were not audited as part of the research; inspect them before implementation.
- Output quality, editable path complexity, GPU necessity, cold starts, throughput and unit cost are unmeasured.
- Final compute provider, job store, queue bridge, payment provider, authentication flow, retention period and numerical SLOs depend on the feasibility spike.
- Free trial abuse, high acquisition costs, competing free services and poor results on complex images may undermine economics.
- Pricing and branding are not finalized; domain availability is not verified.
- Keep scope focused. Do not implement all future capabilities before validating the core conversion quality and commercial viability.

## 15. Reference material

- SuperSVG repository: https://github.com/sjtuplayer/SuperSVG
- CVPR 2024 paper: https://openaccess.thecvf.com/content/CVPR2024/papers/Hu_SuperSVG_Superpixel-based_Scalable_Vector_Graphics_Synthesis_CVPR_2024_paper.pdf
- Model repository: https://huggingface.co/JTUplayer/SuperSVG
- DiffVG license: https://github.com/BachiLi/diffvg/blob/master/LICENSE
- Cloudflare Containers: https://developers.cloudflare.com/containers/
- Container limits: https://developers.cloudflare.com/containers/platform/limits/
- Workers limits: https://developers.cloudflare.com/workers/platform/limits/
- R2 signed URLs: https://developers.cloudflare.com/r2/api/s3/presigned-urls/
- R2 pricing: https://developers.cloudflare.com/r2/pricing/
- AWS container decision guide: https://docs.aws.amazon.com/decision-guides/latest/decision-guides/choosing-aws-container-service.html
- ECS GPU configuration: https://docs.aws.amazon.com/AmazonECS/latest/developerguide/ecs-gpu-specifying.html
- Competitor pricing: https://vectorizer.ai/pricing and https://vectormagic.com/pricing
- Cloudflare Registrar: https://developers.cloudflare.com/registrar/
