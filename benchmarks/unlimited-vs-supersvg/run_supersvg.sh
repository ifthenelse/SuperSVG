#!/usr/bin/env bash
# One inference.py call over the 512 inputs (default path_num=1000, no fine-tune). Total wall time -> time.txt.
set -euo pipefail
cd /workspace/SuperSVG; export PATH="$PWD/.venv/bin:$HOME/.local/bin:$PATH"
mkdir -p /workspace/bench/out_supersvg
s=$(date +%s)
python inference.py --input_path /workspace/bench/ref512 --output_dir /workspace/bench/out_supersvg --path_num 1000 --optimize_iter 0
echo $(( $(date +%s) - s )) > /workspace/bench/out_supersvg/time.txt
echo RUN_SUPERSVG_DONE
