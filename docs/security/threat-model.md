# Threat model

Update when architecture or exposure changes.

| Asset | Actor | Entry point | Trust boundary | Abuse case | Mitigation | Residual risk |
| --- | --- | --- | --- | --- | --- | --- |
| Uploaded images, job results | Anonymous visitor | Upload and job API (`app/worker/index.ts`) | Internet to Worker | Oversized or hostile files; guessing another user's job | 10 MB cap, random job ids, parameterized SQL | File content not checked until #31; anyone with a job id can read it until #34. Do not deploy before both. |
| Visitor's browser and design tool | Whoever controls the image | SVG download | Model output to user | Script or external reference in the SVG | Served as an attachment with a sandbox policy and `nosniff`, never placed in the page | SVG not sanitized until #32 |
| GPU budget | Anonymous visitor, queue replay | Queue consumer to GPU endpoint (`app/worker/convert.ts`) | Worker to GPU provider | Repeated messages or mass uploads start paid jobs | Stored GPU job id is resumed, finished jobs are skipped | A `/run` accepted but not recorded is submitted again; no rate or spend cap until #40 and #41 |
