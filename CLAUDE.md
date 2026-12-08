# SuperSVG

CVPR 2024 superpixel-based SVG synthesis (PyTorch + DiffVG), plus Docker, dataset and cloud-GPU tooling.

## Docs
- `README.md` is the single source of truth for setup, runtime, datasets and cloud ops. Update it in the same change as any script/command/path change.
- `QUICK_START.md`, `DOCKER_SETUP_GUIDE.md`, `DOCKER_SOLUTION.md`, `DATASETS.md`, `EXTERNAL_STORAGE.md`, `CLOUD_SETUP_README.md` are redirect stubs: never add procedures to them.

## Layout
- `main_coarse.py` / `engine_coarse.py` - coarse-model training entry point and train/eval loops (`--data_path` required)
- `models/` (`SuperSVG_coarse`), `util/` - model and helpers; `DiffVG/` - vendored differentiable rasterizer (C++/CUDA, avoid editing)
- `Dockerfile.mamba`, `docker-compose.yml` - canonical runtime (pinned `linux/amd64`; slow under emulation on Apple Silicon)
- `docker-run.sh` - wrapper CLI; `download_datasets.sh`, `setup_dataset_env.sh` - dataset prep (host venv `.venv-datasets`)
- `setup-aws-ec2.sh`, `launch-aws-ec2.sh`, `setup-lambda-labs.sh`, `choose-platform.sh` - cloud setup

## Commands
- `./docker-run.sh build` - build image
- `./docker-run.sh download test|quickdraw|icons|all` - prepare datasets (re-runs are incremental)
- `./docker-run.sh test ./input 16` - 1-epoch smoke test
- `./docker-run.sh train ./input <epochs> <batch> <lr>` - full training; `DATA_PATH=...` overrides the dataset dir
- `./docker-run.sh daemon|logs|stop` - background run

## Gotchas
- Container volume contract: `/data` (dataset), `/workspace/{output_coarse,logs,checkpoints}`.
- Training needs a CUDA GPU (16+ GB VRAM); local runs are only sanity checks.
- The dataset must contain images; the train script validates the path and image presence.
- No test suite exists; verify with the `test` smoke run.
