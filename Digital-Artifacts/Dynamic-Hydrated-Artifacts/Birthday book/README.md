Birthday Book · 4. Local Store verified on 20 December 2026 · [Store](http://127.0.0.1:5175/gifts/birthday-book) · Next, owner approval for unpublished hosting at checkpoint 5

# Birthday Book

The gift key and slug are `birthday-book`. The [listing](../../../FL-Website/app/data/story-gifts.json) uses ₹69 and six months of hosting. The [v001 artwork](../../Warehouse/gift-visuals/birthday-book/v001/artwork.md) supplies the Store, delivery and social images. The original creative folder is unchanged.

Start the [isolated local stack](../../../FL-Website/docs/engineering/local-gift-development.md) to open the [editor](http://127.0.0.1:5175/personalise/birthday-book), [Store demo](http://127.0.0.1:5175/gift-previews/birthday-book/) and [recipient demo](https://localhost/templates/birthday-book/).

## Personalisation

The [shared editor](../Story%20editor/editor.js) uses the [sample values](sample.js) for placeholders and previews. Sample controls fill blank fields only. The optional four-digit PIN is separate from the gift and excluded from saved browser drafts. The [recipient entry](recipient-entry.js) maps version 2 data to the same [scenes](scene.html) used in the preview.

| Field | Scene | Defaults and limits |
| --- | --- | --- |
| Names (`recipient`, `sender`) | Cover, dedication, notes, letter and ending | Both required, up to 32 characters each. The samples are Aarav and Riya. |
| Music under Names (`music`) | Background track | Original `assets/birthday-tune-compact.mp3` or one private song. |
| Opening note (`opening_note`) | First note after the present | Required, up to 240 characters. The sample starts “I was going to send you my favourite photo of us for your birthday.” |
| Envelopes (`notes`) | Six little envelopes in reading order | Six required notes, each up to 120 characters. The samples are the six entries under `reasons`. |
| Cover (`photos[0]` and `photos[1]`) | Two cover prints, also shown in the wide ending | Two required private photos. The first also goes inside the present with the fixed caption “That smile. My favourite.” |
| Album (`photos[2]` through `photos[7]`, `captions`) | Six album prints | Six more private photos. Each needs a caption up to 40 characters. Reordering the album keeps both cover slots intact. |
| Final letter (`message`) | After catching the hearts | Required, up to 3,000 characters. The sample starts “You know how we say goodnight and then start a whole new conversation?” |

The demo reuses the first album picture as its second cover print. Private gifts use eight separate slots. The two names supply greetings and signatures. The teddy, cake, balloons, keepsake illustration and caption, effects and closing line stay fixed.

The editor centre-crops JPEG, PNG and WebP photos to squares up to 1,200 px. Captions follow their photos. Extra selections are skipped with a warning. Sample pictures stay in the demo or incomplete preview.

The [music uploader](../../../FL-Website/app/lib/music-preparation.ts) accepts MP3 up to 20 MB and converts supported M4A, WAV, OGG, OPUS or AAC files up to 50 MB to MP3. Buyers can return to the original music.

## Local verification

- Checked Store search, product details, demo, editor, draft restore, preview and simulated checkout on the isolated stack. Inspected desktop and phone layouts including 320 and 390 px widths and the 820/821 px breakpoint.
- Order 100558 used eight photos and a private song without a PIN. Order 100560 used eight photos and original music with a PIN. Checked the two cover slots, opening note, album, six envelopes and final letter. Both orders reached READY. Opened the private root and versioned links, checked their different content and replayed the journeys in mobile Chromium emulation.
- Verified sample-only demos, malformed and rejected links, and wrong PIN denial. Requests for another order’s photos were denied. The [SQL tests](../../../FL-Website/supabase/tests/story_gifts.sql) also cover expired access and field validation.
- Checked both local Mailpit covers and attachments. Decoded the two emailed QR cards and both buyer downloads to the corresponding clean private links.
- Local Pages verification passed for `/`, `/v2/` and the dedicated 1,200 × 630 WhatsApp image. Verified package identity `d4d5d71b82b32614172a059e1739c74a5386017f8c8538cd1f0cfc750010ba09`.
- Checked website build, frontend and backend types, backend, local transport and packaging tests, and [personalisation journeys](../../../FL-Website/tests/personalisation-journey.spec.ts).

## Release boundary

The [migration](../../../FL-Website/supabase/migrations/20261220140000_story_gifts.sql) leaves version 2 disabled with a placeholder origin. Only the isolated seed enables it. No production changes or Store publication have been made.

Resume at [checkpoint 5](../../Gift-rollout-roadmap.md) after approval. Confirm the proposed `birthday-book.foreverlink.online` host, allowed origins, cover ID and QR artwork URL. Rebuild and register the actual release identity. Verify both public routes and existing links. Obtain owner sign-off on a physical phone, real inbox, QR scan and WhatsApp draft before a separately approved Store launch.
