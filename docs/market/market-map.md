# Market Map: raster-to-SVG vectorization (SuperSVG)
As of 2026-12-19. Status: draft for confirmation. Next step after confirmation: `/gtm-planner:positioning`.

**Sources used:** public web research (pages fetched 2026-12-19 unless noted), Ahrefs free domain-rating tool only (keyword volumes refused: "Insufficient plan"), the repo's `intent.md`, the existing Unlimited SVG brief, and the team's own 20-image benchmark. Similarweb and HubSpot are not connected, so there are no traffic or funnel numbers. **No Business Snapshot exists** (intake was not run), so the map is built from `intent.md` and is weaker on ICP and goals.

## Executive summary
The paid core of the market is two subscriptions at about $10 a month (Vectorizer.AI $9.99, Vector Magic $9.95), both owned by the same company, Cedar Lake Ventures, and both with a paywall at the download button that reviewers complain about. Around them sit free tools (Adobe Express, Picsvg, Atomm, Inkscape), Adobe Illustrator as the pro default, Recraft as a platform with a $0.11 API price, and a new entrant, Baidu Unlimited SVG, with credit packs from $4.90 and no subscription. Baidu already holds the "pay per use, no subscription" position that `intent.md` plans to use, so that is not a clean gap.

Nobody in the direct set publishes reproducible quality metrics. Vectorizer.AI's claims are qualitative ("sub-pixel precision", "every curve, carefully traced"). That is the most open position, but SuperSVG cannot claim it yet: its own benchmark shows PSNR ~25 and LPIPS ~0.22 (better than Baidu in that test) but ~1000 paths and ~540 KB per SVG, against Baidu's ~94 paths and ~20 KB. The ICP (craft, signage, laser) feels file weight first. Cricut reportedly rejects SVGs over 5,000 paths (vendor source), and craft users complain about bloated files.

The real competitors are the $10 subscription for repeat users and a $10 to $50 freelancer or a free tool for one-offs. Positioning should be decided on fidelity plus lightweight, craft-ready output plus no subscription, and only after the output size problem is understood.

## Market definition
- **Narrative categories in play:** "AI vectorizer / convert image to vector" (Vectorizer.AI, Recraft, Picsvg), "vector magic" automation (Vector Magic), "design suite feature" (Adobe Image Trace, Concept to Vector), "free converter" (Adobe Express, Atomm, Picsvg), "open-source tracing" (Inkscape/potrace), and the new "SVG as generated code" (Baidu Unlimited SVG).
- **Job to be done:** get an SVG I can cut, print, embroider or edit, from an image I already have, without redrawing it, and without learning a tool.
- **Words already claimed:** "AI", "fully automatic", "sub-pixel precision" (Vectorizer.AI, Vector Magic), "semantic layers / Figma ready" (Baidu). Not claimed in the pages read: "pixel-perfect", published metrics, "craft-ready / cut-ready file size". This is an inference from the pages read, not from a full audit.

## Three-layer map
**Layer 1, direct** (why us and not them?)
- Vectorizer.AI, Vector Magic (same owner), Baidu Unlimited SVG, Recraft Vectorize.
- Also free web converters: Picsvg (free, 4 MB cap), Atomm Image Vectorizer (free, affiliated with xTool).

**Layer 2, same job, different offer** (why this kind of solution?)
- Adobe Illustrator Image Trace and Concept to Vector, in a creative suite.
- Adobe Express free SVG converter (up to 40 MB, no card).
- Inkscape Trace Bitmap (potrace), free and open source.
- CorelDRAW PowerTRACE ($269/yr or $39/mo per Atomm), Cricut Design Space and Silhouette Studio built-in tools, Kittl, Linearity Curve, Photopea.
- Vectorizer.io is **a different product** from Vectorizer.AI: an API-only offer, "no longer open to new users (as of March 2024)" per its own page.

**Layer 3, non-competitive alternatives** (why act at all, and why now?)
- **Hire a freelancer.** Two Fiverr gigs read: lowest visible price $10, past orders around $50, delivery from 12 hours to 4 days. Working estimate (inference, thin sample): $10 to $50 per simple logo. This is the real anchor for a EUR 4.99 pack of 10, and the weakness is turnaround against seconds.
- **Redraw by hand, use the raster as is, do nothing.** No sourced data found. For a one-off logo for a craft or sign job, "use a free converter and live with the result" is probably the largest competitor (assumption, to be validated with users).

## Priority competitors (5)
Chosen for what they decide for SuperSVG: price anchor, incumbent workflow, platform threat, and the closest pricing model.

### 1. Vectorizer.AI
- **Category / promise:** "Convert Images to Vectors Online"; "Every curve, carefully traced"; "No user input is required" (https://vectorizer.ai/).
- **ICP:** logo and brand designers, print and sign shops, Cricut and vinyl users, laser/CNC, people vectorizing AI art, and developers via API. Nearly the same ICP as SuperSVG.
- **Mechanism:** deep networks "trained from scratch on our own dataset" plus "the Vector Graph, our computational geometry framework"; fits whole shapes, shared boundaries, exports SVG/EPS/DXF/PDF with a cutting preset (https://vectorizer.ai/about).
- **Price:** web app $9.99/month unlimited, no API; API $9.99 for 50 credits up to $4,999.99 for 100,000 ($0.20 down to $0.05 per credit); auto-renewing, non-refundable (https://www.vectorizer.ai/pricing).
- **Strengths:** the reference point (even Recraft's blog calls it "the benchmark", https://www.recraft.ai/blog/best-image-vectorizers, a competitor's statement); Ahrefs DR 70; free preview.
- **Vulnerabilities:** download paywall and no pay-per-use on the web app, so a one-logo user must start a subscription; Trustpilot 3.1/5 on only 2 recent reviews (too thin), complaints about the paywall ("bait-and-switch") and throttling (https://au.trustpilot.com/review/vectorizer.ai); no published benchmark or metric. A rival blog says uploads may be used for training, **unverified**, check their terms before using it in marketing.

### 2. Vector Magic
- **Category / promise:** "Turn your images into clean vector art like magic" (https://vectormagic.com/).
- **ICP:** businesses needing logos in consistent formats, print, embroidery and cutting; sign makers and T-shirt sellers (from testimonials).
- **Mechanism:** automatic full-colour tracing, sub-pixel edge precision, a manual editor for segmentation fixes, 2 MP online limit.
- **Price:** Online $9.95/month unlimited; Desktop $295 one-time (https://vectormagic.com/pricing). A third-party page lists $4.99, which conflicts with the pricing page, so the page figure is used.
- **Strengths:** the only perpetual-licence option; manual editor; DR 73.
- **Vulnerabilities:** Trustpilot 2.3/5 on 22 reviews, 77% one-star: "free" claim then payment at download, refused refunds, email-only support (https://ca.trustpilot.com/review/www.vectormagic.com). Trustpilot notes the company does not invite reviews, so the sample may skew negative.

### 3. Adobe (Illustrator Image Trace, Concept to Vector, Express)
- **Category / promise:** a suite feature: "Turn rough ideas into vectors" (https://www.adobe.com/products/illustrator/vectorize-image.html).
- **ICP:** designers first, but the page also names small business, students and makers (vinyl, laser).
- **Mechanism:** control and ecosystem. Recraft's blog calls Image Trace "the most controllable" and classical (more anchor points, more cleanup), a competitor's view.
- **Price:** single-app list price not verified on Adobe's site; third parties say about $23/month. Adobe Express offers a free converter, "no credit card required" (https://www.adobe.com/express/feature/image/convert/svg?country=us).
- **Strengths:** the default for existing designers (sunk cost) and a free entry point.
- **Vulnerabilities:** a subscription is overkill for a one-off; not an API-first product for third parties (inference).

### 4. Recraft (Vectorize)
- **Category / promise:** "Convert images from PNG, JPG or WebP to SVG in seconds with the Recraft AI vectorizer" (https://Recraft.ai/image-vectorizer).
- **Mechanism:** vectorize and text-to-vector on one canvas, with Figma and Framer integrations (self-description).
- **Price:** API $0.0110 per unit at 10 units per request, so about $0.11 per request (my arithmetic); Pro $0.44 per request (https://www.recraft.ai/pricing?tab=api). Free web tier: 5 MB cap, sign-in to download, no commercial licence on free images.
- **Strengths:** DR 77, a free tier, a public per-image API price.
- **Vulnerabilities:** vectorizing is a side feature of a generative platform (inference); free-tier licence limits.

### 5. Baidu Unlimited SVG
Covered in [`unlimited-svg-brief.md`](unlimited-svg-brief.md), not re-verified. Key points: MIT open weights, credit packs from $4.90 with no subscription, 3.5k HF likes in under four weeks (as of the brief), self-reported and LLM-judged benchmarks, DR 37 for unlimitedsvg.io.
**Team benchmark (own test, 20 images, not independent):** SuperSVG ~3 s per image, PSNR 25.1, LPIPS 0.22, ~1000 paths, ~543 KB. Baidu ~181 s per image, PSNR 12.8 on transparent background and 18.4 on a gray background (the gray figure is the fairer one; LPIPS 0.34 and 0.22), ~94 paths, ~20 KB, and 1 of 20 failed with an incomplete SVG. Raw results and scripts live in the project files under `benchmarks/unlimited-vs-supersvg/` (not committed to this repository). Treat as directional only.

## Positioning map
**Axes where the market differentiates (read from the pages):**
1. **Commitment model:** subscription (Vectorizer.AI, Vector Magic, Adobe) vs credits (Baidu, Recraft API) vs free (Adobe Express, Picsvg, Atomm, Inkscape).
2. **What the output promises:** faithful trace and fewer nodes (Vectorizer.AI, Vector Magic) vs semantic and editable layers (Baidu, Recraft) vs manual control (Adobe, Inkscape).
3. **Proof:** qualitative claims only (Vectorizer.AI, Vector Magic, Adobe) vs a self-published benchmark (Baidu) vs none.

**Occupied positions:** subscription plus "automatic tracing" (Vectorizer.AI, Vector Magic); suite control (Adobe); free and basic (Adobe Express, Picsvg, Atomm); credits plus semantic layers (Baidu); platform plus API (Recraft).

**Where SuperSVG sits today (honestly):** nowhere in buyers' minds yet; it is not launched. In the product itself it is closest to "automatic tracing, no subscription", with very fast processing (3 s) and good pixel fidelity, but heavy output. It also has a licensing gate: `intent.md` says no public or paid launch before commercial rights to the code and weights are confirmed.

**Open spaces (tested against the three-part test: relevant, open, reachable):**
- `[GAP HYPOTHESIS]` **Measurable, published quality.** Relevant: unclear, most buyers do not read metrics (needs user evidence). Open: yes in the direct set; Baidu publishes only its own. Reachable: only if the size/path count is fixed or explained. Resolve with: a public, reproducible comparison against Vectorizer.AI and a traditional tracer on the same set, and interviews on whether quality proof changes a decision.
- `[GAP HYPOTHESIS]` **One-off, no subscription for makers.** Relevant: yes, the paywall and subscription complaints are the visible pain. Open: partly, Baidu has credit packs from $4.90 and free tools exist. Reachable: yes. Doubt: it is a pricing difference, not a durable position, and light users may be satisfied by free tools. At about 30 images a month the $9.99 subscription is cheaper per image than EUR 9.99 for 30 (inference), so this only wins for occasional users.
- `[GAP HYPOTHESIS]` **Craft-ready, lightweight SVG** (path budget, cut/engrave friendly). Relevant: likely for the stated ICP (vendor sources only). Open: nobody in the pages read claims it. Reachable: **no today**, 1000 paths and 540 KB is the opposite. Resolve with: a path-simplification control and a test against Cricut/laser limits.
- `[GAP HYPOTHESIS]` **Privacy / no training on uploads.** Relevant: raised in a vendor-summarised forum guide (unverified). Open: unknown, Vectorizer.AI's terms were not checked. Reachable: yes by policy (24 h retention is planned). Resolve with: reading competitor terms.
No position passes all three tests yet, so none is labeled `[GAP]`.

## Category dynamics
- "AI" is now table stakes in the name or copy of Vectorizer.AI, Recraft and Adobe. The "AI vectorizer" listicle genre is crowded, mostly written by vendors ranking themselves first (Atomm, Recraft, AllThingsVector, svgvector.com), so treat that content as claims, not evidence.
- Pricing is shifting from $10 flat monthly toward credits and per-request API prices ($0.05 to $0.20 Vectorizer.AI API; about $0.11 Recraft). EUR 0.33 to 0.50 per image for SuperSVG's packs is above both at volume.
- 2026 entrants: Baidu Unlimited SVG (2026-11-25), Recraft V4 vector models (date unconfirmed), Picsvg new filters. Product Hunt was not queried.
- Search is hard to enter: incumbents have DR 70 to 87 (Vectorizer.AI 70, Vector Magic 73, Recraft 77, Convertio 81, Inkscape 87) against 37 for unlimitedsvg.io and 15 for svgconverter.app. Keyword volumes are unavailable.
- Pains reported secondhand: converters that embed the PNG in an SVG, watermarks and login walls, bloated paths slowing cutters, privacy of client logos. Not read directly on Reddit.

## Positioning hypotheses (directions, not decisions)
1. **Faithful and provable.** "Vector that matches your image, with the numbers to show it." Needs a public benchmark and a fix for file weight. Risk: buyers may not care about metrics.
2. **Pay once, no subscription, for makers.** "Convert one logo without a subscription; first one free." Easy to build and test; risk: Baidu and free tools already sit near it.
3. **Craft-ready SVG.** "Light, clean paths that cut." Strongest fit with the ICP if SuperSVG can control path count; not credible until it can.
These combine: 2 for entry, 3 as the quality claim, 1 as proof.

## Open questions
1. **Confirmed by the product owner (2026-12-19):** the first-free-then-packs pricing in `intent.md` is still the plan.
2. **Resolved by the product owner (2026-12-19):** the ICP is designers and illustrators (not craft or developers). See the update at the end. Intake is still not run, so the rest of the snapshot is missing.
3. **Licensing gate:** are rights to SuperSVG weights confirmed? Positioning is moot until they are.
4. **Source choices recorded:** Similarweb not connected (fallback: public web, no traffic numbers); Ahrefs keyword data needs a paid plan (fallback: domain ratings only); HubSpot not connected (no funnel). Do you want to connect or supply exports for any of them?
5. **Needs verification:** Adobe's list price, Vectorizer.AI's training-use terms, Cricut's path limit, Recraft plan prices, potrace/VTracer primary pages, direct Reddit/G2/Product Hunt evidence, Upwork pricing, a larger Fiverr sample.
6. **Benchmark caveats:** own test, 20 images, one Baidu failure, transparent vs gray background changes Baidu's PSNR from 12.8 to 18.4. Should the benchmark be rerun on logos and line art, the stated priority, rather than a mixed set?
   **Answer (product owner, 2026-12-19):** no, use a broad set instead: logos, photos of logos, illustrations, paintings, photos, 3D art, at different detail and quality levels. Make it a periodic pipeline, not a one-off.

## Update 2026-12-19: ICP decision and router idea (from the product owner)
- **ICP: designers and illustrators.** Effects on this map: Adobe Illustrator Image Trace, Recraft and Vectorizer.AI become the competitors that matter most; Cricut/laser limits and craft-ready file weight matter less (the "craft-ready" hypothesis is demoted); clean, editable paths and few nodes still matter, since designers will open the file in an editor. The subscription argument also weakens: many designers already pay for Adobe (sunk cost), so the pitch for them is speed and quality on awkward inputs, not price alone.
- **Router idea:** detect the image type, ask the user to confirm it (logo, illustration, line art, photo), choose a pipeline and settings per type, and require acceptance of the terms of use (user responsible for what they do with the output) before processing. Assessment is in the thread; it fits the `intent.md` priority (logos, icons, line art and illustrations first, photos experimental) and addresses the weight problem in the benchmark, which is type-dependent. Not yet validated: whether per-type pipelines beat one model, and whether the extra confirm step costs free-trial conversion.

## Benchmark design (agreed direction, 2026-12-19)
- **Categories:** logos (clean), photos of logos (perspective, noise), icons and line art, illustrations (flat and detailed), paintings, photographs, 3D renders and art. Each at low, medium and high detail, and good vs degraded quality (low resolution, JPEG artifacts, transparent and coloured backgrounds). Aim for about 10 images per cell; start smaller.
- **Rights:** only images you own or public-domain/CC0; keep a manifest with source and license per image.
- **Metrics:** PSNR, SSIM, LPIPS, path and node count, file size, seconds, cost per image, failure rate, plus a small blind designer rating for editability.
- **Fairness:** same flattened background (the transparent vs gray difference moved Baidu's PSNR from 12.8 to 18.4), fixed input size, pinned model versions, log each run's date and version.
- **Periodic pipeline:** a script plus config run on a schedule (monthly) that reruns the open engines (SuperSVG, Baidu, VTracer, potrace) and appends results to a CSV with versions; paid services run manually or by API only where their terms allow automation. Existing starting point: the benchmark scripts kept in the project files (not in this repository).
