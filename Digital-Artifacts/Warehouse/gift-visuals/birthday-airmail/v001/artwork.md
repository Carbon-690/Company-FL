# Birthday Airmail · v001

17 December 2026 · Local artwork for Forever Link

[Delivery ZIP](birthday-airmail-v001.zip) · [All six designs](exports/review/overview.jpg) · [Full-resolution PNGs](masters/) · [Exact prompts](prompts.md)

## The moment

The recipient pulls a heart-sealed envelope from the kitten’s plane. The two gold cords show what they can reach for. This makes the cover specific to Birthday Airmail. The strawberry cake reads quickly as a birthday in the small email slot. The flight and the sealed letter leave the photos, words, age and final choice private.

## Files and suggested alt text

| Placement | Export | Description |
| --- | --- | --- |
| Product | [960 × 960 WebP](exports/product.webp) | A waving kitten in a pink plane delivers a heart-sealed birthday letter on two gold cords. |
| Store ticket | [686 × 373 WebP](exports/ticket.webp) | A kitten pilot flies above peach clouds, its pink scarf streaming behind. |
| Favicon | [512 px PNG](exports/favicon.png) · [ICO](exports/favicon.ico) | White kitten wearing blue flying goggles. Browser tabs use the page title. |
| QR template | [1254 × 1254 PNG](exports/qr-blank.png) · [Layout](exports/qr-layout.json) | A kitten pilot tops a blank airmail card with a pink heart seal. |
| Email | [288 × 288 JPEG](exports/email.jpg) | Three candles glow on a pink strawberry birthday cake. Use empty alt beside the same gift title when decorative. |
| Social | [1200 × 630 PNG](exports/social.png) | A heart-sealed envelope swings close beneath a little pink plane at sunset. |

## References and method

I followed the bundled [fictional gift](../../../../../Artifacts%20creation/Birthday%20Airmail/Birthday-Airmail.html) from delivery through replay. [Story](../../../../../Artifacts%20creation/Birthday%20Airmail/config.js), [art direction](../../../../../Artifacts%20creation/Birthday%20Airmail/ARTWORK.md), [journey](../../../../../Artifacts%20creation/Birthday%20Airmail/journey.webp) and [opening](../../../../../Artifacts%20creation/Birthday%20Airmail/preview.webp) informed the scenes. The [pilot](../../../../../Artifacts%20creation/Birthday%20Airmail/assets/pilot.webp), [sky](../../../../../Artifacts%20creation/Birthday%20Airmail/assets/sky.webp), [cake](../../../../../Artifacts%20creation/Birthday%20Airmail/assets/cake.webp) and in-game candle view supplied the shapes, lighting and colors. No customer material was used.

The built-in image generator produced six separate illustrations. The cover guided the other five. I revised the ticket and social compositions after crop checks. The [prompt log](prompts.md) records the inputs, prompts and revisions. The gift-visuals export helper and ImageMagick made the delivery files from the selected PNGs. Use a fresh pack for any re-export with `--center 622,674 --paper FDF1E3 --ink 42213D`.

## Checks

- Played the sample in Chromium with a 390 × 844 touch viewport. Pulled the mail, rubbed the foil, blew out the candles, took a slice, opened balloon notes, visited photos and the letter, picked a plan, started the song, muted and replayed. Also checked opening views at 320 × 720 with reduced motion, 412 × 839 and 1536 × 1024. These were emulated screens.
- Checked [actual sizes](exports/review/checks.json), [light and dark tabs](exports/review/tab-check.png) at 16, 32 and 48 px, transparent PNG and ICO frames, [email and cover thumbnails](exports/review/small-check.png) at 80/96 and 64/96 px respectively.
- The first social square clipped the propeller and mail. The [new center crop](exports/review/square-preview.png) keeps both complete. The original low wing also met the longest store label. The [local ticket test](exports/review/ticket-test.png) uses the site’s clipped corners, font and sample labels. The revised wing clears the label at 156, 180, 290 and 360 px card widths. Labels in this test are illustrative only.
- The 624 px blank square has a uniform cream fill around a 448 px symbol area. Two synthetic links on a reserved .invalid domain decoded exactly with zbarimg at full size and at 480 px JPEG quality 80. The ZIP carries only the blank template and its layout for eventual per-order encoding. All review proofs stay outside the ZIP.

Local verification only. Physical phones, print scanning and live services were outside this check. No store, delivery, eligibility or publishing changes.

