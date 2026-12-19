# Birthday book · Launch artwork v001

17 December 2026 · Local artwork for Forever Link

[Six designs](exports/review/overview.jpg) · [Small sizes](exports/review/size-check.png) · [Final prompts and references](prompts.md) · [Delivery ZIP](birthday-book-v001.zip)

The sender sets out to share one favourite photo and ends up filling a book. The cover leads with that book, its party-hat teddy and two taped memories. The wide ticket leaves room for the red ribbon to unfurl. It uses a cake close-up for the birthday print so the portrait stays private. The social preview pauses just before the wish.

## Delivery files and suggested alt text

| File | Size in pixels | Suggested description |
| --- | --- | --- |
| [Product](exports/product.webp) | 960 × 960 | A birthday scrapbook with a party-hat teddy, two glasses of chai in the hills and a couple watching the sunset. |
| [Store ticket](exports/ticket.webp) | 686 × 373 | A cake photo peeks out of a pink gingham present as its red ribbon comes loose. |
| [Favicon](exports/favicon.png) · [ICO](exports/favicon.ico) | 512, 48, 32, 16 | A smiling teddy in a striped party hat. |
| [Blank QR card](exports/qr-blank.png) · [Layout](exports/qr-layout.json) | 1254 × 1254 | A blank ivory panel on a scrapbook page framed by bunting, a little teddy and a flower-filled envelope. |
| [Email](exports/email.jpg) | 288 × 288 | An ivory envelope tied with a blue gingham bow and sealed with a red heart. |
| [Social](exports/social.png) | 1200 × 630 | Three candles glow on a pink cherry cake in an open book beneath the moon and stars. |

Use empty alt text if the surrounding text already conveys the same information. When a real code is present, describe its destination and offer the equivalent gift link.

## Sources and method

The [fictional sample](../../../../../Artifacts%20creation/Birthday%20book/Birthday-book.html), its [story](../../../../../Artifacts%20creation/Birthday%20book/config.js), [art notes](../../../../../Artifacts%20creation/Birthday%20book/ARTWORK.md) and [design decisions](../../../../../Artifacts%20creation/Birthday%20book/design/DECISIONS.md) informed the compositions. The built-in ImageGen tool created each illustration separately from the book, teddy, chai, sunset, cake and envelope references. [Full-resolution PNGs](masters/) retain the selected generations. The export helper applied the delivery crops, formats and QR reserve.

```sh
node "$HOME/.codex/skills/gift-visuals/scripts/export.mjs" "$fresh_pack" --center 626,585 --ink 43241B --paper FDF3E0
```

Use a fresh folder containing the six masters to repeat the export.

## Checks

- Walked through the sample in Chromium at 406 × 898, including the ribbon, photo viewer, notes, candles, wish, balloons, letter, back pocket and muted replay. Also checked the opening at desktop, phone and narrow reduced-motion sizes. These were emulated views.
- Checked all six exports, ICO frames, transparent 16 and 32 px icons on light and dark backgrounds, 80 and 96 px email views and the 88 px product thumbnail. After independent review, centred the cake so the full plate and all three flames fit a square social crop. Rechecked both shapes.
- The blank insert has a solid 624 px square centred at (626, 585), above the canvas centre to align with the taped panel. A 448 px symbol fits inside. Both short and historical-length synthetic links decoded exactly at full size and in a 480 px JPEG. See [checks](exports/review/checks.json). No physical-device scan or live delivery was tested.
- The ZIP contains only delivery files, including the blank card and layout. Codes under `exports/review/` are disposable .invalid tests. The delivery service creates real codes for eligible orders. Nothing was published.
