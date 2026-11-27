# ForeverLink performance report

6 November 2026 · local production builds · branch `Website-optimization`

The frontend loads earlier and does less redundant scroll work. Layouts, typography, illustrations, motion and local product flows are preserved. Desktop Lighthouse targets are met on the four measured pages. Mobile loading improved substantially, but the home page remains below 90 and three pages still exceed the 2.5s LCP target. These are laboratory results, not field Core Web Vitals certification.

## Before and after

Baseline: clean commit `bf3a4ba3f008bab2979567b06062120c9c9aad91`, built and copied before edits. Both versions use React Router's production server with compression, at localhost ports 4173/4174. Lighthouse **13.6.0**, Chromium, cold navigation, default simulated mobile throttling and the actual desktop configuration. Measurements ran serially. Scores are single-run diagnostic comparisons, not statistical medians.

| Device / page | Performance before → after | LCP before → after | CLS before → after |
|---|---:|---:|---:|
| Mobile Home | 53 → **88** | 6.01 → **3.91s** | 1.008 → **0.012** |
| Mobile Store | 91 → **95** | 3.33 → **3.00s** | <0.001 → <0.001 |
| Mobile Custom | 81 → **91** | 4.96 → **3.53s** | 0.004 → <0.001 |
| Mobile About | 91 → **100** | 1.77 → **0.90s** | 0.175 → **0.000** |
| Desktop Home | 74 → **99** | 1.17 → **0.88s** | 0.696 → <0.001 |
| Desktop Store | 99 → **100** | 0.83 → **0.62s** | <0.001 → <0.001 |
| Desktop Custom | 98 → **100** | 1.00 → **0.72s** | 0.002 → <0.001 |
| Desktop About | 100 → **100** | 0.54 → **0.24s** | 0.003 → <0.001 |

Final Lighthouse total blocking time is **0ms** on all eight audits. Mobile Home first contentful paint improves from 1.75s to 1.20s; Store/About to 0.90s. Measured navigation transfer falls by approximately 96KB on mobile Home, 48KB on Store and 60KB on Custom.

## Bottlenecks addressed

- **Hydration moved the entire story.** A small synchronous bootstrap establishes the existing cinematic layout before first paint. Reduced motion, enlarged text and short landscape layouts retain the readable fallback. No JavaScript still produces the static five-chapter story.
- **A blocking external font chain and duplicate origins.** Fonts now use the existing local families; matching aliases reuse the same URL. DM Serif WOFF2 files save **79,140 bytes / 57.1%** versus their TTF sources. Decompressed glyph outlines, metrics and shaping tables were verified. Page-specific font preloads remove the About startup shift.
- **Below-fold illustrations competed with the visible hero.** Hero preloads match each picture/srcset. Full-quality chapter and inspiration downloads follow the hero, with immediate overrides for scrolling, focus, pointer intent, restored positions and hashes. Static `noscript` artwork is retained.
- **Oversized mobile artwork.** The browser can select a 768px Home variant (**36.8% smaller**) or 960px Custom variant (**32.1% smaller**). Original full-resolution files remain available for higher pixel densities. Visual comparisons at both densities preserve the composition, color and legible details. These variants are high-quality responsive derivatives, not pixel-identical encodings.
- **Redundant per-scroll work.** Completed hero/story phases, identical aura transforms and clamped invitation progress no longer rewrite the DOM. Header geometry is cached between layout changes. Offscreen cards skip geometry/palette work; color extraction runs only for contributing cards.
- **Large empty-state asset.** Lossless WebP saves **143,496 bytes / 44.1%**, with identical decoded pixels. Other lossless image experiments increased size and were rejected.

In a fixed 120-frame later-homepage scroll workload at 4× CPU throttling, cinematic mutations fall **468 → 0**. Style recalculations fall **591 → 474 desktop** and **590 → 473 mobile**; script time falls **9.9% desktop / 21.6% mobile**. Mobile median frame interval remains **16.7ms**, with no frames over 25ms in this sample. Desktop remains approximately 50ms/frame, including an unthrottled repeat. Chromium reports **software compositing/rasterization with SwiftShader** in this environment; a universal hardware-accelerated 60 FPS claim would be unsupported.

## Verification

- `npm run typecheck`, `npm run build` and `git diff --check` pass.
- All **14 production URLs**, including all five product details and all three legal pages, load at **1440×900 desktop** and **390×664 mobile (DPR 3)**: **28 checks**, zero runtime errors, failed requests or horizontal overflow. Additional 412×823/DPR 1.75 comparisons verify responsive asset selection. The iPhone device preset uses the viewport above; separate existing regressions also exercise 390×844 and narrower widths.
- **14 final focused Playwright executions pass**: startup CLS/local fonts; completed phases and reverse scrolling; no-JavaScript artwork; priority override on fast scroll; product tabs/favorites/message drafts; support search/request preview; current review controls. Existing checks also cover menus, keyboard focus, custom request stages, clipboard failure, resizing, invitation folding, reduced motion and spatial transitions.
- **26 paired screenshots** cover initial viewports plus story/store/invitation checkpoints. All matching document heights are unchanged. Most mobile screenshots are pixel-identical; observed differences are responsive image encoding and transient motion/compositing phases. Side-by-side inspection found no material layout or design regression. Lower-density hero comparisons were inspected separately.
- The broader production run recorded **99 passed, 1 skipped, 24 failed**. Of those failures, **19** are baseline-proven stale expectations (retired headings/review counter, old FAQ structure and header color), **4** depend on development-only module URLs or hard-coded port 5173, and **1** was the new loading-order test/race, corrected and passing in the final focused run. The old tests are unchanged; assertions after their obsolete checkpoints remain unverified by those tests. Current product/support/review flows have separate passing coverage.

## Remaining limits

Mobile Home is **88**, and mobile Home/Store/Custom LCP still exceeds **2.5s** under Lighthouse's slow network simulation. Preserved artwork, typography and cinematic resources still have a delivery cost. React/router bundles remain largely unchanged; the five-item catalogue did not justify virtualization or speculative memoization.

Event Timing samples at 4× CPU show mobile maximum observed interaction durations of **16–80ms** across the five sampled flows. Desktop has occasional samples above 200ms. An isolated Store sample rose from 192ms to 296ms; a targeted 12-interaction filter comparison then produced the **same 184ms median / 224ms maximum** for both builds, dominated by presentation delay rather than JavaScript handlers. This does not establish field INP ≤200ms or uniformly improved desktop input latency.

Headless Chromium and emulated devices cannot qualify physical-device GPU behavior, thermal throttling, Safari/Firefox rendering, real network/CDN delivery or field LCP/INP distributions. No deployment was performed. The next validation step is a controlled real-device review of this branch, followed by field measurements when deployment is authorized.

## Evidence and reproduction

Raw Lighthouse JSON, browser summaries, screenshots, scroll metrics, interaction samples and image-quality experiments are in [`performance-evidence`](/home/Carbon/Local_E/Codex/FL-redesigning/performance-evidence). Final results are under `release/`; the preserved starting build and measurements are under `baseline/`. The Browser plugin was unavailable; validation used the installed Playwright and system Chromium.

From the frontend directory, run `npm run typecheck` and `npm run build`, then start with `HOST=127.0.0.1 PORT=4174 npm start`. Run the focused production tests with:

```bash
PLAYWRIGHT_CHROMIUM_EXECUTABLE=/usr/bin/chromium npx playwright test \
  --config ../performance-evidence/playwright.config.ts \
  performance.spec.ts production-flows.spec.ts --workers=1
```

Lighthouse CLI defaults to mobile; use `--preset=desktop` for desktop. The workspace evidence scripts record the exact local measurement setup. Guidance used: [Google's LCP optimization guide](https://web.dev/articles/optimize-lcp) and [font performance practices](https://web.dev/articles/font-best-practices).

Changes are local to the redevelopment workspace. Nothing was pushed, uploaded or deployed; the original website was not modified.
