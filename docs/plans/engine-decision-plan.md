# Plan: engine decision without waiting for the authors
Draft 2026-12-19. Reads "step 2 and 3" as the cheaper-first-steps list: 2 = benchmark with open baselines, 3 = decide the engine route. Step 1 (license email) runs in parallel and may change the outcome at any time.

## Step 2: benchmark and router feasibility (about 3 to 4 weeks)
| # | Activity | Output | Cost |
|---|---|---|---|
| 2.1 | Build the image manifest: about 8 categories x 3 detail levels x quality variants, rights-cleared, source and license per image. Start at 60 images, grow to 100+ | `manifest.csv`, image folder | free (your time to pick or approve images) |
| 2.2 | License check of open engines: VTracer, potrace (GPL), autotrace, Baidu Unlimited SVG (MIT, confirm weights terms). Check the terms of paid services for benchmarking limits | one-page table | free |
| 2.3 | Extend the existing scripts in the existing benchmark scripts (kept in the project files, not in this repository) into a generic runner: one adapter per engine, flattened-background input, pinned versions, results CSV with run date | `bench/` runner and adapters | free |
| 2.4 | Scoring: PSNR, SSIM, LPIPS, path/node count, size, seconds, failures | `score.py` extended | free |
| 2.5 | Run open engines on CPU/GPU: VTracer, potrace, Baidu (GPU), SuperSVG only as an internal reference | results CSV | GPU hours: needs your go on the hourly price before I create any pod |
| 2.6 | Run paid engines manually on the same set: Vectorizer.AI, Vector Magic, Adobe Image Trace, Recraft | results CSV | about $50 to $60 for one month of subscriptions plus about $11 Recraft (estimates) |
| 2.7 | Blind designer rating of a sample (editability), 2 to 3 raters | scores | their time |
| 2.8 | Analysis: winner per category, gaps, size/quality tradeoffs | short report with a recommendation | free |
Router feasibility test inside 2.8: if no single engine wins across categories by a wide margin, a router is viable. Prototype a cheap type classifier (CLIP zero-shot or a small CNN) and measure its accuracy on the manifest labels.

## Step 3: engine route decision (1 week after step 2, then build)
Decision gate, using the 2.8 report. Pick one:
- **A. Open-engine router** (VTracer or similar for logos/line art, plus other engines per category). Choose if it matches the paid tools on designers' categories. Needs only the license check from 2.2. Build the router MVP (classifier, type confirmation, terms acceptance) on the Cloudflare plan in `intent.md`.
- **B. Keep SuperSVG in the product.** Choose only if it clearly wins somewhere that matters and written permission has arrived. Until then it cannot ship.
- **C. Clean-room rebuild or train an own model.** Choose only if B wins clearly, the authors refuse, and you accept a 4 to 9 month, five-figure project (my estimate). Do not start without a lawyer on clean-room rules.
Parallel work in step 3 regardless of route: counsel-drafted terms of use with the user-responsibility acceptance, takedown process, privacy policy; a security review of the chosen engine and dependencies.

## Timeline (suggested)
Week 1: 2.1, 2.2, 2.3, 2.4. Week 2: 2.5, 2.6. Week 3: 2.7, 2.8. Week 4: decision gate. Periodic pipeline: after the gate, schedule monthly reruns of the open engines.

## Needs from the product owner
Budget ceiling (suggested about EUR 150), GPU price approval at the time of 2.5, 2 to 3 designer raters, approval of the final image list.
