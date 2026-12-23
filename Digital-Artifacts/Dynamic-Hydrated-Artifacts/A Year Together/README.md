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
| First message `intro` and calendar note `day_note` | Opening note and calendar | The editor supplies both lines automatically. The calendar replaces `{rest}` with the remaining days. |
| Highlight numbers `stat_values`, labels `stat_labels`, stories `stat_notes` | Six tappable number tiles and their detail sheets | Buyers enter only the six counts, up to 8 characters each, including counts like “8,642”. The editor supplies the labels and stories. |
| Your photos `photos` | Five camera prints, favourite note, optional surprise, card | Five required private images and one optional. The first print also flips over in its own chapter. Photo six hides in the letter. The demo uses six fictional portraits or moments. |
| Month `months`, note `captions` | First five photos, in order | Five pairs, each with a full English month and a note of up to 150 characters. The camera print and opened note show the month and year. The first photo flips to reveal its note. |
| Last photo caption `postscript` | Sixth print in the letter | Optional, up to 29. The sample says “Five more minutes.” Blank leaves the print uncaptioned. Omit or clear this value for a five-photo gift. |
| Song `music` | Record player | Optional, one private MP3 prepared by the website. Removing it restores [the original record](assets/song.mp3). The background track and effects stay fixed. |
| Song title `track`, artist or dedication `artist`, times played `plays` | Record player, title and play count on card | Title required up to 36, dedication optional up to 55 and hidden when empty. Count required from 0 to 999999. Example “Our song”, “I think of you every time I hear this.” and 48. |
| Your promises `promises` | Four heart buttons for the following year | Four required promises, up to 88 each. The first sample starts “I’ll make time for us”. |
| Your letter `message` and sign-off `closing` | Sealed letter | Letter required up to 2400. New gifts sign off “Always yours,” with the sender’s name. The greeting uses the recipient’s name. |
| Gift PIN | Private access screen | Optional four digits. The access service handles this separately from the content. |

The recipient can change the colour, choose a different print and write a reply. Their reply starts blank in a private gift. The example reply refers to the fictional couple’s joke. Nothing is sent automatically. The 1080 × 1620 card pairs the first photo with the optional sixth or else the second. A replacement print from photos two through five pairs with the first. Playing the record fades out the opening music. The chosen song loops across chapters, including the letter and saved card. Pausing it leaves only gesture sounds. Play again resets the record and restores the opening music.

## Store editor · Local review, 23 December 2026

The [form](../Story%20editor/story-fields.js) supplies the opening, calendar note, six labels, six stories and sign-off from the original gift text. Existing drafts keep previously written text in those slots. These fields still travel in the same payload for preview and delivery. The year step opens on the number tiles.

The form and recipient gift use only a month and note for each memory. The [checkout adapter](../../../FL-Website/app/components/personalisation/model.ts) sends photo numbers in the five legacy `titles` slots required by the version 2 API and database. The renderer ignores those slots, including titles in older orders.

The Song step sits between Photos and Letter. It groups playback, file choice, the record title, play count and optional dedication. Its examples fill only blank song fields. The [preview](../Story%20editor/anniversary/anniversary.js) opens on the record player and also offers the saved card.

The Your year step shows six named counts followed by four promises. Focusing a field previews its tile or promise. One checkbox fills only empty fields with examples. The [scene adapter](../Story%20editor/anniversary/year.js) follows the calendar, record, tiles and notes, flip card, promises, letter and saved card. Photo 6 and its optional caption are edited together under Photos. The chosen-print card is a simulation of the recipient’s choice.

Local simulation 101025 matched the preview after moving and replacing a photo, including six decoded images, the secret caption and a 1080 × 1620 card download.

**Play here** inspects the selected moment. **Play gift** starts at the beginning. The [editor packager](../../../FL-Website/scripts/store-demos.mjs) keeps both shortcuts out of public samples and private links. [Browser tests](../../../FL-Website/tests/personalisation-journey.spec.ts) cover returning to a middle item, missing-field recovery, draft reload and delivery handoff. Phone checks used Chromium emulation. The production release below predates these local editor changes.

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
