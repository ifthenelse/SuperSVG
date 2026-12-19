#!/usr/bin/env bash
# Unlimited-SVG (HF Transformers recipe from the model card) + scoring deps, in its own venv.
set -euo pipefail
W=/workspace; export DEBIAN_FRONTEND=noninteractive
apt-get install -y -qq --no-install-recommends libcairo2 curl ca-certificates >/dev/null || true
command -v uv >/dev/null || { curl -LsSf https://astral.sh/uv/install.sh | sh >/dev/null; }
export PATH="$HOME/.local/bin:$PATH"
cd $W
uv venv .venv-svg-hf --python 3.12
uv pip install --python .venv-svg-hf/bin/python \
  torch==2.6.0 torchvision==0.21.0 transformers==4.46.3 tokenizers==0.20.3 \
  safetensors==0.8.0 pillow==13.0.0 einops==0.8.2 addict==2.4.0 \
  easydict==1.14 accelerate==1.16.0 requests==2.34.2 huggingface_hub==0.36.0 \
  cairosvg lpips numpy scikit-image
.venv-svg-hf/bin/python -c "import torch; assert torch.cuda.is_available(), \"torch cannot see the GPU\"; print(torch.cuda.get_device_name(0))"
.venv-svg-hf/bin/python -c "from huggingface_hub import snapshot_download as s; print(s('baidu/Unlimited-SVG'))"
echo SETUP_UNLIMITED_OK
