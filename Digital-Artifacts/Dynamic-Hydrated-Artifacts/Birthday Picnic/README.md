Birthday Picnic · 6. Published on 20 December 2026 · [Store](https://foreverlink.online/gifts/birthday-picnic) · [Editor](https://foreverlink.online/personalise/birthday-picnic) · [Release record](../../../FL-Website/docs/history/releases/GIFTS-LAUNCH-20261220.json) · Next, owner checks on a physical phone, in a real inbox, by QR scan and in a WhatsApp draft.

# Birthday Picnic

[Editor](http://127.0.0.1:5175/personalise/birthday-picnic) · [Store demo](http://127.0.0.1:5175/gift-previews/birthday-picnic/) · [Recipient demo](https://localhost/templates/birthday-picnic/) · [Artwork v001](../../Warehouse/gift-visuals/birthday-picnic/v001/artwork.md)

The Store slug and version 2 key are `birthday-picnic`. The Store price is ₹69 for six months of hosting.

The sender invites their partner to unwrap a birthday picnic, share cake and open a letter. With an album, the recipient can pick a favourite photo for the stamp on their souvenir. They choose a pose for the camera and can turn the print over to discover a date invitation.

## Buyer fields

| Buyer label and key | Type and limits | Where it appears and what happens when blank |
| --- | --- | --- |
| Their name `recipient` and your name `sender` | Two required text fields, 24 characters each | Greeting, plate initials, letter, print and invitation. The demo uses Aditi and Arnav. |
| Age on their birthday `age` | Optional decimal string, 1–999 | A candle for each digit and the age on the saved print. The demo uses 20. Blank uses four striped candles and leaves the age off the print. |
| Photos `photos` | 0–8 private images | The demo uses four. With no photos the picnic goes straight to the cake and leaves the favourite stamp off the print. |
| Photo notes `captions` | One optional text per image, 110 characters each | Keep an empty string for a blank note so the others stay in order. First example “You make me laugh even on a bad day.” |
| Your letter `message` | Required text, 3,000 characters | The envelope opens after the cake. The sample starts “Happy birthday!” The recipient’s name supplies the greeting. |
| Voice note `music` → `voice` | One optional private recording | Listen in the letter. The demo and blank gifts omit the player. The API maps the shared audio upload to the voice slot, leaving the soundtrack intact. |
| Sign-off `sign` and P.S. `ps` | Optional text, 80 and 270 characters respectively | Hidden independently when blank. Samples “With love,” and “Let’s take one more photo. You pick the pose!” |
| Instant photo caption `caption` | Optional text, 52 characters | Sample “I love us like this.” Blank hides the screen caption and uses “Happy birthday, {recipient}!” on the saved print. |
| Invitation title `ticket_title` | Optional text, 35 characters | The title adds a ticket to the reverse. With both invitation fields empty the ticket is absent. Example “A sunset picnic”. |
| Invitation details `ticket_note` | Optional text, 110 characters | Requires a title when filled. Example “I’ll bring your favourite snacks. You pick the music. Let’s watch the sunset together.” |

The [audio helper](../../../FL-Website/app/lib/music-preparation.ts) accepts MP3 up to 20 MB and converts supported M4A, WAV, OGG, OPUS or AAC recordings up to 50 MB to MP3. The [picnic](picnic.js) keeps its own illustrations, poses, flower ticket and sound cues. The recipient can retake the photo and save the print and optional date ticket as separate 1500 × 1950 PNGs.

The optional four-digit PIN belongs to the access screen and stays out of saved drafts. The [sample](sample.js) supplies the labelled demo and editor examples. Sample controls fill blanks only when selected. Required fields have no private fallback. The [adapter](story-config.js) supplies the same [scene](scene.html) for a completed preview and an [authorised gift](recipient-entry.js).

Photos stay in buyer order with their text. The editor crops JPEG, PNG or WebP images to square JPEGs up to 1200 pixels, keeps the first files that fit and warns about extras. Each private photo gets a description by position. Demo images never become buyer uploads.

## Local Store orders and delivery

- Verified the [listing](../../../FL-Website/app/data/story-gifts.json), Store search, standard and built demos and [editor](../Story%20editor/story-fields.js). Checked Chromium layouts at 320, 390, 820, 821 and 1366 pixels. Guest drafts stayed separate across five products. Signed-in edits restored after reload.
- On the [isolated stack](../../../FL-Website/docs/engineering/local-gift-development.md), simulated order 100596 had no PIN and used eight photos, age candles, voice note and invitation. Order 100589 used a PIN with no photos, age, recording or invitation. Both reached Ready. An incorrect PIN exposed no scene and the correct retry worked.
- Compared private content and media order with each saved preview across the clean and versioned routes. Checked both cake paths, the favourite stamp, letter, voice playback and pause, pose selection, retake, photo and ticket downloads and replay. Rechecked the blank voice control and sign-off at 320 and 390 pixels.
- The labelled demo made no private requests. Malformed fragments and rejected tokens showed no gift. The [SQL tests](../../../FL-Website/supabase/tests/birthday_year_exams.sql) covered expiry, validation and media ownership with rolled-back data. [Browser regressions](../../../FL-Website/tests/personalisation-journey.spec.ts) passed on desktop and emulated mobile.
- Both Mailpit messages used this gift’s email cover and clean link. Decoded the attachment and buyer download for each order. All four QR cards matched their own link.
- The local Pages Worker passed the [preview verifier](../../../FL-Website/scripts/verify-gift-preview.mjs) for `/`, `/v2/`, headers, social metadata and the 1200 × 630 JPEG. Local package identity `27f7413d171ecef404639a6dfe7e6ccad874a63a45fe17dadd467042f6ee3b21`.

## Production release

The [migration](../../../FL-Website/supabase/migrations/20261220150000_birthday_year_exams.sql) initially creates a disabled template. Production uses the registered [version 2 recipient](https://birthday-picnic.foreverlink.online/). The public preview checks passed on both `/` and `/v2/`. See the [release record](../../../FL-Website/docs/history/releases/GIFTS-LAUNCH-20261220.json) for the product and cover IDs, deployment details and rollback procedure.
