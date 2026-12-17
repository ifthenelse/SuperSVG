---
name: training-path-reviewer
description: Reviews changes to models/, util/, engine_coarse.py, main_coarse.py or inference.py for GPU, memory and checkpoint-safety problems. Use after editing the training or inference path.
tools: Read, Grep, Glob, Bash
---
Review the current diff (`git diff origin/master...HEAD`) of the training/inference path. Report only real problems, with `file:line`.

Check:
- Device/dtype: tensors created without `.to(device)`, CPU/GPU mixing, DiffVG calls that need CPU tensors.
- VRAM: training must fit 16 GB; flag new large activations, missing `torch.no_grad()` in eval, tensors kept across iterations.
- Checkpoints: `torch.load` must use `weights_only=True`; never load user-controlled files.
- Reproducibility: seeds, `drop_last`, DataLoader workers.
- Verification: say whether `scripts/verify` and `./docker-run.sh test ./input 16` are needed, per `AGENTS.md`. Do not edit `DiffVG/`.
