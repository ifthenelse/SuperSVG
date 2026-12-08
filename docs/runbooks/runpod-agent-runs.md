# RunPod runs managed by a coding agent

Owner: @ifthenelse. Applies to Claude Code using the `runpod` MCP server declared in `.mcp.json`.

## Prerequisites
- `RUNPOD_API_KEY` in the local `.env` (loaded by `mise`, see `mise.toml`) so `.mcp.json` can expand it. Never commit it.
- In a cloud session, the environment must allow `mcp.runpod.io` and `rest.runpod.io` (note: `.io`, not `.runpod.com`) and hold the key as a network secret for those hosts.
- Prepaid credit on the account. Auto-recharge off, so the balance is the hard spend cap.

## Guardrails (the agent must follow them)
1. Read first: `get-balance`, `list-pods`, `get-account-limits`. Report balance and running pods before any mutation.
2. Quote the hourly price (from `list-gpu-types`) before `create-pod` and wait for an explicit user go in the conversation. Default GPU: 24 GB class (A5000 or RTX 4090), 16+ GB VRAM minimum (see README section 2).
3. Hard limits per run unless the user raises them: at most 1 pod running at a time, at most 1 GPU, price at most 1 USD/hour, planned duration stated up front with its total cost, and the total of a session at most 25% of the current balance.
4. Every pod the agent creates is stopped or terminated by the agent when the work ends, fails or is abandoned. Before ending a turn, run `list-pods` and report anything still running.
5. Touch only pods this conversation created, or one the user names by id. Never delete volumes, templates, secrets or endpoints on the agent's own initiative.
6. Never print or echo the API key; never place it in a template, pod env var, log or commit.
7. Run the `./docker-run.sh test` smoke run first; start a full `train` only after the smoke run passes and the user confirms epochs, batch size and cost.

## Typical flow
1. Pre-checks (rule 1), then pick a GPU with `list-gpu-types` (include availability).
2. Create the pod with a PyTorch template; follow README section 8.1 for setup, using `exec-pod` for single commands (25 s cap: start long jobs detached with `nohup`, poll the log file).
3. Verify artifacts under `/workspace/{output_coarse,logs,checkpoints}` before stopping; they are lost on terminate unless on a network volume.
4. Stop or terminate the pod, then `list-pods` to confirm none is running and `get-balance` to report the cost.

## Reference run: `scripts/gpu_smoke.sh`
First validated on 2026-12-08: RTX A4000 (16 GB, secure cloud, 0.25 USD/h), image `nvidia/cuda:13.0.2-devel-ubuntu24.04`, torch 2.15.0 (CUDA 13.2), Python 3.14. All stages passed: GPU visible, dependencies, 21 smoke tests with the full runtime, DiffVG CUDA build, GPU inference end to end with the real weights (`weights_only=True`), 1 training epoch. Total cost 0.17 USD including about 20 minutes lost to the setup problems fixed in the script; a clean run should take about 15 minutes. The container disk is wiped on terminate, so each run re-downloads about 5 GB of wheels. The stock CUDA image has no `curl`, so the pod start command installs it first (see the script header).

## Verification and rollback
- Verify: `get-balance` before and after; `list-pods` returns an empty list at the end.
- Rollback / emergency stop: `pod-action` stop or `delete-pod` on the pod id; if the agent is unavailable, stop the pod in the RunPod console. Revoke the key in the console if it may be exposed.
