# Changelog

User-visible and operationally material changes. Generate entries from the agreed release process
rather than editing several version sources by hand. Format: [Keep a Changelog](https://keepachangelog.com), [SemVer](https://semver.org).

## [Unreleased]

### Added
- `app/`: first slice of the launch web service (upload, queued job, fake GPU conversion, SVG download) on Cloudflare Workers, R2, D1 and Queues, with an OpenAPI description. `scripts/verify` and CI now type-check and test it, so both need Node.js 22.19 or later.
- `benchmarks/` with the first comparison, Unlimited SVG (Baidu) vs SuperSVG on 20 Unlimited SVG Bench images: re-runnable scripts, report, per-image CSV and run metadata for 2026-12-19, linked from README section 11.
- `scikit-image` in the `runtime` dependency group (with `lazy-loader` and `tifffile`): `inference.py` and the training code import `skimage`, but only the Dockerfile's conda step provided it, so `setup-lambda-labs.sh` and any `uv sync --group runtime` install lacked it. There is no cp314 wheel yet, so a plain `uv` install compiles it from source (about a minute); the Docker image keeps using the conda build.
- Runbook `docs/runbooks/runpod-agent-runs.md` and an `AGENTS.md` rule for agent-managed RunPod runs (price quote and explicit go before creating a pod, one pod at a time, stop what you created).
- Smoke tests (`tests/`) and a `Smoke` workflow that builds the runtime image and checks imports, a DiffVG CPU render and an encoder forward pass after dependency or Python updates.
- Pip updates in Dependabot, real CODEOWNERS and private vulnerability reporting in SECURITY.md.

### Changed
- `DiffVG/CMakeLists.txt` (minimal patches, needed for CUDA 13 and for Python from `uv`): `Interpreter` component in `find_package(Python)`, the deprecated `PythonLibs` lookup replaced by the already-found `Python_INCLUDE_DIRS`, C++11 -> C++17 (CCCL in CUDA 13 requires it).
- `scripts/gpu_smoke.sh` pins Python 3.14 (the version CI validates; `requires-python` alone lets `uv` pick a newer one) and is fixed after the first real GPU run (see `docs/runbooks/runpod-agent-runs.md`).
- Python packages are installed with `uv` instead of `pip` (runtime image, dataset venv, Lambda Labs setup, CI, docs); dependencies are declared in `pyproject.toml` with a committed `uv.lock`, and Dependabot tracks the `uv` ecosystem. No package versions or the Python version changed.
- Python 3.7 -> 3.14 (runtime image (now with conda `libstdcxx-ng` first on `LD_LIBRARY_PATH`), `requires-python`, Lambda Labs setup, docs). `DiffVG/pybind11` updated 2.6.dev0 -> 3.1.0 so DiffVG compiles; `opencv-python` 4.5.4.60 -> 4.14.0.94 (no 3.14 wheel for the old pin); the `visdom` build-dependency override and `--only-binary safetensors` were removed as obsolete; Lambda Labs setup installs torch from PyPI instead of the cu117/cu121 index.
- All dependencies upgraded to their latest releases on Python 3.14: `opencv-python` 4.14.0.94 -> 5.1.0.95, `timm` 1.0.31 -> 1.0.32 (lock), `uv` 0.11.32 -> 0.13.13 and `micromamba` 1.5.8 -> 2.10.0 in `Dockerfile.mamba`. Lambda Labs setup installs the `runtime` group instead of an unpinned list with `timm==0.6.13`.
- Development tools upgraded: `actions/checkout` v4 -> v7, `astral-sh/setup-uv` v6 -> v10.4.2 (no floating major tag exists since v8, so it is pinned to the exact tag), `docker/setup-buildx-action` v3 -> v4, `docker/build-push-action` v6 -> v7, `chrome-devtools-mcp` 0.21.0 -> 1.15.0 in `.mcp.json`. `pytest` 9.2.0 and `uv` 0.13.13 were already the latest.

### Fixed
- CI now runs on pushes to `master` (it listened for `main`).
- Runtime image installs `timm`, `lpips`, `tqdm` and `huggingface_hub`, which the code imports but the image lacked.
