# Birthday Picnic · v001

17 December 2026 · Local launch artwork

[Six designs](exports/review/overview.jpg) · [Small sizes](exports/review/small.png) · [Light and dark tabs](exports/review/tabs.png) · [Final prompts and inputs](prompts.md) · [Export ZIP](birthday-picnic-v001.zip)

The gift starts with two people smiling at each other over a red parcel. Its letter celebrates the small moments they share, including a laugh in the rain. The brighter outdoor exchange leads the cover because their expressions still read at 80 px. The wider of two framings leaves clear sky above his hair and gingham below the cake. The candlelit wish has room to breathe in the wide social image.

## Artwork and suggested alt text

| File | Delivery size | Suggested description |
| --- | --- | --- |
| [Product](exports/product.webp) | 960 × 960 WebP | A couple exchange smiles over a red gift, wildflowers and a birthday cake on a checkered picnic blanket. |
| [Store ticket](exports/ticket.webp) | 686 × 373 WebP | An ivory ribbon comes loose from a red box with gold stars in a sunny meadow. |
| [Favicon](exports/favicon.png) | 512 px transparent PNG, [ICO](exports/favicon.ico) and 16, 32, 48 px PNGs | A red heart balloon with a painted highlight. |
| [QR template](exports/qr-blank.png) | 1254 × 1254 PNG and [layout](exports/qr-layout.json) | Blank cream paper on gingham, framed by poppies, strawberries and a red heart seal. |
| [Email](exports/email.jpg) | 288 × 288 JPEG | The couple laugh cheek to cheek under a red umbrella. |
| [Social](exports/social.png) | 1200 × 630 PNG | Four striped candles light a strawberry cake on a picnic blanket at dusk. |

## Sources and method

The [opening](../../../../../Artifacts%20creation/Birthday%20Picnic/index.html), [fictional story](../../../../../Artifacts%20creation/Birthday%20Picnic/config.js), [interactions](../../../../../Artifacts%20creation/Birthday%20Picnic/picnic.js) and [design decisions](../../../../../Artifacts%20creation/Birthday%20Picnic/design/DECISIONS.md) guided the selections. The cover follows the opening’s three candles. Social uses the four striped candles shown when the age field is empty. The sample age, personal text and final surprise stay private.

The built-in image generator used the gift’s original illustrations and three sample screen captures. [Exact prompts](prompts.md) include the cover adjustment. [Masters](masters/) retain the original PNGs. The gift-visuals export helper made the delivery files with ImageMagick. The ZIP contains only the 11 files directly in [exports](exports/), including the icon variants and reusable blank card.

## Checks

- Played the fictional gift through ribbon pull, photos, favourite selection, candles, cake, letter, camera, both sides of the print and replay in Chromium at 390 × 844. Checked the opening at 320, 412 and 1536 px widths. These were emulated views.
- Inspected every export, the 80 and 96 px email views, 16 and 32 px icons on light and dark, and a 160 × 87 ticket using the storefront clip and a temporary label. The label overlapped the lower box but left the bow clear. A square social crop trims the plate rim and keeps the full cake and flames visible.
- Centred the code on the painted paper at (623, 606). A 624 px square of solid #FDF6E4 reserves space for a 448 px symbol in #192B49. The blank has no scannable payload. Both reserved-domain test lengths decoded exactly at 1254 px and as 480 px JPEGs. [Check record](exports/review/checks.json).
- Keep [review](exports/review/) separate from delivery. Its codes are test fixtures. Only the delivery backend creates real codes for eligible orders. No physical phone scan, live order or deployment was involved.
