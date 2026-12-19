# Unlimited SVG (Baidu) vs SuperSVG

Same images through both models, scored against the same 512px reference.

- **Latest run:** [2026-12-19](results/2026-12-19/REPORT.md) (20 images, one RTX 4090, about $1.09).
- **Competitor:** `baidu/Unlimited-SVG` (MIT, Hugging Face), the hosted tool is unlimitedsvg.io.
- **Images:** the first image of each of the 15 categories of `ernie-research/Unlimited-SVG-Bench`, plus a second of
  building, face, scene, infographic and text (list in `run.json`).

## Files
| File | Purpose |
|---|---|
| `setup_supersvg.sh` | SuperSVG runtime on a fresh `nvidia/cuda:13.0.2-devel-ubuntu24.04` pod (from `scripts/gpu_smoke.sh`, without tests) |
| `setup_unlimited.sh` | Unlimited SVG venv (HF Transformers recipe from the model card) plus scoring deps; asserts the GPU works |
| `prep.py NAME...` | downloads bench images, writes the 2048px padded inputs and the 512px references |
| `run_supersvg.sh` | `inference.py`, `path_num=1000`, no fine-tuning; total wall time to `time.txt` |
| `run_unlimited.py` | loads the model once, loops over the images, writes SVGs and `times.json` |
| `score.py [white]` | PSNR, LPIPS (alex), SVG size, path count, time. Default renders Unlimited SVG on gray; `white` is a sensitivity check |

## Re-running
1. Follow `docs/runbooks/runpod-agent-runs.md`: need a CUDA 13.2 host (SuperSVG's torch is cu132). A 4090 with driver 595 worked; a
   CUDA 13.0 community host could not initialise CUDA at all.
2. Copy the scripts to `/workspace/jobs`, run both setup scripts (about 15 min, in parallel after the apt step), then
   `prep.py <names>`, `run_supersvg.sh`, `run_unlimited.py` (about 80 min for 20 images), `score.py`.
3. Delete the pod, then add `results/<date>/` with `REPORT.md`, `run.json`, `results.csv`, `summary.json`.

## Method notes
- Every image is padded to a square on gray (127) like Baidu's recipe; Unlimited SVG gets 2048px, SuperSVG 512px.
- Unlimited SVG's pad region is transparent, so its SVG is rendered on gray `#7f7f7f`; rendering on white lowers its PSNR
  by about 5.5 dB and is kept as `results_whitebg.csv` for transparency.
- SuperSVG time is total wall time of one `inference.py` call (including model load) divided by the image count.
