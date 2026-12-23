# Serverless test worker for Unlimited SVG (benchmark only)

Measures the open items of ADR 0003: cold start, queue delay and burst behaviour. Not the production worker.

1. RunPod console: connect GitHub, then Serverless, New Endpoint, import this repository.
   Branch `claude/project-thread-4db8jy` (or the default branch once merged), Dockerfile path
   `benchmarks/serverless-unlimited-svg/Dockerfile`.
2. Endpoint settings: queue type; GPUs 24 GB (L4, A5000, 3090); active workers 0; max workers 1 (3 for the
   burst step only); idle timeout 5 s; FlashBoot on (check it stayed ticked after saving: the API field `flashboot` should be true); execution timeout 900 s; allowed CUDA version 13.0 or later; container disk 30 GB.
3. With `RUNPOD_API_KEY` set: `python run_test.py ENDPOINT_ID IMAGE_DIR OUT_DIR cold`, then `sequence`,
   then raise max workers to 3 and run `burst`. Run `cold` again after the workers have scaled to zero.
4. Delete the endpoint and confirm none is left. Budget cap for the whole test: 5 USD.
