# 0003. GPU inference on RunPod Serverless at launch

- Status: proposed
- Date: 2026-12-19

## Context
Launch engine: Baidu Unlimited SVG (ADR 0002). Measured on one RunPod RTX A5000 (24 GB, pod at 0.27 USD/h): 19 of 20 images converted, median 137 s, mean 168 s, range 20 to 481 s, one malformed SVG after 580 s. Single-image decode, so more GPUs add throughput, not speed per image. The same 20 images on an RTX 4090 pod (0.89 USD/h) gave median 154.6 s and mean 171.5 s for 19 successes, so no speed-up; the same image (art-001) failed again after 680 s; model load took 35 s. On an A5000 pod with the model card's vLLM recipe (one request at a time, temperature 0, FlashInfer sampler disabled because the pod has no nvcc): all 20 images valid, median 28.6 s, mean 39.0 s, range 3 to 147 s, about 4.9 times faster than Transformers, art-001 now succeeds (76.5 s), warm and cold passes identical, server start about 4 minutes. Sizes and path counts of sampled SVGs are close to the Transformers ones. Not measured: visual quality scores, batching or concurrency, a real serverless endpoint.

Demand is unknown, so capacity must scale from zero to a few workers without a fixed monthly bill, with the control plane on Cloudflare (`intent.md`) and EU data handling as a selling point.

Prices read from the RunPod pricing page on 2026-12-19: pods RTX A5000 0.27 USD/h, RTX 4090 0.89 USD/h; Serverless per-second billing equivalent to 0.75 USD/h for the 24 GB class (L4, A5000, 3090) and 1.34 USD/h for 4090. Serverless bills cold start and the idle timeout, not queue wait. Defaults to change: max workers 3, execution timeout 600 s (our slowest successful image took 481 s, the failure 580 s), spend limit 80 USD/hour. Modal and Baseten pages could not be read from this environment, so they are not evaluated.

## Decision
Use a RunPod Serverless queue endpoint (flex workers, scale to zero) for launch, behind the Cloudflare control plane, with:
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
- A faster GPU does not cut the wait: the 4090 was no faster than the A5000 with Transformers and cost about 0.038 USD per image at pod rates against 0.010 USD. Use the cheapest 24 GB class. vLLM's server start takes about 4 minutes (load, compile, CUDA graphs), so an endpoint should keep a worker warm or accept a slow first request; cold start on a real endpoint is still unmeasured.
- Open: cold start and queue delay on a real endpoint (not measured), concurrency and batching under vLLM (tested only one request at a time), SVG visual quality (only sizes and path counts compared), RunPod DPA and EU region, concurrency cap versus the 80 USD per hour account limit, quality benchmark of the engine (separate plan).
