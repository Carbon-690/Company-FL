# Storefront frontend — 28 October 2026

## Intent and scope

Build the existing `/gifts` placeholder into a responsive digital-gift shop inspired by the owner's three supplied references. Preserve the completed homepage and its existing store section. Continue React, TypeScript, React Router and CSS Modules. Work in the current checkout because the approved homepage includes uncommitted work that a fresh worktree would omit.

## Design decisions

- Warm ivory paper, wine accents, espresso text, self-hosted EB Garamond display typography and existing DM Sans UI typography.
- Editorial headline “A little gift. A forever feeling.” alongside a rotating, fanned gift showcase. Dots, previous/next and pause controls; pause on hover/focus and respect reduced motion.
- Searchable existing five-gift catalogue, occasion filters, featured/price sorting, browser-local saved gifts, and accessible native-dialog previews.
- Three columns on desktop, two on phones. Large illustrated thumbnails, compact serif titles, short descriptions, sample prices, hearts and preview buttons.
- Burgundy custom-gift banner links to `/custom`. Reuse global Header and Footer.

The existing generic placeholder and a literal mobile-only copy were considered. A separate responsive shop page is the implementation choice: it preserves the homepage and adapts the references to desktop as well as mobile.

## Product boundaries

Use the five historical fixtures in `app/data/gifts.ts`. Clearly mark collection/prices as preview data. Do not invent verified popularity, sales, discounts or delivery/security claims. Favourites stay in this browser. Gift previews link to the existing interactive demo destinations; no payment, ordering, auth or fulfilment integration is added.

## Implementation and verification

1. Generate and inspect opening/catalogue concepts plus coordinated illustration assets.
2. Write interaction coverage against the placeholder, then implement scoped page components and styles.
3. Check search/category combinations, empty/reset states, sorting, saved-gift persistence, preview focus/escape, carousel controls and reduced motion.
4. Check responsive geometry at 320, 390, 768 and 1440 pixels; compare desktop/mobile screenshots with reference design.
5. Run typecheck, production build, dedicated shop tests and affected homepage navigation tests. Review the final scoped diff.

## Image generation brief

Built-in Image Gen concepts: a warm ivory/wine editorial opening with a fanned illustrated gift deck, then a readable catalogue detail with cream cards and a burgundy custom-gift banner. Assets: cinematic hand-painted anime art for a sunset couple, romantic music still life, embrace beneath cherry blossoms, hugging teddy bears, and a cream cat beside a ribbon-tied love letter. All assets have no interface text, borders or watermarks; all actual UI remains semantic HTML.

Generated concepts are saved in `docs/design/storefront/`. Optimized production illustrations are in `public/assets/shop/` (five WebP files, about 1.1 MB total). The original generated PNGs remain in the generation library.

## Visual and interaction review

The in-app browser loaded the route and verified search. Its screenshot API failed, so local Playwright Chromium supplied screenshots at 1440×1000, the opening concept's native 1505×1045, and mobile 390×844. Responsive tests also covered 320 and 768 pixels. QA screenshots are outside the repository.

Comparison ledger:

| Area | Implemented result |
| --- | --- |
| Heading and hierarchy | The specified two-line serif heading with wine italic emphasis; native, selectable copy. |
| Palette | Warm ivory surfaces, espresso text, wine controls and light beige borders. Small notices darkened for legibility. |
| Showcase | Layered illustrated paper frames, controlled carousel rotation, dot/arrow navigation and pause control. |
| Catalogue | Three desktop columns, two mobile columns; image/play/heart, title, short description and price/action anatomy. |
| Rhythm | Desktop hero shortened after screenshot review so product discovery starts within the opening viewport. |
| Custom section | Wine banner, letter/cat artwork and a cream CTA to the existing custom page. |

Intentional adaptations: preserve the actual site's Header/Footer rather than the concept's invented brand mark; keep historical fixture prices (the first concept mislabels two); use the full-width search from the catalogue concept; include necessary result/reset and browser-local saved-state feedback. No unsupported trending/sales claims, cart or live checkout is implied. Above-the-fold copy follows the opening concept, with active gift titles replacing its decorative handwritten caption.

Review fixes: suspend rotation throughout an open preview so the originating slide remains focusable; trap preview Tab navigation and restore focus; make controls ready only after hydration; persist favourites before acknowledging their save, so immediate reloads retain them. Reduced-motion, unavailable/corrupt storage and zero-result cases are covered.

Final validation: `npm run typecheck`, `npm run build`, `git diff --check`, and `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/usr/bin/chromium npx playwright test tests/store-page.spec.ts tests/storefront.spec.ts --workers=2 --reporter=line` all pass (34 browser checks). Final screenshot capture found no application errors, missing images or horizontal overflow. The generated concepts and latest browser screenshots were inspected directly with `view_image`; the intended palette, typography, fanned composition, card anatomy and responsive rhythm are verified with the adaptations above.

The additional homepage navigation selection passed six checks. Two existing `cinematic.spec.ts` cases still expect a removed “Explore gifts” journey CTA at line 153 and fail before reaching the new route. That unrelated homepage assertion is left unchanged. No commit, push or deployment was requested or performed.

## Sticky storefront header and controls

The owner requested matching the original website's scrolling behaviour. Read the original `store.html:82`, `store.css:14`, `global.css:66–72`, and `Home.css:473` in `/home/Carbon/Local_E/Codex/FL-Website-Codebase`. The old store uses a fixed 60px navigation and a native sticky search/category group directly below it; the homepage uses a sticky glass header and a 75px controls offset. Controls remain bounded by the product section. The original source was read without modification.

The new `/gifts` header root sticks at the top in normal document flow. Its ResizeObserver publishes the actual header height (including its border), and the native sticky controls use that offset. The search, occasion chips, sort and result/reset row dock together only when reached, release at the collection end, and return to their original flow when scrolling back. An ivory background fade prevents product content showing through the controls. Menu and dialog layers stay above both sticky regions. Other routes retain their existing header positioning.

`tests/store-sticky.spec.ts` verifies header position, the docking threshold, section-boundary release, return scrolling, responsive offsets at 320/390/768/1440 pixels, overlay layering and focus restoration. Resize tests wait for actual browser layout frames before checking scroll anchoring. Local Chromium screenshots were visually inspected because the in-app browser's screenshot path was unavailable; the browser itself loads the updated page.
