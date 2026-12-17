---
description: Check README.md covers every script, command or path changed on this branch
---
Compare the branch diff against the default branch (`git diff origin/master...HEAD --name-status`). `AGENTS.md` makes `README.md` the source of truth for setup, runtime, datasets and cloud ops.

1. For each added, renamed or deleted script, command, flag or path (`*.sh`, `docker-*`, `Dockerfile.mamba`, `scripts/`, `main_coarse.py` args), check that README.md documents it correctly.
2. Check no procedures were added to the redirect stubs: `QUICK_START.md`, `DOCKER_SETUP_GUIDE.md`, `DOCKER_SOLUTION.md`, `DATASETS.md`, `EXTERNAL_STORAGE.md`, `CLOUD_SETUP_README.md`.
3. Report each gap as `file:line` plus the README section to update. Fix them only if asked.
