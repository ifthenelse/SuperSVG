# SuperSVG: instructions for AI coding agents

## Scope
- This file is the canonical contract for coding agents (Claude Code, Codex, Copilot, Aider).
  Tool adapters (`CLAUDE.md`, `.github/copilot-instructions.md`) only point here.
- Purpose and non-goals: `intent.md`. Architecture: `docs/architecture.md`. Decisions: `docs/adr/`.

## Stack
CVPR 2024 superpixel-based SVG synthesis (PyTorch + DiffVG), plus Docker, dataset and cloud-GPU tooling.

## Docs
- `README.md` is the single source of truth for setup, runtime, datasets and cloud ops. Update it in the same change as any script/command/path change.
- `QUICK_START.md`, `DOCKER_SETUP_GUIDE.md`, `DOCKER_SOLUTION.md`, `DATASETS.md`, `EXTERNAL_STORAGE.md`, `CLOUD_SETUP_README.md` are redirect stubs: never add procedures to them.

## Layout
- `main_coarse.py` / `engine_coarse.py`: coarse-model training entry point and train/eval loops (`--data_path` required).
- `models/` (`SuperSVG_coarse`), `util/`: model and helpers. `DiffVG/`: vendored differentiable rasterizer (C++/CUDA), avoid editing.
- `Dockerfile.mamba`, `docker-compose.yml`: canonical runtime (pinned `linux/amd64`; slow under emulation on Apple Silicon).
- `docker-run.sh` wrapper CLI; `download_datasets.sh`, `setup_dataset_env.sh` dataset prep; `setup-aws-ec2.sh`, `launch-aws-ec2.sh`, `setup-lambda-labs.sh`, `choose-platform.sh` cloud setup.

## Commands
- `scripts/verify`: repo checks (currently none defined, so it is a no-op).
- `./docker-run.sh build`: build image. `download test|quickdraw|icons|all`: prepare datasets (incremental).
- `./docker-run.sh test ./input 16`: 1-epoch smoke test. `train ./input <epochs> <batch> <lr>`: full training (`DATA_PATH=...` overrides the dataset dir).
- `./docker-run.sh daemon|logs|stop`: background run.

## Gotchas
- Container volume contract: `/data` (dataset), `/workspace/{output_coarse,logs,checkpoints}`.
- Training needs a CUDA GPU (16+ GB VRAM); local runs are only sanity checks.
- The dataset must contain images; the train script validates the path and image presence.
- No test suite exists; verify with the `test` smoke run.
- Claude Code does not read `.env`: `mise` loads it (see `mise.toml`) so `${RUNPOD_API_KEY}` in `.mcp.json` expands.

## Verification
- Run `scripts/verify` and, for training-path changes, the `test` smoke run before handing work back; both must pass. CI runs the same command and is the authoritative gate.
- Add or update tests for behaviour you change. Live or state-changing tests must be opt-in.

## Constraints
- Commit messages follow Conventional Commits (see `.gitmessage.txt`). Keep changes small and focused.
- Do not reformat unrelated code. Do not edit generated files, lockfiles by hand, or the single version source.
- Never commit secrets or `.env` files. `.env.example` holds names and safe placeholders only.

## Approval boundaries
Ask the user before: adding or upgrading a dependency, changing CI/CD or infrastructure, changing a data
schema or public contract, deleting files, touching secrets or credentials, pushing or opening a PR.

## Hand-off
Summarise what changed and why, which checks you ran with their result, and any open risk or follow-up.
