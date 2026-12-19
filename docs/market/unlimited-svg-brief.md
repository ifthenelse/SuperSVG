# Competitive brief: Unlimited SVG (Baidu) vs SuperSVG
As of 2026-12-19. Sources: unlimitedsvg.io homepage, Hugging Face model card + API (baidu/Unlimited-SVG), GitHub README (baidu/Unlimited-SVG, read via raw.githubusercontent.com; GitHub API not accessible). arXiv paper (2612.24780) NOT read (host not allowed); benchmark numbers below are Baidu's own, from the model card. No CRM/transcripts connected: no win/loss data, nothing about customer voice.

## What it is
- Open model (MIT) from Baidu built on DeepSeek-OCR: image -> full SVG as text, ~0.5B active params (MoE), 2048x2048 input compressed to 1024 vision tokens, outputs 10k+ token SVGs (max_new_tokens 30000).
- Hosted SaaS at unlimitedsvg.io wraps it: upload PNG/JPG/WebP up to 20MB, auto-fit to 2048px, grouped semantic <g> layers, 6-46 KB output, copy SVG / download, "Figma ready", live stroke-by-stroke preview, auto-refund on failed runs.
- Tools/landing pages: PNG to SVG, Screenshot to SVG, Diagram to SVG. Presets: Precise (UI, logos, CAD) and Natural (photos); detail tiers Standard 16K, High 24K, Ultra 30K. Credit packs from $4.90, no subscription, private uploads. Credit examples on page: Fast SVG 10, Photo to Vector 40, Convert 10 (unit not confirmed).
- Traction (HF API): 52,133 downloads, 3,501 likes, created 2026-11-25, last modified 2026-12-16. Demo Space by AK (ZeroGPU). Trending on Trendshift. Blog, paper, benchmark repo (Unlimited-SVG-Bench, 500 images / 15 categories).

## Their claims (self-reported, unverified)
- Unlimited SVG Bench 68.6/100, 3rd of 8, behind GPT-6.2 Astra 77.7 and Gemini 4 Carbon 76.4; ahead of Claude Opus 5.5 (46.6) and Qwen4 Max (45.8). Weakest: attributes 60.8%; strongest: layout 87.0%. The benchmark is their own and the judges are an LLM roundtable.
- Compact enough to run locally (needs a BF16 CUDA GPU; vLLM recipe provided, single sequence).

## Where they are strong (don't pretend otherwise)
- Semantic layered output that pastes into Figma/Illustrator; handles text, charts, CAD, screenshots, diagrams, photos.
- Free open weights + MIT + big-brand distribution: anyone can self-host or undercut on price. Pay-per-credit, no subscription, matches low-commitment users.
- Momentum: 3.5k likes in under 4 weeks, active release cadence.

## Likely gaps / angles for SuperSVG (interpretation, validate)
- Method: they generate SVG tokens autoregressively (hallucination risk on exact geometry/colors; "attributes" is their weakest score; greedy decoding can loop on photos, their own docs advise higher temperature). SuperSVG is superpixel + differentiable-rendering (DiffVG) synthesis: fidelity to the source pixels by construction, deterministic optimisation. Position on faithful reproduction, not semantic grouping.
- Their output is ~6-46 KB with 11-32 groups: editable but approximate; check whether SuperSVG's path/color accuracy beats it on photos (LPIPS/PSNR are in their bench, so a head-to-head is possible).
- Cost/infra: their model needs a 2048px, 30k-token decode per image; compare cost and latency per image against SuperSVG on the same GPU.
- Their license is MIT, so SuperSVG cannot win on openness; it has to win on quality, price or workflow.

## Recommended next steps
1. Run both on the same 20-50 image set (logos, screenshots, photos, CAD), score with LPIPS/PSNR, size, path count, time. Do it on a RunPod/Lambda GPU only with an explicit go-ahead on price.
2. Read the arXiv paper for training data and failure modes (needs arxiv.org allowed).
3. Decide positioning (fidelity vs semantic layers) before writing the pricing/landing copy.
4. Set a weekly watch on the HF/GitHub repo and unlimitedsvg.io pricing page.
