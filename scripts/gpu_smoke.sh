#!/usr/bin/env bash
# One unattended GPU smoke run for a fresh RunPod pod (image: nvidia/cuda:*-devel-ubuntu24.04).
# Fails fast: cheap checks first, the expensive build and the GPU tests last. Billing is per
# pod-minute, so every stage stops the run at the first error. See docs/runbooks/runpod-agent-runs.md.
# The stock nvidia/cuda image has no curl or Python: start the pod with
#   bash -c "apt-get update -qq && apt-get install -y -qq curl ca-certificates && \
#     curl -fsSL https://raw.githubusercontent.com/ifthenelse/SuperSVG/master/scripts/gpu_smoke.sh -o /workspace/gpu_smoke.sh && \
#     bash /workspace/gpu_smoke.sh > /workspace/gpu_smoke.log 2>&1; sleep 3600"
# Usage: REF=<git ref> scripts/gpu_smoke.sh   (log: /workspace/gpu_smoke.log, result: /workspace/RESULT)
# Measured on an RTX A4000 (CUDA 13.2 host): about 12 min of downloads, 2 min DiffVG build, 1 min tests.
set -euo pipefail
REPO="${REPO:-https://github.com/ifthenelse/SuperSVG.git}"
REF="${REF:-master}"
W=/workspace
mkdir -p "$W"
stage() { printf '\n=== [%s] %s\n' "$(date +%H:%M:%S)" "$*"; }
trap 'rc=$?; [ "$rc" = 0 ] && echo PASS > "$W/RESULT" || echo "FAIL(rc=$rc) at: ${STAGE:-?}" > "$W/RESULT"' EXIT

STAGE=gpu-visible; stage "$STAGE"
nvidia-smi --query-gpu=name,memory.total,driver_version --format=csv
nvcc --version | tail -1

STAGE=apt; stage "$STAGE"
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq && apt-get install -y -qq --no-install-recommends git curl ca-certificates cmake build-essential libgl1 libglib2.0-0 >/dev/null

STAGE=clone; stage "$STAGE"
git clone -q --depth 1 --branch "$REF" "$REPO" "$W/SuperSVG"
cd "$W/SuperSVG"
curl -LsSf https://astral.sh/uv/install.sh | sh >/dev/null
export PATH="$HOME/.local/bin:$PATH"

STAGE=python-deps; stage "$STAGE"
# --python 3.14: the version CI validates (requires-python alone would let uv pick a newer one).
# scikit-image is installed by Dockerfile.mamba through conda but is not in the `runtime` group.
# setuptools/wheel are absent from a uv venv; cmake from PyPI because apt's 3.28 predates Python 3.14.
uv sync --locked --python 3.14 --group runtime --group dev
uv pip install --python .venv/bin/python setuptools wheel scikit-image cmake
export PATH="$PWD/.venv/bin:$PATH"
uv run --no-sync python -c "import torch; assert torch.cuda.is_available(), 'torch cannot see the GPU'; print(torch.__version__, torch.version.cuda, torch.cuda.get_device_name(0))"

STAGE=cpu-smoke; stage "$STAGE"   # same selection as CI: seconds, catches packaging errors before the long build
uv run --no-sync pytest -q -m 'smoke and not gpu and not live'

STAGE=diffvg-cuda-build; stage "$STAGE"
# Not `uv run` here: inside DiffVG/ it would pick DiffVG's own pyproject and create another venv.
( cd DiffVG && find . -name CMakeLists.txt -exec sed -i 's/cmake_minimum_required([^)]*)/cmake_minimum_required(VERSION 3.5)/g' {} + \
  && python setup.py install )
python -c "import pydiffvg, torch; pydiffvg.set_use_gpu(True); print('pydiffvg ok, gpu:', pydiffvg.get_use_gpu())"

STAGE=gpu-e2e; stage "$STAGE"   # downloads the real weights; exercises weights_only=True on them
mkdir -p weights   # the code expects Meta's DINO ViT-S/16 weights here; coarse.pt/refine.pt come from Hugging Face
curl -fsSL -o weights/dino_deitsmall16_pretrain.pth https://dl.fbaipublicfiles.com/dino/dino_deitsmall16_pretrain/dino_deitsmall16_pretrain.pth
SUPERSVG_RUN_LIVE=1 uv run --no-sync pytest -q -m 'gpu and live' -x

STAGE=train-1-epoch; stage "$STAGE"
uv run --no-sync python - <<'PY'
from pathlib import Path
from PIL import Image, ImageDraw
d = Path("/workspace/data/s"); d.mkdir(parents=True, exist_ok=True)
for i in range(8):
    im = Image.new("RGB", (256, 256), "white"); ImageDraw.Draw(im).ellipse((30 + 8 * i, 40, 200, 210), fill=(200, 40 + 20 * i, 40)); im.save(d / f"{i}.png")
PY
uv run --no-sync python main_coarse.py --data_path /workspace/data --epochs 1 --batch_size 4 --num_workers 2 --output_dir /workspace/out --log_dir /workspace/logs
stage "ALL STAGES PASSED"
