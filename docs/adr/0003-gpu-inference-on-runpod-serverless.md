# 0003. GPU inference on RunPod Serverless at launch

- Status: proposed
- Date: 2026-12-19

## Context
Launch engine: Baidu Unlimited SVG (ADR 0002). Measured on one RunPod RTX A5000 (24 GB, pod at 0.27 USD/h): 19 of 20 images converted, median 137 s, mean 168 s, range 20 to 481 s, one malformed SVG after 580 s. Single-image decode, so more GPUs add throughput, not speed per image. The same 20 images on an RTX 4090 pod (0.89 USD/h) gave median 154.6 s and mean 171.5 s for 19 successes, so no speed-up; the same image (art-001) failed again after 680 s; model load took 35 s. Not measured: quality scores, vLLM or batching, a real serverless endpoint.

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
- Cost per image on Serverless is about 0.029 USD at the median 137 s and 0.035 USD at the mean 168 s, roughly 2.8 times the pod rate, still under 4 percent of a 0.99 USD price. Three free conversions cost about 0.09 to 0.11 USD per free user.
- Break-even against an always-on A5000 pod: 0.27 / 0.75, so about 36 percent utilization, about 9 images per hour or 226 per day on one GPU.
- Serverless does not make an image faster. Per-image wait stays 20 s (text, icons) to 8 minutes (photos, scenes); scaling only keeps the queue short. One worker handles about 26 median images per hour.
- A faster GPU does not cut the wait: the 4090 was no faster than the A5000 and cost about 0.038 USD per image at the median on pod rates against 0.010 USD. Use the cheapest 24 GB class. Software is the lever to test: the model card's vLLM recipe, shorter output limits, smaller inputs for simple images. Do not promise times before that.
- Open: cold start and queue delay on a real endpoint (not measured), RunPod DPA and EU region, concurrency cap versus the 80 USD per hour account limit, quality benchmark of the engine (separate plan).
