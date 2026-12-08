# Changelog

User-visible and operationally material changes. Generate entries from the agreed release process
rather than editing several version sources by hand. Format: [Keep a Changelog](https://keepachangelog.com), [SemVer](https://semver.org).

## [Unreleased]

### Added
- Smoke tests (`tests/`) and a `Smoke` workflow that builds the runtime image and checks imports, a DiffVG CPU render and an encoder forward pass after dependency or Python updates.
- Pip updates in Dependabot, real CODEOWNERS and private vulnerability reporting in SECURITY.md.

### Changed
- Python packages are installed with `uv` instead of `pip` (runtime image, dataset venv, Lambda Labs setup, CI, docs); dependencies are declared in `pyproject.toml` with a committed `uv.lock`, and Dependabot tracks the `uv` ecosystem. No package versions or the Python version changed.
- Python 3.7 -> 3.14 (runtime image (now with conda `libstdcxx-ng` first on `LD_LIBRARY_PATH`), `requires-python`, Lambda Labs setup, docs). `DiffVG/pybind11` updated 2.6.dev0 -> 3.1.0 so DiffVG compiles; `opencv-python` 4.5.4.60 -> 4.14.0.94 (no 3.14 wheel for the old pin); the `visdom` build-dependency override and `--only-binary safetensors` were removed as obsolete; Lambda Labs setup installs torch from PyPI instead of the cu117/cu121 index.
- All dependencies upgraded to their latest releases on Python 3.14: `opencv-python` 4.14.0.94 -> 5.1.0.95, `timm` 1.0.31 -> 1.0.32 (lock), `uv` 0.11.32 -> 0.13.13 and `micromamba` 1.5.8 -> 2.10.0 in `Dockerfile.mamba`. Lambda Labs setup installs the `runtime` group instead of an unpinned list with `timm==0.6.13`.

### Fixed
- CI now runs on pushes to `master` (it listened for `main`).
- Runtime image installs `timm`, `lpips`, `tqdm` and `huggingface_hub`, which the code imports but the image lacked.
