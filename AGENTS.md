# SuperSVG: instructions for AI coding agents

## Scope
- This file is the canonical contract for coding agents (Claude Code, Codex, Copilot, Aider).
  Tool adapters (`CLAUDE.md`, `.github/copilot-instructions.md`) only point here.
- Purpose and non-goals: `intent.md`. Architecture: `docs/architecture.md`. Decisions: `docs/adr/`.

## Stack
- PyTorch + vendored DiffVG (C++/CUDA, avoid editing `DiffVG/`) for superpixel-based SVG synthesis; Docker, dataset and cloud-GPU tooling. See README.md.
- `README.md` is the source of truth for setup, runtime, datasets and cloud ops; update it in the same change as any script, command or path change. `QUICK_START.md`, `DOCKER_SETUP_GUIDE.md`, `DOCKER_SOLUTION.md`, `DATASETS.md`, `EXTERNAL_STORAGE.md`, `CLOUD_SETUP_README.md` are redirect stubs: never add procedures to them.

## Layout
- `main_coarse.py` / `engine_coarse.py`: coarse-model training entry point (`--data_path` required) and train/eval loops. `models/`, `util/`: model and helpers.
- `app/`: launch web service. `worker/` is the Cloudflare Worker API and queue consumer (contract: `worker/openapi.json`), `web/` the React page, `migrations/` the D1 schema, `test/` the API tests with a fake GPU.
- `Dockerfile.mamba`, `docker-compose.yml`: canonical runtime (pinned `linux/amd64`; slow under emulation on Apple Silicon). `docker-run.sh`: wrapper CLI.
- `download_datasets.sh`, `setup_dataset_env.sh`: dataset prep (host venv `.venv-datasets`). `setup-aws-ec2.sh`, `launch-aws-ec2.sh`, `setup-lambda-labs.sh`, `choose-platform.sh`: cloud setup.

## Commands
- Verify everything: `scripts/verify`
- Web service: `npm run dev`, `npm run typecheck`, `npm test` in `app/`
- `./docker-run.sh build`; `./docker-run.sh download test|quickdraw|icons|all` (incremental)
- `./docker-run.sh test ./input 16` (1-epoch smoke test); `./docker-run.sh train ./input <epochs> <batch> <lr>` (`DATA_PATH=...` overrides the dataset dir)
- `./docker-run.sh daemon|logs|stop` for background runs

## Verification
- Run `scripts/verify` and, for training-path changes, the `test` smoke run before handing work back; both must pass. CI runs the same command and is the authoritative gate.
- Add or update tests for behaviour you change. Live or state-changing tests must be opt-in.

## Constraints
- Commit messages follow Conventional Commits (see `.gitmessage.txt`). Keep changes small and focused.
- Do not reformat unrelated code. Do not edit generated files, lockfiles by hand, or the single version source.
- Never commit secrets or `.env` files. `.env.example` holds names and safe placeholders only.

## Pull requests
- Merge with Squash and merge.
- Delete the branch automatically once its PR is merged.
- Keep fixing the PR until all its non-skipped checks pass; do not merge before.

## Approval boundaries
Ask the user before: adding or upgrading a dependency, changing CI/CD or infrastructure, changing a data
schema or public contract, deleting files, touching secrets or credentials.

## Git and PRs
- You may push branches and open PRs without asking, then notify the user that they are ready. Never push to the default branch or force-push.
- Use the GitHub MCP if available, else the `gh` CLI. If `gh` is missing, install it with the system's main package manager (`brew install gh`, `apt install gh`, `winget install GitHub.cli`).
- If `gh` is not authenticated, tell the user to run `gh auth login` (or set `GH_TOKEN`). Required permissions: a token with `repo` scope (classic) or fine-grained access to this repository with Contents, Pull requests and Issues read/write, plus `workflow` scope if CI files change.

## Cloud GPU spend
- RunPod runs through the `runpod` MCP server follow `docs/runbooks/runpod-agent-runs.md`: quote the hourly price and get an explicit go before creating a pod, one pod at a time, stop or terminate what you created, never print the key.

## Hand-off
Summarise what changed and why, which checks you ran with their result, and any open risk or follow-up.

## Gotchas
- Container volumes: `/data` (dataset), `/workspace/{output_coarse,logs,checkpoints}`.
- Training needs a CUDA GPU (16+ GB VRAM); local runs are only sanity checks. The dataset must contain images (the train script validates this).
- Claude Code does not read `.env`: `mise` loads it (see `mise.toml`) so `${RUNPOD_API_KEY}` in `.mcp.json` expands.

## Agent skills

### Issue tracker

Issues live in GitHub Issues (`gh` CLI). See `docs/agents/issue-tracker.md`.

### Triage labels

Default five-label vocabulary (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `CONTEXT.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
