# Serverless test worker for Unlimited SVG (benchmark only)

Measures the open items of ADR 0003: cold start, queue delay and burst behaviour. Not the production worker.

1. RunPod console (`runpodctl` cannot create an endpoint from a GitHub repo): connect GitHub, then Serverless,
   New Endpoint, import this repository. Default branch, Dockerfile path
   `benchmarks/serverless-unlimited-svg/Dockerfile`. A push to that branch triggers a rebuild.
2. Endpoint settings: queue type; GPUs 24 GB, including the 4090 tier (the cheaper types alone had no capacity);
   active workers 0; max workers 1 (3 for the burst step only); idle timeout 5 s; execution and initialization
   timeout 900 s; minimum CUDA version 13.0; container disk 30 GB.
3. Check the settings with `runpodctl serverless get ENDPOINT_ID`. The console form did not keep the FlashBoot
   tick: set it with `runpodctl serverless update ENDPOINT_ID --flash-boot` (`--flash-boot=false` to measure without).
4. With `RUNPOD_API_KEY` set: `python run_test.py ENDPOINT_ID IMAGE_DIR OUT_DIR cold`, then `sequence`,
   then `runpodctl serverless update ENDPOINT_ID --workers-max 3` and run `burst`. Run `cold` again after the
   workers have scaled to zero.
5. `runpodctl serverless delete ENDPOINT_ID`, then confirm `runpodctl serverless list` is empty.
   Agree a spend cap before starting. Results are in `docs/adr/0003-gpu-inference-on-runpod-serverless.md`.
