# A Year Together · Launch artwork v001

17 December 2026 · Forever Link · Local artwork

[Delivery ZIP](a-year-together-v001.zip) · [Six PNG masters](masters/) · [Overview with test QR](exports/review/overview.jpg) · [Small sizes](exports/review/slots.png) · [Final prompts and references](prompts.md)

The sample starts with someone looking back at a photo and smiling. The camera printing that laugh shows buyers what they can make their own. The little heart calendar gives it a sense of time. The closed parcel works best as the recipient’s invitation, so the social preview keeps the bow tied. The letter and final photograph stay inside the gift.

## Files and suggested alt text

| Artwork | Delivery size | Suggested description |
| --- | --- | --- |
| [Product](exports/product.webp) | 960 × 960 WebP | A pink instant camera prints a laughing couple’s beach selfie beside a calendar marked with hearts. |
| [Store ticket](exports/ticket.webp) | 686 × 373 WebP | A record plays beside a snapshot of a couple laughing under a red umbrella on a scooter. |
| [Favicon](exports/favicon.png) · [ICO](exports/favicon.ico) | Transparent 512 px PNG, with 16, 32 and 48 px PNGs and ICO entries | A smiling golden star with rosy cheeks. |
| [QR template](exports/qr-blank.png) · [Layout](exports/qr-layout.json) | 1254 × 1254 PNG | A heart-trimmed calendar with a blank cream page, a daisy and a pink heart. |
| [Email](exports/email.jpg) | 288 × 288 JPEG | A golden star and a pink heart lean cheek to cheek. |
| [Social preview](exports/social.png) | 1200 × 630 PNG | A little star peeks out from behind the satin bow of a pink parcel with a gold heart charm. |

Use empty alt text for a decorative thumbnail beside the same information. Pair any issued QR code with an accessible link to the gift.

## Sources and method

The [sample](../../../../../Artifacts%20creation/A%20Year%20Together/A-Year-Together.html), [README](../../../../../Artifacts%20creation/A%20Year%20Together/README.md), [story](../../../../../Artifacts%20creation/A%20Year%20Together/config.js), [chapters](../../../../../Artifacts%20creation/A%20Year%20Together/gift.js) and [Blender source](../../../../../Artifacts%20creation/A%20Year%20Together/source/sculpt.py) informed the compositions. The built-in image generator used the original Rose artwork and fictional adult sample photos 1 and 3. No customer media was used. The four square masters are 1254 px per side. The ticket is 1702 × 924 and the social image is 1734 × 907. The gift-visuals export script used ImageMagick to size and encode the files.

## Checks

- Played the sample in Chromium touch emulation at 390 × 844. Pulled the bow, tried mute, followed the calendar, opened the hugs story, changed the photo for the card, flipped a print, started and paused the record, marked the promises, opened the letter, revealed the last photo and tried Back, Save card and replay.
- Inspected all six exports and the [file checks](exports/review/checks.json). An independent review spotted a clipped star tip in the square social crop. The revised framing keeps the star, bow, box and charm inside the crop. The other five exports stayed identical.
- Reviewed a local size proof at 320, 412 and 1536 px viewport widths. Checked 48–96 px covers, 80 and 96 px email images, light and dark tabs at 16, 32 and 48 px, clipped store corners with a sample label and a 112 px square social crop. All images loaded with no reported browser errors or horizontal overflow.
- The 624 px reserved square is centred on the calendar page at (627, 734), below the binding. Its flat paper is `#FCF1E7` with `#49253F` ink for a 448 px symbol. Compact and historical-length synthetic links on the reserved .invalid domain both decoded at 1254 px and after reduction to 480 px JPEGs. Review proofs stay outside the 11-file ZIP. The delivery template is blank.
- These checks used software decoding and local browser emulation. No physical Android device, camera scan, live email client or messaging app was tested. The gift, store, QR eligibility, delivery and deployments are unchanged.
