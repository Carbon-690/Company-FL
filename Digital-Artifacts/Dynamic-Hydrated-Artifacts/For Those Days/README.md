For Those Days · 4. Local Store verified on 20 December 2026 · [Store](http://127.0.0.1:5175/gifts/for-those-days) · [Editor](http://127.0.0.1:5175/personalise/for-those-days) · Next, approval for unpublished hosting at checkpoint 5

# For Those Days

[Store demo](http://127.0.0.1:5175/gift-previews/for-those-days/) · [Artwork v002](../../Warehouse/gift-visuals/for-those-days/v002/artwork.md)

The Store slug and version 2 key are `for-those-days`. The local price of ₹69 for six months is provisional.

A sender leaves five letters for the days their partner needs company. The reader unties the bundle by the sea, picks the occasion, breaks its seal and can turn over the print for a private P.S. Folding the last available letter reveals a final note over two cups of tea.

## Buyer fields

The [sample](sample.js) contains fictional examples. The [adapter](story-config.js) requires the buyer’s own values for every required field and uses the same scenes for preview and delivery.

| Buyer label and key | Type and limit | Placement, sample and blank behaviour |
| --- | --- | --- |
| Their name `recipient` and your name `sender` | Two required text fields, 24 characters each | Aditi and Arnav in the demo. Reused on the bundle, greeting, signatures, last note and reply postcard. The return postcard addresses the sender and is signed by the recipient. |
| Opening note `intro` | Required text, 200 characters | Appears above the envelopes. The sample starts “I wrote these for the times I can’t be there with you.” |
| Open when `occasions` | Five required text labels, 46 characters each | The sleeve, unbroken seal and open letter all use the same label. Examples include “you miss me” and “you can’t sleep”. |
| Your letters `letters` | Five required messages, 2,400 characters each | One per sheet. The first sample asks about the reader’s day. The closing note can return to that question. |
| P.S. `postscripts` | Five optional text slots, 130 characters each | Blank disables the turn-over control for that print. The pond example reads “You get to pick which fish you are. Good night.” |
| Opens on `dates` | Five optional calendar dates, YYYY-MM-DD | The demo leaves all blank so the letters are available immediately. A future date shows a locked seal until midnight on the reader’s local calendar. |
| Sign-off `sign` | Optional text, 40 characters | Appears above the sender’s name on all five sheets and the closing note. Both the sample and blank fallback use “With love,”. |
| Closing note `message` | Required text, 1,600 characters | Appears after the available letters. The sample starts “So, how was your day?” |

The four lists share the same fixed order of prints, starting with the window and continuing with the sea, pond, Mount Fuji and lotus. Keep blank optional slots as empty strings to maintain the pairing. The drawings, generated surf and strings, paper cues and seal animations stay fixed. There are no personal uploads. The optional four-digit PIN is an access setting outside the story.

Dates are a reading cue. The authorised browser receives all five letters together. Choose dates that fall within the hosting period. The browser can remember first opening dates and sound preferences. Demo, editor preview and recipient postmarks stay separate. Replay restores the seals for the current visit. The reader’s reply stays on their device and can be saved as a 1080 × 1350 PNG.

## Local scene checks

Rebuilding the creative source in a disposable copy reproduced both portable HTML files byte for byte. Checked the original and rollout in Chromium phone emulation, the labelled demo at 390 × 844 and 1366 × 768, and synthetic previews at 320 × 568 and 390 × 844. Exercised all five seals, cancellation, mute and unmute, P.S. flips, blank options, long names and messages, a future seal, the last note, postcard image selection, PNG download and replay. Checked invalid dates, incomplete lists and invalid URL fragments. No physical phone or speaker test.

The [source artwork notes](../../../Artifacts%20creation/For%20Those%20Days/ARTWORK.md) identify five supplied prints whose commercial rights have yet to be verified. Confirm those rights before release.

## Store and delivery checks

Checked on 20 December 2026 using the isolated local Store, simulated payment and Mailpit. The Store and editor were inspected in Chromium at 320, 390, 820, 821 and 1366 pixels wide. Phone checks used emulation.

- Verified Store search, cover, price, duration, requirements and keyboard controls. The development and built samples opened without private gift requests. Checked separate guest drafts, signed-in reload and full preview.
- Local test order 100615 had no PIN. Order 100622 required a PIN. Both orders used five distinct occasions and letters. The first included all five opening dates, postscripts and a sign-off. The second omitted them. Checked the seals, closing note, saved reply postcard and replay. Closing the Store demo from an open letter returned to the listing. The editor rejected a date beyond the six-month window. Dates use the reader’s device clock and do not restrict access to the underlying text.
- Both orders completed preparation. Saved fields and media order matched the previews in the private renderer. Both clean and versioned links worked. An incorrect PIN kept the scene hidden and a correct retry opened it.
- A fragment-free link showed the labelled sample. A bare hash, empty or malformed gift value, unknown fragment and rejected token showed neither sample nor gift. Rollback-only database tests covered expiry and order isolation.
- Checked each Mailpit cover, link and attachment. The attached QR card and buyer download for each order both decoded to that order’s clean link.
- Served the packaged Pages Worker locally with Wrangler. The preview verifier passed for headers and metadata on `/` and `/v2/` and the 1200 × 630 WhatsApp JPEG. The local package identity was `81c22bd7f517815ddef930dd4b9aa5cfc0308e919307a1020bdb2b21bb2b9b8a`.

[Listing](../../../FL-Website/app/data/story-gifts.json) · [Buyer fields](../Story%20editor/keepsake-fields.js) · [Registration](../../../FL-Website/supabase/migrations/20261220160000_keepsake_gifts.sql) · [SQL tests](../../../FL-Website/supabase/tests/keepsake_gifts.sql) · [Browser tests](../../../FL-Website/tests/personalisation-journey.spec.ts)

## Release boundary

Only the isolated fixtures are enabled. Confirm the provisional price, duration, artwork and host before separately authorising unpublished hosting. Public preview verification, a physical phone, a real inbox, a camera QR scan and an unsent WhatsApp draft remain outstanding. Store publication requires separate approval under the [roadmap](../../Gift-rollout-roadmap.md).
