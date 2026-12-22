Missing You O’Clock · 6. Published on 20 December 2026 · [Store](https://foreverlink.online/gifts/missing-you-oclock) · [Editor](https://foreverlink.online/personalise/missing-you-oclock) · [Release record](../../../FL-Website/docs/history/releases/GIFTS-LAUNCH-20261220.json) · Next, owner checks on a physical phone, in a real inbox, by QR scan and in a WhatsApp draft.

# Missing You O’Clock

The gift key and slug are `missing-you-oclock`. The [listing](../../../FL-Website/app/data/story-gifts.json) uses ₹69 and six months of hosting. The [v001 artwork](../../Warehouse/gift-visuals/missing-you-oclock/v001/artwork.md) supplies the Store, delivery and social images. The original creative folder is unchanged.

Start the [isolated local stack](../../../FL-Website/docs/engineering/local-gift-development.md) to open the [editor](http://127.0.0.1:5175/personalise/missing-you-oclock), [Store demo](http://127.0.0.1:5175/gift-previews/missing-you-oclock/) and [recipient demo](https://localhost/templates/missing-you-oclock/).

## Personalisation

The [shared editor](../Story%20editor/editor.js) uses the [sample values](sample.js) for placeholders and previews. Sample controls fill blank fields only. The optional four-digit PIN is separate from the gift and excluded from saved browser drafts. The [recipient entry](recipient-entry.js) maps version 2 data to the same [scenes](scene.html) used in the preview.

| Field | Scene | Defaults and limits |
| --- | --- | --- |
| Names (`recipient`, `sender`) | Dedication, midnight letter and signature | Both required, up to 32 characters each. The samples are Aditi and Arnav. |
| Music under Names (`music`) | Soundtrack and record player | Original `assets/sofa.mp3` or one private song. |

The day, bear illustrations, interactions, sound effects and midnight letter stay fixed. The letter body uses `sampleNote` in [script.js](script.js). There are no photo or message fields.

The [music uploader](../../../FL-Website/app/lib/music-preparation.ts) accepts MP3 up to 20 MB and converts supported M4A, WAV, OGG, OPUS or AAC files up to 50 MB to MP3. Buyers can return to the original music.

## Local verification

- Checked Store search, product details, demo, editor, draft restore, preview and simulated checkout on the isolated stack. Inspected desktop and phone layouts including 320 and 390 px widths and the 820/821 px breakpoint.
- Order 100561 used a private song without a PIN. Order 100562 used the original song with a PIN. Checked playback, seeking, mute and resume. Both orders reached READY. Opened the private root and versioned links, checked their different content and replayed the journeys in mobile Chromium emulation.
- Verified sample-only demos, malformed and rejected links, and wrong PIN denial. The [SQL tests](../../../FL-Website/supabase/tests/story_gifts.sql) also cover expired access and field validation.
- Checked both local Mailpit covers and attachments. Decoded the two emailed QR cards and both buyer downloads to the corresponding clean private links.
- Local Pages verification passed for `/`, `/v2/` and the dedicated 1,200 × 630 WhatsApp image. Verified package identity `222ced5b05d004185d1855c002a0831ec227116fd39471bb6f46b39b885fc15a`.
- Checked website build, frontend and backend types, backend, local transport and packaging tests, and [personalisation journeys](../../../FL-Website/tests/personalisation-journey.spec.ts).

## Production release

The [migration](../../../FL-Website/supabase/migrations/20261220140000_story_gifts.sql) initially creates a disabled template. Production uses the registered [version 2 recipient](https://missing-you-oclock.foreverlink.online/). The public preview checks passed on both `/` and `/v2/`. See the [release record](../../../FL-Website/docs/history/releases/GIFTS-LAUNCH-20261220.json) for the product and cover IDs, deployment details and rollback procedure.
