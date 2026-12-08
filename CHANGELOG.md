# Changelog

User-visible and operationally material changes. Generate entries from the agreed release process
rather than editing several version sources by hand. Format: [Keep a Changelog](https://keepachangelog.com), [SemVer](https://semver.org).

## [Unreleased]

### Added
- Smoke tests (`tests/`) and a `Smoke` workflow that builds the runtime image and checks imports, a DiffVG CPU render and an encoder forward pass after dependency or Python updates.
- Pip updates in Dependabot, real CODEOWNERS and private vulnerability reporting in SECURITY.md.

### Changed
- Python packages are installed with `uv` instead of `pip` (runtime image, dataset venv, Lambda Labs setup, CI, docs); dependencies are declared in `pyproject.toml` with a committed `uv.lock`, and Dependabot tracks the `uv` ecosystem. No package versions or the Python version changed.

### Fixed
- CI now runs on pushes to `master` (it listened for `main`).
- Runtime image installs `timm`, `lpips`, `tqdm` and `huggingface_hub`, which the code imports but the image lacked.
