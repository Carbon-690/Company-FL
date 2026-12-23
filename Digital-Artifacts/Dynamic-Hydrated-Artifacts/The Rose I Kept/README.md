The Rose I Kept · 6. Published on 20 December 2026 · [Store](https://foreverlink.online/gifts/the-rose-i-kept) · [Editor](https://foreverlink.online/personalise/the-rose-i-kept) · [Release record](../../../FL-Website/docs/history/releases/GIFTS-LAUNCH-20261220.json) · Next, owner checks on a physical phone, in a real inbox, by QR scan and in a WhatsApp draft.

# The Rose I Kept

[Store demo](http://127.0.0.1:5175/gift-previews/the-rose-i-kept/) · [Artwork v002](../../Warehouse/gift-visuals/the-rose-i-kept/v002/artwork.md)

The Store slug and version 2 key are `the-rose-i-kept`. The Store price is ₹69 for six months of hosting.

For an anniversary, the sender revisits the story behind a pressed rose. Their partner turns over shared memories, picks petals for five reasons they are loved and unfolds a letter. Pressing the rose into a bookmark reveals a keepsake for their next chapter.

## Buyer fields

The [sample](sample.js) keeps the fictional anniversary separate from the [adapter](story-config.js) shared by preview and delivery. Required writing and photos have no private fallback.

| Buyer label and key | Type and limit | Placement, sample and blank behaviour |
| --- | --- | --- |
| Their name `recipient` and your name `sender` | Two required text fields, 24 characters each | Deeksha and Akshay in the demo. Reused on the cover, greeting, folded and open letter, signature and bookmark. |
| Anniversary date `date` | Optional text, 35 characters | Sample “14 July”. Blank hides the date on the invitation, open letter and both versions of the bookmark. |
| First line `opening` | Required text, 52 characters | The pulled-out card and the first heading. Sample “I kept our rose.” |
| How it began `beginning` | Required text, 560 characters | The first note beside the rose. The demo remembers a rainy day and a flower pressed in a book. |
| Photos `photos` | 1–4 required private images | The first image peeks out of the opening note. All prints can be enlarged. The demo uses four illustrations. |
| Memory notes `captions` | One required note per photo, 250 characters | The first sample remembers sharing an umbrella. The note appears below the print and moves with the photo when reordered. |
| Five petals `reasons` | Five required notes, 195 characters each | One per petal in fixed order. The reader can pick and revisit them in any order. The first demo note reads “You can tell from my voice when I’ve had a bad day.” |
| Your letter `message` | Required text, 3,000 characters | Inside the folded letter. The sample opens with sharing good news. The greeting and signature use the names above. |
| Date invitation title `closing` | Required text, 75 characters | Final heading, for example “A chai date with me?” |
| Invitation `invitation` | Required text, 320 characters | The plan below the heading. The sample suggests staying together until the tea gets cold. |
| Bookmark inscription `inscription` | Required text, 52 characters | “Five more minutes with you.” in the demo. Appears on the bookmark and in its 900 × 1980 PNG. |

The anniversary heading, rose artwork, five-petal interaction, wax seal, greeting and sign-off stay fixed. The generated piano softens as the letter opens. The paper and petal sounds stay synchronised with their gestures. There is no separate song upload. The optional four-digit PIN belongs to the access screen.

## Store editor · Local review, 23 December 2026

The form asks for one caption per photo. The print has a narrow paper border, and tapping it opens the image on its own. The [checkout adapter](../../../FL-Website/app/components/personalisation/model.ts) supplies numbered photo labels for the version 2 API and database. The gift ignores legacy `titles` entries, including custom titles from earlier orders.

The [buyer form](../Story%20editor/anniversary/anniversary.js) keeps the five reasons in gift order. A numbered petal selector lets a buyer revisit one reason with its own example. Writing directly on the flower would crowd longer notes and make keyboard access harder. The [scene adapter](../Story%20editor/anniversary/rose.js) distinguishes the envelope insert, pressed rose, first glimpse of photo 1, prints, petals, folded and open letter, invitation and bookmark. The date remains optional.

Local simulation 101026 matched the preview after moving and replacing a photo, including all four decoded images, the five reasons, letter and invitation. The saved bookmark was 900 × 1980.

**Play here** inspects the selected moment. **Play gift** starts at the beginning. The [editor packager](../../../FL-Website/scripts/store-demos.mjs) keeps both shortcuts out of public samples and private links. [Browser tests](../../../FL-Website/tests/personalisation-journey.spec.ts) cover returning to a middle item, missing-field recovery, draft reload and delivery handoff. Phone checks used Chromium emulation. The production release below predates these local editor changes.

## Local scene checks

Separated the original embedded demo photos, botanical artwork, licensed fonts and two paper sounds into local assets. Kept the creative source unchanged. Checked the original and rollout in Chromium phone emulation, the labelled demo at 390 × 844 and 1366 × 768, and synthetic previews at 320 × 568 and 390 × 844. Tested one and four memories, enlargement, maximum-length text, blank date, literal markup, all five petals, revisiting a note, mute and unmute, the unfolded letter, pressing the rose, PNG download and replay. Checked missing or extra images, mismatched notes, overlong text and invalid URL fragments. No physical phone or speaker test.

## Store and delivery checks

Checked on 20 December 2026 using the isolated local Store, simulated payment and Mailpit. The Store and editor were inspected in Chromium at 320, 390, 820, 821 and 1366 pixels wide. Phone checks used emulation.

- Verified Store search, cover, price, duration, requirements and keyboard controls. The development and built samples opened without private gift requests. Checked separate guest drafts, signed-in reload and full preview.
- Local test order 100618 had no PIN. Order 100624 required a PIN. The first used four reordered memories with their own titles and captions, plus a date. The second used a single memory with no date. Checked the extra-file warning, enlarged photos, five reasons, unfolded letter, invitation, personalised bookmark PNG and replay.
- Both orders completed preparation. Saved fields and media order matched the previews in the private renderer. Both clean and versioned links worked. An incorrect PIN kept the scene hidden and a correct retry opened it.
- A fragment-free link showed the labelled sample. A bare hash, empty or malformed gift value, unknown fragment and rejected token showed neither sample nor gift. Rollback-only database tests covered expiry and order isolation.
- Checked each Mailpit cover, link and attachment. The attached QR card and buyer download for each order both decoded to that order’s clean link.
- Served the packaged Pages Worker locally with Wrangler. The preview verifier passed for headers and metadata on `/` and `/v2/` and the 1200 × 630 WhatsApp JPEG. The local package identity was `5f727253ae77e2d1d54b5e6ecc2120c3a1dbad424ff6b9c73491e19e8f98862e`.

[Listing](../../../FL-Website/app/data/story-gifts.json) · [Buyer fields](../Story%20editor/keepsake-fields.js) · [Registration](../../../FL-Website/supabase/migrations/20261220160000_keepsake_gifts.sql) · [SQL tests](../../../FL-Website/supabase/tests/keepsake_gifts.sql) · [Browser tests](../../../FL-Website/tests/personalisation-journey.spec.ts)

## Production release

Production uses the registered [version 2 recipient](https://the-rose-i-kept.foreverlink.online/). The public preview checks passed on both `/` and `/v2/`. See the [release record](../../../FL-Website/docs/history/releases/GIFTS-LAUNCH-20261220.json) for the product and cover IDs, deployment details and rollback procedure.
