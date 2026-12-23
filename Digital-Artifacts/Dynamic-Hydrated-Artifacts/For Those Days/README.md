For Those Days · 6. Published on 20 December 2026 · [Store](https://foreverlink.online/gifts/for-those-days) · [Editor](https://foreverlink.online/personalise/for-those-days) · [Release record](../../../FL-Website/docs/history/releases/GIFTS-LAUNCH-20261220.json) · Next, owner checks on a physical phone, in a real inbox, by QR scan and in a WhatsApp draft.

# For Those Days

[Store demo](http://127.0.0.1:5175/gift-previews/for-those-days/) · [Artwork v002](../../Warehouse/gift-visuals/for-those-days/v002/artwork.md)

The Store slug and version 2 key are `for-those-days`. The Store price is ₹69 for six months of hosting.

A sender leaves five letters for the days their partner needs company. The reader unties the bundle by the sea, picks the occasion, breaks its seal and reads an illustrated letter. Folding the last available letter reveals a final note under two swallows perched together above the sea.

## Buyer fields

The [sample](sample.js) contains fictional examples. The [adapter](story-config.js) requires the buyer’s own values for every required field and uses the same scenes for preview and delivery.

| Buyer label and key | Type and limit | Placement, sample and blank behaviour |
| --- | --- | --- |
| Their name `recipient` and your name `sender` | Two required text fields, 24 characters each | Aditi and Arnav in the demo. Reused on the bundle, greeting, signatures, last note and reply postcard. The return postcard addresses the sender and is signed by the recipient. |
| Open when `occasions` | Five required text labels, 46 characters each | The sleeve, unbroken seal and open letter all use the same label. Examples include “you miss me” and “you can’t sleep”. |
| Your letters `letters` | Five required messages, 2,400 characters each | One per sheet. The first sample asks about the reader’s day. The closing note can return to that question. |
| Keep sealed until `dates` | Five optional calendar dates, YYYY-MM-DD | The demo leaves all blank so the letters are available immediately. A future date shows a locked seal until midnight on the reader’s local calendar. |
| Closing note `message` | Required text, 1,600 characters | Appears after the available letters. The sample asks about the two birds and the reader’s day. |

The opening note and “With love,” are fixed for new gifts. Earlier drafts keep their own wording, with any previous postscripts shown as plain text below the letter. The three editable lists share the same fixed order of prints, starting with the window and continuing with the sea, pond, Mount Fuji and lotus. Keep blank optional slots as empty strings to maintain the pairing. The drawings, generated surf and strings, paper cues and seal animations stay fixed. There are no personal uploads. The optional four-digit PIN is an access setting outside the story.

Dates are a reading cue. The authorised browser receives all five letters together. Choose dates that fall within the hosting period. The browser can remember first opening dates and sound preferences. Demo, editor preview and recipient postmarks stay separate. Replay restores the seals for the current visit. The reader’s reply stays on their device and can be saved as a 1080 × 1350 PNG.

## Local scene checks

Rebuilding the creative source in a disposable copy reproduced both portable HTML files byte for byte. Checked the original and rollout in Chromium phone emulation, the labelled demo at 390 × 844 and 1366 × 768, and synthetic previews at 320 × 568 and 390 × 844. Exercised all five seals, cancellation, mute and unmute, P.S. flips, blank options, long names and messages, a future seal, the last note, postcard image selection, PNG download and replay. Checked invalid dates, incomplete lists and invalid URL fragments. No physical phone or speaker test.

The [source artwork notes](../../../Artifacts%20creation/For%20Those%20Days/ARTWORK.md) identify five supplied prints whose commercial rights have yet to be verified. Commercial use still needs confirmation.

## Store and delivery checks

Checked on 20 December 2026 using the isolated local Store, simulated payment and Mailpit. The Store and editor were inspected in Chromium at 320, 390, 820, 821 and 1366 pixels wide. Phone checks used emulation.

- Verified Store search, cover, price, duration, requirements and keyboard controls. The development and built samples opened without private gift requests. Checked separate guest drafts, signed-in reload and full preview.
- Local test order 100615 had no PIN. Order 100622 required a PIN. Both orders used five distinct occasions and letters. The first included all five opening dates, postscripts and a sign-off. The second omitted them. Checked the seals, closing note, saved reply postcard and replay. Closing the Store demo from an open letter returned to the listing. The editor rejected a date beyond the six-month window. Dates use the reader’s device clock and do not restrict access to the underlying text.
- Both orders completed preparation. Saved fields and media order matched the previews in the private renderer. Both clean and versioned links worked. An incorrect PIN kept the scene hidden and a correct retry opened it.
- A fragment-free link showed the labelled sample. A bare hash, empty or malformed gift value, unknown fragment and rejected token showed neither sample nor gift. Rollback-only database tests covered expiry and order isolation.
- Checked each Mailpit cover, link and attachment. The attached QR card and buyer download for each order both decoded to that order’s clean link.
- Served the packaged Pages Worker locally with Wrangler. The preview verifier passed for headers and metadata on `/` and `/v2/` and the 1200 × 630 WhatsApp JPEG. The local package identity was `81c22bd7f517815ddef930dd4b9aa5cfc0308e919307a1020bdb2b21bb2b9b8a`.

[Listing](../../../FL-Website/app/data/story-gifts.json) · [Buyer fields](../Story%20editor/keepsake-fields.js) · [Registration](../../../FL-Website/supabase/migrations/20261220160000_keepsake_gifts.sql) · [SQL tests](../../../FL-Website/supabase/tests/keepsake_gifts.sql) · [Browser tests](../../../FL-Website/tests/personalisation-journey.spec.ts)

## Production release

Production uses the registered [version 2 recipient](https://for-those-days.foreverlink.online/). The public preview checks passed on both `/` and `/v2/`. See the [release record](../../../FL-Website/docs/history/releases/GIFTS-LAUNCH-20261220.json) for the product and cover IDs, deployment details and rollback procedure.

## Store editor · 23 December 2026 · Local review

The [numbered buttons](../Story%20editor/for-those-days/bundle.js) select a letter. The occasion, body and date focus the envelope, sheet and seal. **Use example** fills only the current letter’s blank occasion and body. The checkbox fills those blanks across all five letters. Prints stay face up. The [closing artwork](assets/beside-you.webp) is an original AI-generated illustration inspired by the supplied blue bird print.

**Play here** opens the selected scene, including an early look at a dated sheet. **Play gift** starts at the tied bundle with the dates in effect. The [Store packager](../../../FL-Website/scripts/store-demos.mjs) adds these shortcuts only to the editor copy. Its postmarks stay in memory.

In the [local editor](http://127.0.0.1:5175/personalise/for-those-days), schedule letter 3 for next week, inspect it, return, change letter 5, then reload and check both. Open the last note to see the swallows.
