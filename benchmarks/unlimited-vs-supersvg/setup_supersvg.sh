#!/usr/bin/env bash
# SuperSVG runtime on a fresh nvidia/cuda:13.0.2-devel-ubuntu24.04 pod (derived from scripts/gpu_smoke.sh).
set -euo pipefail
W=/workspace; export DEBIAN_FRONTEND=noninteractive
apt-get update -qq && apt-get install -y -qq --no-install-recommends git curl ca-certificates cmake build-essential libgl1 libglib2.0-0 libcairo2 >/dev/null
[ -d $W/SuperSVG ] || git clone -q --depth 1 --branch master https://github.com/ifthenelse/SuperSVG.git $W/SuperSVG
cd $W/SuperSVG
command -v uv >/dev/null || { curl -LsSf https://astral.sh/uv/install.sh | sh >/dev/null; }
export PATH="$HOME/.local/bin:$PATH"
uv sync --locked --python 3.14 --group runtime --group dev
uv pip install --python .venv/bin/python setuptools wheel cmake
export PATH="$PWD/.venv/bin:$PATH"
( cd DiffVG && find . -name CMakeLists.txt -exec sed -i 's/cmake_minimum_required([^)]*)/cmake_minimum_required(VERSION 3.5)/g' {} + && python setup.py install )
python -c "import pydiffvg, torch; pydiffvg.set_use_gpu(True); print('pydiffvg ok gpu:', pydiffvg.get_use_gpu())"
mkdir -p weights && curl -fsSL -o weights/dino_deitsmall16_pretrain.pth https://dl.fbaipublicfiles.com/dino/dino_deitsmall16_pretrain/dino_deitsmall16_pretrain.pth
echo SETUP_SUPERSVG_OK
