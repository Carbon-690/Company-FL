All Our Sundays · 6. Published on 20 December 2026 · [Store](https://foreverlink.online/gifts/all-our-sundays) · [Editor](https://foreverlink.online/personalise/all-our-sundays) · [Release record](../../../FL-Website/docs/history/releases/GIFTS-LAUNCH-20261220.json) · Next, owner checks on a physical phone, in a real inbox, by QR scan and in a WhatsApp draft.

# All Our Sundays

[Store demo](http://127.0.0.1:5175/gift-previews/all-our-sundays/) · [Recipient demo](https://localhost/templates/all-our-sundays/) · [Artwork v002](../../Warehouse/gift-visuals/all-our-sundays/v002/artwork.md)

Store slug and version 2 template key `all-our-sundays`. The Store price is ₹69 for six months of hosting.

A sender turns shared photos into a clothbound album for a partner. The recipient can lift prints, choose a favourite to keep on a date invitation, open the daisy envelope and turn the last page to find a rose.

## Buyer fields

| Buyer label and key | Type and limit | Scene, example and blank behaviour |
| --- | --- | --- |
| Their name `recipient` and your name `sender` | Two required text fields, 24 characters each | Cover, dedication, invitation and rose. The fictional couple are Aditi and Arnav. |
| Your song `music` | Optional, one private audio file | Replaces the background waltz. Leaving it blank or removing the upload restores the original. Paper and binding sounds stay in place. |
| Photos `photos` | 1–12 private images | The first image appears on the cover and in the invitation until the recipient chooses a favourite. Moving a print to first place changes both. The second and last images appear beside the book when space and count permit. |
| Captions `captions` | One optional text per photo, 55 characters each | Printed beneath the photo and in the enlarged view. Blank captions use empty strings to keep photo order. Example “Our first selfie. My favourite one.” Private image descriptions use the photo number. |
| Place or date `dates` | Four ordered optional texts, 32 characters each | Each chapter displays its own date or place. Example “Our first Sunday”. Blank omits the label on paper and leaves the chapter name in the viewer. Empty chapters stay hidden. |
| Dedication `message` | Required text, 130 characters | Inside the front cover. The sample begins “We met for a quick coffee.” |
| Closing line `ending` | Required text, 50 characters | On the page with or facing the daisy envelope. Example “Can I have five more minutes with you?” |
| Sign-off `sign` | Optional text, 25 characters | Appears before the sender’s name on the rose page. Blank uses “Love,”. |
| Invitation title `invite_title` | Required text, 24 characters | Printed on the invitation. Example “A coffee date”. |
| When `invite_when`, where `invite_where` and note `invite_note` | Optional texts, 34, 38 and 42 characters respectively | The saved invitation omits blank lines and adjusts its spacing. Examples “This Sunday at 10 am”, “The café from our first date” and “I’ve kept the whole day free.” |

The optional four-digit PIN protects access and stays out of saved browser drafts. The [photo album](scene.html) and the [preview adapter](story-config.js) share the same chapter layout. The [public example](sample.js) preserves all 26 fictional prints. The Store accepts up to 12 buyer photos within the current [schema limit](../../../FL-Website/supabase/migrations/20261109062855_production_lifecycle.sql). It divides them as evenly as possible among **You and me**, **Reasons to smile**, **Days I’d live again** and **What I love about us**, giving the earlier chapters any extra prints. Five photos make groups of two, one, one and one. Captions travel with photos. Chapter labels stay with their chapters.

The cover title, chapter names, illustrations, sequence, paper recordings and play timing are fixed. [Original music](assets/waltz.mp3) in the editor is a recording of one cycle of the [synthesised waltz](sound.js). The album generates this music on the first gesture. Demo photos and writing never fill a paid album automatically.

## Local checks

- Rebuilt the original gift and offline editor in a disposable copy. Both matched the supplied portable files byte for byte. In 390 × 844 Chromium touch emulation, turned the page by swiping, checked all 26 sample photos, muted and restored sound, chose a favourite, saved the 1200 × 1500 PNG invitation, closed it, turned to the rose and replayed.
- With synthetic cross-origin images, checked the same journey for one photo at 320 × 568, 12 at 390 × 844 and five at 1366 × 768. Checked blank options, maximum names and writing, caption order, both ways to leave the invitation, custom audio and paper playback signals.

## Store and delivery checks

Checked on 20 December 2026 using the isolated local Store, simulated payment and Mailpit. The Store and editor were inspected in Chromium at 320, 390, 820, 821 and 1366 pixels wide. Phone checks used emulation.

- Verified Store search, cover, price, duration, requirements and keyboard controls. The development and built samples opened without private gift requests. Checked separate guest drafts, signed-in reload and full preview.
- Local test order 100619 had no PIN. Order 100623 required a PIN. The first used 12 reordered photos with captions, four chapter labels, a replacement track and all invitation details. The second used one photo, the original waltz and no optional writing. Checked the extra-file warning, favourite photo, invitation PNG, final rose and replay. Closing the Store demo from an enlarged print returned to the listing.
- Both orders completed preparation. Saved fields and media order matched the previews in the private renderer. Both clean and versioned links worked. An incorrect PIN kept the scene hidden and a correct retry opened it.
- A fragment-free link showed the labelled sample. A bare hash, empty or malformed gift value, unknown fragment and rejected token showed neither sample nor gift. Rollback-only database tests covered expiry and order isolation.
- Checked each Mailpit cover, link and attachment. The attached QR card and buyer download for each order both decoded to that order’s clean link.
- Served the packaged Pages Worker locally with Wrangler. The preview verifier passed for headers and metadata on `/` and `/v2/` and the 1200 × 630 WhatsApp JPEG. The local package identity was `622fcb2782c5359c48493b4d0e4d8b4e6ebeba6e7dad85b28eecacd1ef6b05a3`.

[Listing](../../../FL-Website/app/data/story-gifts.json) · [Buyer fields](../Story%20editor/keepsake-fields.js) · [Registration](../../../FL-Website/supabase/migrations/20261220160000_keepsake_gifts.sql) · [SQL tests](../../../FL-Website/supabase/tests/keepsake_gifts.sql) · [Browser tests](../../../FL-Website/tests/personalisation-journey.spec.ts)

## Production release

Production uses the registered [version 2 recipient](https://all-our-sundays.foreverlink.online/). The public preview checks passed on both `/` and `/v2/`. See the [release record](../../../FL-Website/docs/history/releases/GIFTS-LAUNCH-20261220.json) for the product and cover IDs, deployment details and rollback procedure.
