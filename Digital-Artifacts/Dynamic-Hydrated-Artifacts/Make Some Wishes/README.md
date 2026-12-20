Make Some Wishes · 4. Local Store verified on 20 December 2026 · [Store](http://127.0.0.1:5175/gifts/make-some-wishes) · Next, owner approval for unpublished hosting at checkpoint 5

# Make Some Wishes

The gift key and slug are `make-some-wishes`. The [listing](../../../FL-Website/app/data/story-gifts.json) uses ₹69 and six months of hosting. The [v001 artwork](../../Warehouse/gift-visuals/make-some-wishes/v001/artwork.md) supplies the Store, delivery and social images. The original creative folder is unchanged.

Start the [isolated local stack](../../../FL-Website/docs/engineering/local-gift-development.md) to open the [editor](http://127.0.0.1:5175/personalise/make-some-wishes), [Store demo](http://127.0.0.1:5175/gift-previews/make-some-wishes/) and [recipient demo](https://localhost/templates/make-some-wishes/).

## Personalisation

The [shared editor](../Story%20editor/editor.js) uses the [sample values](sample.js) for placeholders and previews. Sample controls fill blank fields only. The optional four-digit PIN is separate from the gift and excluded from saved browser drafts. The [recipient entry](recipient-entry.js) maps version 2 data to the same [scenes](scene.html) used in the preview.

| Field | Scene | Defaults and limits |
| --- | --- | --- |
| Names (`recipient`, `sender`) | Invitation, birthday greeting, letter and fireworks | Both required, up to 32 characters each. The samples are Aditi and Arnav. |
| Photos (`photos`, `captions`) | Carousel after the cake | 3–5 private photos. Each has an optional caption up to 40 characters. The demo uses three sample photos. |
| Letter (`message`) | Birthday letter before the fireworks | Required, up to 3,000 characters. The sample starts “Sometimes the best part of my day is telling you about it.” |

Blank captions stay blank. The invitation, cake, lights, fireworks, original music, effects and closing wish stay fixed. The date remains empty. The letter greeting and signature use the two names.

The editor centre-crops JPEG, PNG and WebP photos to squares up to 1,200 px. Captions follow their photos. Extra selections are skipped with a warning. Sample pictures stay in the demo or incomplete preview.

## Local verification

- Checked Store search, product details, demo, editor, draft restore, preview and simulated checkout on the isolated stack. Inspected desktop and phone layouts including 320 and 390 px widths and the 820/821 px breakpoint.
- Order 100557 used five photos and captions without a PIN. Order 100559 used three photos and blank captions with a PIN. Both orders reached READY. Opened the private root and versioned links, checked their different content and replayed the journeys in mobile Chromium emulation.
- Verified sample-only demos, malformed and rejected links, and wrong PIN denial. Requests for another order’s photos were denied. The [SQL tests](../../../FL-Website/supabase/tests/story_gifts.sql) also cover expired access and field validation.
- Checked both local Mailpit covers and attachments. Decoded the two emailed QR cards and both buyer downloads to the corresponding clean private links.
- Local Pages verification passed for `/`, `/v2/` and the dedicated 1,200 × 630 WhatsApp image. Verified package identity `df471c14e90994c7808d3108a53fce46375a3e0b33fad30567b3d10e2d326d1d`.
- Checked website build, frontend and backend types, backend, local transport and packaging tests, and [personalisation journeys](../../../FL-Website/tests/personalisation-journey.spec.ts).

## Release boundary

The [migration](../../../FL-Website/supabase/migrations/20261220140000_story_gifts.sql) leaves version 2 disabled with a placeholder origin. Only the isolated seed enables it. No production changes or Store publication have been made.

Resume at [checkpoint 5](../../Gift-rollout-roadmap.md) after approval. Confirm the proposed `make-some-wishes.foreverlink.online` host, allowed origins, cover ID and QR artwork URL. Rebuild and register the actual release identity. Verify both public routes and existing links. Obtain owner sign-off on a physical phone, real inbox, QR scan and WhatsApp draft before a separately approved Store launch.
