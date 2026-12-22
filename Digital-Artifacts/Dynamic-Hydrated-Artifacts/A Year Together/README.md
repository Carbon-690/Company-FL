A Year Together · 6. Published on 20 December 2026 · [Store](https://foreverlink.online/gifts/a-year-together) · [Editor](https://foreverlink.online/personalise/a-year-together) · [Release record](../../../FL-Website/docs/history/releases/GIFTS-LAUNCH-20261220.json) · Next, owner checks on a physical phone, in a real inbox, by QR scan and in a WhatsApp draft.

# A Year Together

A partner unwraps a year of shared memories, chooses a favourite camera print, plays a record, seals four promises with hearts and finds a personal letter. They can write their own reply and save a card.

The Store slug and version 2 gift key are `a-year-together`. Use the [local stack](../../../FL-Website/docs/engineering/local-gift-development.md) for the [editor](http://127.0.0.1:5175/personalise/a-year-together), [Store demo](http://127.0.0.1:5175/gift-previews/a-year-together/) and [recipient demo](https://localhost/templates/a-year-together/). The [listing](../../../FL-Website/app/data/story-gifts.json) uses ₹69 for six months of hosting. The [v001 artwork](../../Warehouse/gift-visuals/a-year-together/v001/artwork.md) supplies the product, ticket, favicon, QR blank, email illustration and social preview.

## Buyer fields

The [sample](sample.js) defines the complete fictional story and editor examples. The [adapter](story-config.js) converts a private payload or a completed preview into the same [scenes](scene.html). Required fields have no private fallback. Text counts are in characters. Counts and the year travel as decimal strings. Lists use display order.

| Buyer label and key | Scene | Required, limits and examples |
| --- | --- | --- |
| Their name `recipient` and your name `sender` | Parcel, greeting, details, letter, reply prompt and PNG | Both required, 24 each. Aditi and Arnav in the example. |
| Year `year` and days together `days` | Year digits, calendar, memories and card | Required. Year 1000–9998 and 0–365 days, up to 366 in leap years. Example 2026 and 104. The next year, percentage and remaining days are calculated. |
| First message `intro` and calendar note `day_note` | Opening note and calendar | Both required. Up to 180 and 145. The sample starts “I was looking through our photos” and uses `{rest}` to insert the remaining days. |
| Highlight numbers `stat_values`, labels `stat_labels`, stories `stat_notes` | Six tappable number tiles and their detail sheets | Six required triples with limits of 8, 30 and 210. Values are text to allow counts like “8,642”. The first example is 168 hours on the phone. Custom labels get general illustrations. |
| Your photos `photos` | Five camera prints, favourite note, optional surprise, card | Five required private images and one optional. The first print also flips over in its own chapter. Photo six hides in the letter. The demo uses six fictional portraits or moments. |
| Memory title `titles`, month `months`, note `captions` | First five photos, in order | Five required triples, 29 for each title, full English month name and up to 150 for each note. The first is “That laugh of yours”, March. |
| Last photo caption `postscript` | Sixth print in the letter | Optional, up to 29. The sample says “Five more minutes.” Blank leaves the print uncaptioned. Omit or clear this value for a five-photo gift. |
| Song `music` | Record player | Optional, one private MP3 prepared by the website. Removing it restores [the original record](assets/song.mp3). The background track and effects stay fixed. |
| Song title `track`, artist or dedication `artist`, times played `plays` | Record player, title and play count on card | Title required up to 36, dedication optional up to 55 and hidden when empty. Count required from 0 to 999999. Example “Our song”, “I think of you every time I hear this.” and 48. |
| Your promises `promises` | Four heart buttons for the following year | Four required promises, up to 88 each. The first sample starts “I’ll make time for us”. |
| Your letter `message` and sign-off `closing` | Sealed letter | Letter required up to 2400, optional closing up to 30. Blank closing becomes “With love,”. The example recalls asking for five more minutes and signs off “Always yours,”. Greeting and signature come from the names. |
| Gift PIN | Private access screen | Optional four digits. The access service handles this separately from the content. |

The recipient can change the colour, choose a different print and write a reply. Their reply starts blank in a private gift. The example reply refers to the fictional couple’s joke. Nothing is sent automatically. The 1080 × 1620 card pairs the first photo with the optional sixth or else the second. A replacement print from photos two through five pairs with the first. The original choreography, record crossfade and gesture sounds stay fixed.

## Local evidence

- Rebuilt the two portable HTML files in a disposable folder and compared them byte for byte with the creative originals. Played the original at 390 × 844 in Chromium touch emulation.
- Exercised the recipient loader and actual scenes with intercepted responses at 320 × 568 and 390 × 844. Used five and six distinct photo slots, default and custom tracks, zero and 366 days, long fields and optional blanks. Checked mute, playback, six stories, five prints, card selection, flipping, promises, letter, surprise photo, reply input, PNG dimensions and replay. Checked that malformed fragments and an invalid private payload could not mount a scene.

## Local Store orders and delivery

- Verified the [listing](../../../FL-Website/app/data/story-gifts.json), Store search, standard and built demos and [editor](../Story%20editor/story-fields.js). Checked Chromium layouts at 320, 390, 820, 821 and 1366 pixels. Guest drafts stayed separate across five products. Signed-in edits restored after reload.
- On the [isolated stack](../../../FL-Website/docs/engineering/local-gift-development.md), simulated order 100598 had no PIN and used six photos, a custom record and 366 days in 2024. Order 100592 used a PIN with five photos, the original record and zero days in 2025. Both reached Ready. An incorrect PIN exposed no scene and the correct retry worked.
- Compared private content and media order with each saved preview across the clean and versioned routes. Checked the highlights, print selection, record, promises, letter, optional surprise photo, reply, card download and replay. The editor rejected 366 days in 2025.
- The labelled demo made no private requests. Malformed fragments and rejected tokens showed no gift. The [SQL tests](../../../FL-Website/supabase/tests/birthday_year_exams.sql) covered expiry, validation and media ownership with rolled-back data. [Browser regressions](../../../FL-Website/tests/personalisation-journey.spec.ts) passed on desktop and emulated mobile.
- Both Mailpit messages used this gift’s email cover and clean link. Decoded the attachment and buyer download for each order. All four QR cards matched their own link.
- The local Pages Worker passed the [preview verifier](../../../FL-Website/scripts/verify-gift-preview.mjs) for `/`, `/v2/`, headers, social metadata and the 1200 × 630 JPEG. Local package identity `394db6f47b3a1b1d1f286a91e1a33a32b8ff2326e7942617352f2452d341f74b`.

## Production release

The [migration](../../../FL-Website/supabase/migrations/20261220150000_birthday_year_exams.sql) initially creates a disabled template. Production uses the registered [version 2 recipient](https://a-year-together.foreverlink.online/). The public preview checks passed on both `/` and `/v2/`. See the [release record](../../../FL-Website/docs/history/releases/GIFTS-LAUNCH-20261220.json) for the product and cover IDs, deployment details and rollback procedure.
