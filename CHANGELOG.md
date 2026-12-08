# Changelog

User-visible and operationally material changes. Generate entries from the agreed release process
rather than editing several version sources by hand. Format: [Keep a Changelog](https://keepachangelog.com), [SemVer](https://semver.org).

## [Unreleased]

### Added
- Smoke tests (`tests/`) and a `Smoke` workflow that builds the runtime image and checks imports, a DiffVG CPU render and an encoder forward pass after dependency or Python updates.
- Dependency review workflow, pip updates in Dependabot, real CODEOWNERS and private vulnerability reporting in SECURITY.md.

### Fixed
- CI now runs on pushes to `master` (it listened for `main`).
- Runtime image installs `timm`, `lpips`, `tqdm` and `huggingface_hub`, which the code imports but the image lacked.
