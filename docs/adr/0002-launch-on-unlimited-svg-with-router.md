# 0002. Launch on Unlimited SVG behind an image-type router

- Status: proposed
- Date: 2026-12-19

## Context
SuperSVG's code and weights have no commercial license (see `docs/legal/supersvg-license-request-draft.md`; the launch gate in `intent.md`). Baidu's Unlimited SVG lists an MIT license on its Hugging Face page, but its base-model and weights terms are still to be read. Market position and the open-engine options are in `docs/market/market-map.md` and `docs/plans/engine-decision-plan.md`.

## Decision
- The goal is the product, not one engine. Launch on Unlimited SVG as fast as possible, after the license check; keep SuperSVG and a better engine as a longer track.
- Audience: designers and illustrators. Claim: clean, editable paths plus a published fidelity score, robust on poor inputs. No comparative quality claims until the benchmark supports them.
- Offer: 3 free conversions, then $0.99 per image sold as prepaid packs through a merchant of record (to be chosen). A pilot may reduce the free allowance if GPU cost is high.
- Router: the system pre-selects the image type, the user confirms or changes it, and must accept the terms of use (user responsible for output use) before processing. Uploads are deleted within 24 hours and never used for training. A declaration of the right to convert and a takedown contact are required.
- Abuse control: verified email, bot protection, device fingerprinting as one signal only (legal basis to be documented), daily spend cap, emergency switch.
- Latency of about 3 minutes accepted at launch, with progress, email on completion and automatic refund on failure.
- Web app first; API keys from the personal area (passkey, MFA, invoice and payment settings, separate documentation) shortly after on the same credit ledger; MCP server later.
- Photos are benchmarked but excluded from launch scope and claims. Brand, font and color matching is phase 2.

## Alternatives considered
- Reverse engineer or rewrite SuperSVG in Rust: still a derivative work, so no license is avoided; weights are not covered.
- Clean-room rebuild from the paper: months of work and a five-figure compute cost (rough estimate), only worthwhile if SuperSVG clearly wins and the authors refuse.
- Wait for the authors' answer: blocks the launch on a reply that may not come.

## Consequences
Launch speed depends on the Baidu license check and a measured GPU cost per image. Differentiation against Baidu's own hosted service rests on the designer-focused workflow, privacy and measured quality, not on the model. Open items: fingerprinting legal basis, counsel for terms and privacy, GPU provider and price approval. The decision stays proposed until the product owner confirms it.
