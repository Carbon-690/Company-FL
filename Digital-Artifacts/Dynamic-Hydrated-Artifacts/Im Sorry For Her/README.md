I’m Sorry — For Her · 6. Published on 20 December 2026 · [Store](https://foreverlink.online/gifts/im-sorry-for-her) · [Editor](https://foreverlink.online/personalise/im-sorry-for-her) · [Release record](../../../FL-Website/docs/history/releases/GIFTS-LAUNCH-20261220.json) · Next, owner checks on a physical phone, in a real inbox, by QR scan and in a WhatsApp draft.

# I’m Sorry — For Her

[Store demo](http://127.0.0.1:5175/gift-previews/im-sorry-for-her/) · [Artwork v001](../../Warehouse/gift-visuals/im-sorry-for-her/v001/artwork.md)

The Store slug and version 2 template key are `im-sorry-for-her`. The Store price is ₹69 for six months of hosting.

A boyfriend apologises to his girlfriend. A grey kitten brings her flowers, listens to how she feels and offers a sealed letter. The cream kitten can write back or take her time.

## Buyer fields

| Buyer label and key | Type and limit | Scene and fictional sample |
| --- | --- | --- |
| Their name `recipient` and your name `sender` | Two required text fields, 32 characters each | Riya and Aarav. Her name appears on the cover, envelope and letter. His name signs the cover, letter and closing notes, and labels the reply. “Your boyfriend,” comes before his signature. |
| Your apology `apology` | Required text, 320 characters | First note or opening passage of the direct letter. “I said I’d call you in ten minutes.” |
| Your promise `promise` | Required text, 320 characters | Third note or closing passage of the direct letter. “If I say I’ll call at eight, I’ll call at eight.” |
| Your letter `message` | Required text, 1,200 characters | The reflection inside the envelope on both paths. “I keep thinking about your last message.” The greeting and signature appear automatically. |
| Mood responses `responses` | Five optional texts, 110 characters each | Shown when choosing a feeling. First example “I understand why you’re angry.” |
| Follow-up notes `notes` | Five optional texts, 320 characters each | Second note for the chosen feeling. First example “You can tell me exactly how angry you are.” |
| Reply and closing notes `answers` | Six optional texts, 220 characters each | Sender’s note for each reply or quiet ending. First example “Of course. I’ll give you space and let you reach out when you’re ready.” |
| Your song `music` | One optional private audio upload | Plays under the reading. Clearing it restores the [original score](assets/audio/backgroundmusic-sad.mp3). The click and volume cues stay fixed. |

The five moods in order are “I’m furious”, “Still hurt”, “A bit mixed up”, “Getting there” and “I’m okay”. The six endings are “I need some time”, “Can we talk?”, “Show me you mean it”, “We’re okay”, writing a reply and finishing quietly. Both quiet exits use the final note. An empty slot keeps the edition’s [original line](sample.js) at that position. The optional notes never change the reader’s choices.

The [editor](../Story%20editor/keepsake-fields.js) offers samples. Private gifts require the buyer’s five personal fields and never supply the sample incident automatically. The [adapter](story-config.js) maps `message` to `reflection` and passes the same structure to the full preview and [recipient scene](scene.html). The [audio helper](../../../FL-Website/app/lib/music-preparation.ts) accepts an MP3 up to 20 MB or converts a supported recording up to 50 MB. The optional four-digit access PIN stays out of saved drafts.

The opening, “Let’s talk”, illustrations, mood labels, timing and reply choices stay fixed. There are no photo slots. Only “We’re okay” earns a hug. Recipients can edit their drafts, change their mind or leave quietly. The drafts stay in memory across Back and replay and clear on reload. Only an authorised gift offers a working WhatsApp handoff. The reader chooses a chat and confirms sending in WhatsApp. Neither the buyer’s contact details nor a private link are included. Samples and previews keep sharing off.

## Local checks

- Rebuilt the original in a disposable folder. The portable gift matched the gallery file byte for byte. Walked the sample at 390 × 844 in Chromium touch emulation. Tested all five feelings, the three notes, direct reading, the four reply drafts, free writing, both quiet exits, Back, replay and mute. Checked playback and fade state. Intercepted the WhatsApp draft before navigation.
- Checked [field mapping](story-config.js) for required and optional values, partially filled branches, malformed arrays and limits. In browser fixtures, verified maximum text at 320 × 568 with a replacement audio source and the original score with blank options at 1366 × 844. Checked HTML-like text displays literally. The routes remained scrollable with long names and messages.

## Store and delivery checks

Checked on 20 December 2026 using the isolated local Store, simulated payment and Mailpit. The Store and editor were inspected in Chromium at 320, 390, 820, 821 and 1366 pixels wide. Phone checks used emulation.

- Verified Store search, cover, price, duration, requirements and keyboard controls. The development and built samples opened without private gift requests. Checked separate guest drafts, signed-in reload and full preview.
- Local test order 100616 had no PIN. Order 100621 required a PIN. Both orders used distinct apologies, reflections and promises. The first used a custom track, five mood responses, five follow-up notes and six endings. The second used the original score and responses. Checked replay and intercepted the WhatsApp draft before external navigation. No reply was sent.
- Both orders completed preparation. Saved fields and media order matched the previews in the private renderer. Both clean and versioned links worked. An incorrect PIN kept the scene hidden and a correct retry opened it.
- A fragment-free link showed the labelled sample. A bare hash, empty or malformed gift value, unknown fragment and rejected token showed neither sample nor gift. Rollback-only database tests covered expiry and order isolation.
- Checked each Mailpit cover, link and attachment. The attached QR card and buyer download for each order both decoded to that order’s clean link.
- Served the packaged Pages Worker locally with Wrangler. The preview verifier passed for headers and metadata on `/` and `/v2/` and the 1200 × 630 WhatsApp JPEG. The local package identity was `fb1c8cfcea7b60ba05b8395753f0f35884d88678a1e6d0c733b6b34710db97b0`.

[Listing](../../../FL-Website/app/data/story-gifts.json) · [Buyer fields](../Story%20editor/keepsake-fields.js) · [Registration](../../../FL-Website/supabase/migrations/20261220160000_keepsake_gifts.sql) · [SQL tests](../../../FL-Website/supabase/tests/keepsake_gifts.sql) · [Browser tests](../../../FL-Website/tests/personalisation-journey.spec.ts)

## Production release

Production uses the registered [version 2 recipient](https://im-sorry-for-her.foreverlink.online/). The public preview checks passed on both `/` and `/v2/`. See the [release record](../../../FL-Website/docs/history/releases/GIFTS-LAUNCH-20261220.json) for the product and cover IDs, deployment details and rollback procedure.
