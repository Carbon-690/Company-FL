# Boyfriend Board Exam · v001

17 December 2026 · Local Forever Link artwork

[Overview](exports/review/overview.jpg) · [Delivery files](exports/) · [PNG masters](masters/) · [Generation prompts](prompts.md)

## The moment

He thought he could ace a quiz about the two of them. Now his pencil has stopped, and she is watching him through her glasses. That pause makes the challenge readable even on a 96 px product cover. The heart-sealed envelope works as an invitation in the social preview. The questions, dares and final certificate stay private.

## Sources and method

The [gift folder](../../../../../Artifacts%20creation/Boyfriend%20Board%20Exam/) contains the fictional sample, its README, config.js, illustrations.js and all reference art. The opening uses assets/cover.webp and assets/pencil.webp. The character poses come from assets/exam/1-question.webp, 2-question.webp, 3-question.webp and 7-question.webp. The card draws on 10-question.webp, 16-question.webp and assets/paperclip.webp. The cream examiner keeps her glasses and gingham bow. The orange tabby takes the exam.

Built-in ImageGen made six separate compositions. A second pass corrected the product pencil tip. The four square PNGs measure 1254 × 1254 and both landscape PNGs measure 1729 × 910. The gift-visuals export helper performed the crops and format conversions. [Full prompts and inputs](prompts.md) include the correction.

## Files and suggested alt text

| Delivery file | Size in pixels | Suggested description |
| --- | --- | --- |
| [Product](exports/product.webp) | 960 × 960 | An orange tabby pauses over his exam book while the cream kitten watches with a knowing smile. |
| [Ticket](exports/ticket.webp) | 686 × 373 | The tabby tries to peek at the examiner’s spiral notepad. |
| [Favicon](exports/favicon.png) | 512, 48, 32 and 16 square, plus [ICO](exports/favicon.ico) | Smiling orange felt kitten with three forehead stripes. |
| [QR template](exports/qr-blank.png) | 1254 × 1254 | Two kittens peek over a blank label on a stitched blue notebook with a pencil and heart clip. |
| [Email](exports/email.jpg) | 288 × 288 | The tabby sticks out his tongue in concentration as he writes his answer. |
| [Social](exports/social.png) | 1200 × 630 | Two felt kittens hold a blue envelope sealed with a red heart on a sunlit notebook. |

## Checks and handoff

- Reviewed the opening in desktop and phone-sized Chromium. Played all eight questions in a 412 × 839 touch emulation, including both outcomes, mute and resume, the certificate and a confirmed retest. No physical device or live service was used.
- Inspected each export, [small previews](exports/review/small-crops.png) and [light and dark tab samples](exports/review/tabs.png). The favicon has real transparency. Both faces and the envelope seal fit a centred square crop. Avoid extra zoom.
- Tested the [store ticket corners and example labels](exports/review/ticket-fit.png) in isolation at 210 and 315 px. The longest label covers part of the tabby’s paws, leaving the eyes and notepad clear. Labels in this check are illustrative only.
- Use the blank card with [qr-layout.json](exports/qr-layout.json). Centre the 448 px symbol at (627, 650), 23 px below the canvas midpoint to clear the paws. The reserved 624 px square is a single paper colour, #FDFDFD, with #233352 ink. The blank card contains no code.
- [Checks](exports/review/checks.json) confirm compact and historical synthetic links decoded at 1254 px and after 480 px JPEG reduction. Only the review folder contains test codes. The ZIP contains the delivery assets and layout only. Live codes remain the responsibility of the existing delivery service for eligible orders.
