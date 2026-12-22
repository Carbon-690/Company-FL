Birthday Airmail · 6. Published on 20 December 2026 · [Store](https://foreverlink.online/gifts/birthday-airmail) · [Editor](https://foreverlink.online/personalise/birthday-airmail) · [Release record](../../../FL-Website/docs/history/releases/GIFTS-LAUNCH-20261220.json) · Next, owner checks on a physical phone, in a real inbox, by QR scan and in a WhatsApp draft.

# Birthday Airmail

[Editor](http://127.0.0.1:5175/personalise/birthday-airmail) · [Store demo](http://127.0.0.1:5175/gift-previews/birthday-airmail/) · [Recipient demo](https://localhost/templates/birthday-airmail/) · [Artwork v001](../../Warehouse/gift-visuals/birthday-airmail/v001/artwork.md)

The Store slug and version 2 key are `birthday-airmail`. The Store price is ₹69 for six months of hosting.

A kitten delivers a letter by plane. The birthday person rubs the foil off a ticket to find their age, celebrates with cake and pops a balloon for each reason the sender loves them. After the album and letter, they pick one of three plans and can save the ticket.

## Buyer fields

| Buyer label and key | Type and limits | Where it appears and what happens when blank |
| --- | --- | --- |
| Their name `recipient` and your name `sender` | Two required text fields, 25 characters each | Parcel, birthday greeting, signed letter and ticket. The demo uses Aditi and Arnav. |
| Age on their birthday `age` | Required decimal string, 1–999 | Scratch reveal, candles and ticket flight number. Example 23. |
| Balloon `notes` | Ordered list of 1–5 reasons, up to 108 characters each | The first is required. Blank extras disappear. Pop balloons and revisit reasons with the numbered stamps. The demo has five, starting with “You remember little things I only told you once.” |
| Photos `photos` | 1–8 private images | The album needs at least one photo. The demo uses four. |
| Caption `captions` | One required text per photo, 62 characters each | Appears on its print. The first sample is “That smile is why I picked this photo.” |
| Your letter `message` | Required text, 3,000 characters | Blank lines separate paragraphs. The example starts “I kept smiling as I picked these photos.” |
| Sign-off `sign` | Optional text, 100 characters | Above the sender’s name. The sample and the blank default are “Happy birthday!” |
| Plan title `plan_titles` and what you’ll do `plan_details` | Three required ordered pairs, 32 and 71 characters per pair respectively | The recipient chooses a plan. Its title and detail appear again on the ticket. The first sample is “Cake for two” with “Your favourite cake and two forks.” |
| Last wish `goodbye` | Optional text, 68 characters | Ending and downloaded ticket. Sample “Let’s take a photo for next year’s letter.” Blank uses “Happy birthday, {recipient}!” |

The kitten, plane, stamps, scratch gesture, cake, birthday song and timed sound cues stay fixed. The sender offers all three plans so the recipient always has a choice. A tap alone leaves the foil in place. The [gift](gift.js) saves the chosen plan as a 1200 × 1560 PNG. Only the standalone gift adds browser history for its scenes, so Close exits the Store preview in one tap.

The optional four-digit PIN belongs to the access screen and stays out of saved drafts. The [sample](sample.js) supplies the labelled demo and editor examples. Sample controls fill blanks only when selected. Required fields have no private fallback. The [adapter](story-config.js) supplies the same [scene](scene.html) for a completed preview and an [authorised gift](recipient-entry.js).

Photos stay in buyer order with their text. The editor crops JPEG, PNG or WebP images to square JPEGs up to 1200 pixels, keeps the first files that fit and warns about extras. Each private photo gets a description by position. Demo images never become buyer uploads.

## Local Store orders and delivery

- Verified the [listing](../../../FL-Website/app/data/story-gifts.json), Store search, standard and built demos and [editor](../Story%20editor/story-fields.js). Checked Chromium layouts at 320, 390, 820, 821 and 1366 pixels. Guest drafts stayed separate across five products. Signed-in edits restored after reload.
- On the [isolated stack](../../../FL-Website/docs/engineering/local-gift-development.md), simulated order 100593 had no PIN and used eight captioned photos, five balloons and three plans. Order 100597 used a PIN with one captioned photo, one balloon and three plans. Both reached Ready. An incorrect PIN exposed no scene and the correct retry worked.
- Compared private content and media order with each saved preview across the clean and versioned routes. Checked progressive scratching, each reason and caption, letter paragraphs, the selected plan, birthday song, saved ticket and replay. Store Close passed on phone and desktop after the history fix.
- The labelled demo made no private requests. Malformed fragments and rejected tokens showed no gift. The [SQL tests](../../../FL-Website/supabase/tests/birthday_year_exams.sql) covered expiry, validation and media ownership with rolled-back data. [Browser regressions](../../../FL-Website/tests/personalisation-journey.spec.ts) passed on desktop and emulated mobile.
- Both Mailpit messages used this gift’s email cover and clean link. Decoded the attachment and buyer download for each order. All four QR cards matched their own link.
- The local Pages Worker passed the [preview verifier](../../../FL-Website/scripts/verify-gift-preview.mjs) for `/`, `/v2/`, headers, social metadata and the 1200 × 630 JPEG. Local package identity `dd328c8c46683b1990b54a1f319fde2fa9358144bc1d6660e47f8df079ee3f95`.

## Production release

The [migration](../../../FL-Website/supabase/migrations/20261220150000_birthday_year_exams.sql) initially creates a disabled template. Production uses the registered [version 2 recipient](https://birthday-airmail.foreverlink.online/). The public preview checks passed on both `/` and `/v2/`. See the [release record](../../../FL-Website/docs/history/releases/GIFTS-LAUNCH-20261220.json) for the product and cover IDs, deployment details and rollback procedure.
