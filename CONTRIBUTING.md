# Contributing

Applies to humans and coding agents alike.

## Workflow
1. Branch from `master` (or use a git worktree per task; never share one working copy between two agents).
2. Make a focused change; keep unrelated refactors out.
3. Run `scripts/verify` locally. CI runs the same command and is the authoritative gate.
4. Open a pull request: shared and production code enters only through a PR with required checks.

## Lint, format and types
`scripts/verify` runs `ruff check`, `ruff format --check` and `pyright` (versions pinned in `uv.lock`, `dev` group).
Scope is intentionally narrow (`tests/` and the entry-point scripts; legacy `models/` and `util/` are excluded, and `main_coarse.py`, `engine_coarse.py`, `inference.py` are linted but not reformatted). To widen it, edit `[tool.ruff]` / `[tool.pyright]` in `pyproject.toml`.
Optional git hook: `uv run pre-commit install` (runs the same checks before each commit; CI does not depend on it).

## Commit convention
Conventional Commits, see `.gitmessage.txt`: `type(scope)!: description`.
Enable the template once: `git config commit.template .gitmessage.txt`.

## Pull request requirements
- Description of the change and its reason; link to the related decision or ticket.
- `scripts/verify` green; tests added or updated for changed behaviour.
- Docs, ADR or changelog updated when behaviour, contracts or architecture change.
- Dependency changes reviewed explicitly (new packages, version bumps, lockfile diff).

## Review roles
- Reviewer: the owners in `.github/CODEOWNERS` (currently the single maintainer).
- Single-maintainer repository: self-review with the PR template checklist; `master` is protected by a ruleset, so changes land only through a pull request whose required checks (`verify`, `smoke-cpu`) pass.

## Escalation
Security concerns: private vulnerability reporting (see SECURITY.md). Blocked reviews and incidents: the maintainer in CODEOWNERS.
