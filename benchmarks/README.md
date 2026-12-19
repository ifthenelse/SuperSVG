# Benchmarks

Reproducible comparisons of SuperSVG against other image-to-SVG systems. One directory per comparison;
inside it, scripts at the top and one dated folder per run under `results/`.

| Comparison | Latest run | Headline |
|---|---|---|
| [`unlimited-vs-supersvg/`](unlimited-vs-supersvg/README.md) | 2026-12-19 | SuperSVG wins PSNR (25.1 vs 18.4 dB) and speed; LPIPS ties |

## Conventions
- A run folder `results/YYYY-MM-DD/` holds `REPORT.md` (the write-up), `run.json` (hardware, price, versions, settings,
  image list), the per-image `results.csv` and the means `summary.json`. Plain CSV/JSON diff cleanly in git; no database.
- Never overwrite a run: add a new dated folder and link it from the comparison's README.
- GPU runs follow `docs/runbooks/runpod-agent-runs.md` (quote the price, get a go, delete the pod, report the cost).
