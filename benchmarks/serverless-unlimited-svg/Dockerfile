# Benchmark-only RunPod Serverless worker: the Unlimited-SVG model card vLLM recipe, weights baked in.
# Build context is the repository root.
FROM python:3.12-slim
ENV HF_HOME=/models VLLM_USE_V2_MODEL_RUNNER=0 TRITON_ALLOW_NON_CONSTEXPR_GLOBALS=1 \
    VLLM_USE_FLASHINFER_SAMPLER=0 \
    LD_LIBRARY_PATH=/usr/local/lib/python3.12/site-packages/nvidia/cudnn/lib
# Triton compiles a small C stub at engine start; the slim image has no compiler.
RUN apt-get update && apt-get install -y --no-install-recommends gcc libc6-dev && rm -rf /var/lib/apt/lists/*
RUN pip install --no-cache-dir vllm==0.33.0 torch==2.14.0 nvidia-cudnn-cu13==9.24.0.43 \
    pillow==13.0.0 runpod==1.10.0
# 2048x2048 image processor, no tiling (model card).
RUN f=/usr/local/lib/python3.12/site-packages/vllm/transformers_utils/processors/deepseek_ocr.py \
 && sed -i 's/^BASE_SIZE = .*/BASE_SIZE = 2048/; s/^IMAGE_SIZE = .*/IMAGE_SIZE = 2048/; s/^CROP_MODE = .*/CROP_MODE = False/' $f \
 && grep -qx 'BASE_SIZE = 2048' $f && grep -qx 'IMAGE_SIZE = 2048' $f && grep -qx 'CROP_MODE = False' $f
RUN python -c "from huggingface_hub import snapshot_download as d; d('baidu/Unlimited-SVG', revision='63a509cb38ff64917dbc76662bf2fdf4856e47b2')"
ENV HF_HUB_OFFLINE=1
COPY benchmarks/serverless-unlimited-svg/handler.py /handler.py
CMD ["python", "-u", "/handler.py"]
