# 0003. GPU inference on RunPod Serverless at launch

- Status: proposed
- Date: 2026-12-19

## Context
Launch engine: Baidu Unlimited SVG (ADR 0002). Measured on one RunPod RTX A5000 (24 GB, pod at 0.27 USD/h): 19 of 20 images converted, median 137 s, mean 168 s, range 20 to 481 s, one malformed SVG after 580 s. Single-image decode, so more GPUs add throughput, not speed per image. The same 20 images on an RTX 4090 pod (0.89 USD/h) gave median 154.6 s and mean 171.5 s for 19 successes, so no speed-up; the same image (art-001) failed again after 680 s; model load took 35 s. On an A5000 pod with the model card's vLLM recipe (one request at a time, temperature 0, FlashInfer sampler disabled because the pod has no nvcc): all 20 images valid, median 28.6 s, mean 39.0 s, range 3 to 147 s, about 4.9 times faster than Transformers, art-001 now succeeds (76.5 s), warm and cold passes identical, server start about 4 minutes. Sizes and path counts of sampled SVGs are close to the Transformers ones. Not measured on pods: batching. Visual check (2026-12-22, 20 images): vLLM matches Transformers (PSNR 18.2 vs 18.0 dB, SSIM 0.786 vs 0.773).

Demand is unknown, so capacity must scale from zero to a few workers without a fixed monthly bill, with the control plane on Cloudflare (`intent.md`) and EU data handling as a selling point.

Prices read from the RunPod pricing page on 2026-12-19: pods RTX A5000 0.27 USD/h, RTX 4090 0.89 USD/h; Serverless per-second billing equivalent to 0.75 USD/h for the 24 GB class (L4, A5000, 3090) and 1.34 USD/h for 4090. Serverless bills cold start and the idle timeout, not queue wait. Defaults to change: max workers 3, execution timeout 600 s (our slowest successful image took 481 s, the failure 580 s), spend limit 80 USD/hour. Modal and Baseten pages could not be read from this environment, so they are not evaluated.

Serverless endpoint test (2026-12-22, queue endpoint, FlashBoot off, idle timeout 5 s, `benchmarks/serverless-unlimited-svg/`):
- Sequence, one warm worker, 20 images: per job median 27.2 s, mean 46.0 s, max 174 s; all valid.
- Cold start, one worker: 153 s total with the image cached on the host, 429 s on a fresh host (model server start 70 to 84 s of it).
- Burst, 10 jobs on 3 workers: all valid in 243 s wall time; jobs took 149 to 237 s each, and the first three waited 94 to 123 s (cause not established; model server start takes 80 to 100 s).
- Capacity: with 24 GB L4/A5000/3090 and the 6000 MIG slice only, two jobs got no worker in over 10 minutes. After adding the 4090 tier, workers started.
- The worker image needs `gcc` and `libc6-dev` (Triton compiles at engine start).
- Total spend of all serverless tests, FlashBoot runs included: about 1.9 USD (balance 16.73 to 14.87 USD).

FlashBoot test (2026-12-22, same worker image, 1 worker, idle timeout 5 s, 4090 and 24 GB tiers, one job at a time, gaps of 30 s, 60 s, 2, 5 and 10 minutes between jobs):
- Off: all 5 jobs waited 94 to 102 s before execution (about 150 s total).
- On: 4 of 5 waited 1.9 to 2.4 s (55 to 57 s total); the 2-minute gap landed on another worker and waited 89 s (144 s total).
- One run of 5 jobs each, so the hit rate is not established. Spend for both runs about 1.1 USD once billing settled (0.60 USD shown right after).
- The console deploy form did not keep the FlashBoot tick; check it with `runpodctl serverless get` and set it with `runpodctl serverless update <id> --flash-boot`.

## Decision
Use a RunPod Serverless queue endpoint (flex workers, scale to zero) for launch, behind the Cloudflare control plane, with:
- FlashBoot on;
- a worker pool of several 24 GB GPU types (L4, A5000, 3090) so one type running out of stock does not stop the service (A5000 stock flickered during the benchmark);
- the model weights baked into the image or on cached storage so cold start does not download them (downloads at start are billed);
- execution timeout above 600 s with a hard cap, SVG validation before delivery, automatic credit refund on timeout or invalid output;
- max workers and a daily spend cap set to match the emergency switch in `intent.md`;
- an EU region and a data processing agreement checked before the first real upload (open item);
- re-evaluate a small always-on pool once utilization stays above about 36 percent (see consequences).

## Alternatives considered
- **Dedicated pods, always on:** 0.27 USD/h, about 194 USD per month per GPU, lowest cost per image (about 0.010 USD at the median) but a fixed bill while demand is unknown and manual scaling. Right choice once utilization is high.
- **Serverless plus one always-on worker:** no cold start for the first request; discounted active-worker rates are by sales inquiry, not published. Revisit after launch.
- **AWS (SageMaker async, ECS or Batch on GPU):** EU regions and mature controls, more setup and operations; GPU prices not checked here. Fallback if RunPod fails the data-protection check.
- **Modal, Baseten and similar:** not evaluated (pages not reachable).
- **Cloudflare Workers AI or Containers:** no custom GPU inference for this model (per `intent.md`, Workers cannot run PyTorch; GPU container support not verified).

## Consequences
- With vLLM (see Context) the cost per image on Serverless is about 0.006 USD at the median 28.6 s and 0.008 USD at the mean 39 s at 0.75 USD/h, about 1 percent of a 0.99 USD price. With the Transformers path it would have been 0.029 and 0.035 USD. Three free conversions cost about 0.025 USD per free user.
- Break-even against an always-on A5000 pod: 0.27 / 0.75, so about 36 percent utilization, about 9 images per hour or 226 per day on one GPU.
- Serverless itself does not make an image faster; vLLM does. Per-image wait with vLLM is 3 to 5 s (text, icons) up to 2.5 minutes (the slowest scene, 147 s), median 29 s, against 20 s to 8 minutes with Transformers. One worker handles about 120 median images per hour, or about 90 at the mean.
- A faster GPU does not cut the wait: the 4090 was no faster than the A5000 with Transformers and cost about 0.038 USD per image at pod rates against 0.010 USD. Use the cheapest 24 GB class. vLLM's server start takes about 4 minutes (load, compile, CUDA graphs), so an endpoint should keep a worker warm or accept a slow first request; on the serverless endpoint a cold start took 153 to 429 s in total (above).
- Cold start is the main launch risk: on a fresh host it exceeds the accepted wait of about 3 minutes, and 7 of 10 burst jobs took over 3 minutes.
- Include the 4090 tier in the worker pool: the cheaper 24 GB types alone had no capacity during the test.
- FlashBoot removes most cold starts but is best effort: the interface still has to accept an occasional wait of 90 s or more.
- Open: FlashBoot hit rate under real traffic, an always-on worker (not measured), batching within one worker, RunPod DPA and EU region, concurrency cap versus the 80 USD per hour account limit, quality benchmark of the engine (separate plan).
