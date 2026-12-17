---
description: Run a RunPod GPU job following docs/runbooks/runpod-agent-runs.md (spend gate included)
disable-model-invocation: true
argument-hint: "[what to run, e.g. scripts/gpu_smoke.sh]"
---
Follow `docs/runbooks/runpod-agent-runs.md` exactly for: $ARGUMENTS

1. Read first: `get-balance`, `list-pods`, `get-account-limits`; report balance and running pods.
2. Pick a GPU with `list-gpu-types`; quote the hourly price, planned duration and total cost. **Stop and wait for an explicit go** before `create-pod`.
3. Limits unless raised: 1 pod, 1 GPU, at most 1 USD/h, session total at most 25% of balance.
4. Run the smoke run first; start a full `train` only after it passes and the user confirms epochs, batch size and cost.
5. Always finish with the pod stopped or terminated, then `list-pods` (must be empty) and `get-balance`; report the cost.
6. Never print the API key.
