Miles Apart · 6. Published on 20 December 2026 · [Store](https://foreverlink.online/gifts/miles-apart) · [Editor](https://foreverlink.online/personalise/miles-apart) · [Release record](../../../FL-Website/docs/history/releases/GIFTS-LAUNCH-20261220.json) · Next, owner checks on a physical phone, in a real inbox, by QR scan and in a WhatsApp draft.

# Miles Apart

The [editor](http://127.0.0.1:5175/personalise/miles-apart), [Store demo](http://127.0.0.1:5175/gift-previews/miles-apart/) and [recipient demo](https://localhost/templates/miles-apart/) use the same six scenes. Start the [isolated gift stack](../../../FL-Website/docs/engineering/local-gift-development.md) from FL-Website. The standalone [creative source](../../../Artifacts%20creation/Miles%20Apart/README.md) is separate.

## Buyer journey

Names → Chat → Photos → Plans → Letter → Secure → Delivery. As requested on 22 December 2026, the cover heading and final chat line are fixed for new gifts. Existing drafts keep their saved wording. The main Plans step opens with five editable suggestions. Keep at least one plan for the recipient’s checklist. Each photo travels with its caption and back note when moved or replaced.

| Section | What the recipient sees | Defaults and limits |
| --- | --- | --- |
| Names | Dedication, chat name, signature, cover heading and counters | Names up to 32 characters each. Riya and Aarav are samples. The heading is “I Miss You”. The 46 and 1,762 examples are fixed day counts. Enter 0–99,999 for each. Zero days until meeting displays “Today we meet!” |
| Music under Names | Soundtrack, with the original effects and mute button | Original synthesised piano or one private song prepared by the website as MP3. |
| Chat | Attachment at the end of the branching chat and one message across all endings | Named ticket or one private JPG, PNG, WebP or PDF up to 10 MB. The closing message is “One day closer to that very long hug. ♡”. |
| Photos | 3–5 flip cards, in the chosen order | Only the numbered pictures under **In your gift** are included. Use **Add photos** for uploads or **Add illustration** to choose a drawing. The preview marks empty captions and notes until you write them or choose the samples. Each needs a caption up to 32 characters and back note up to 140. Sample text fills blanks only. The attachment is separate. |
| When we meet | One to five selectable plans | Up to 100 characters each. Remove unwanted rows or add a new one up to the five-plan limit. |
| Letter | Greeting and letter on one sheet, signed by the sender | Up to 3,000 characters including the greeting. The sample uses the supplied “My love” letter through “Always yours”. |
| Secure | Optional access prompt | Four digits, held separately from the gift and excluded from browser draft storage. |

The chat replies, opening subtitle, distance in the hug and final closing line remain fixed. The public demo keeps the original branch-specific endings. The editor uses separate local illustration IDs. On submission, album stores the ordered illustration keys and upload positions, while photos contains only ready upload IDs. Captions and notes address album positions. The API checks the media manifest and derives PDF status from the verified upload type.

For shorter lists, apply [the plan count migration](../../../FL-Website/supabase/migrations/20261222164000_miles_apart_plan_count.sql) and update the API and recipient before releasing the editor. Older five-plan gifts remain valid.

## Local verification

- Used the [Miles Apart v001 artwork](../../Warehouse/gift-visuals/miles-apart/v001/artwork.md). The [listing](../../../FL-Website/app/data/miles-apart.json) uses ₹69 for six months of hosting.
- Checked Store search, product, demo dialog, editor, upload overflow, reordering, draft reload, full preview and checkout. Inspected desktop, 320 and 390 px phone emulation and the 820/821 px breakpoint. Verified browser audio activity, mute and resume.
- Synthetic order 100553 used five mixed memories, an image attachment, a custom track and no PIN. Order 100554 used three illustrations, a PDF fixture, original piano and a PIN. Both released locally. Verified the wrong PIN, cross-order media denial, both saved journeys through the letter, attachment after undo, and personalised plans. Verified public demo isolation and invalid fragments. [SQL tests](../../../FL-Website/supabase/tests/miles_apart.sql) cover expired access and invalid media.
- Both Mailpit emails used the cover and QR attachment. Software decoded each card to the corresponding clean private link. The buyer QR download also matched.
- Local Pages verification passed for / and /v2/ including the dedicated 1200 × 630 JPEG. Checked renderer identity aa0fa1612f7226805daf08e43722d82e41e0e0295aafcb388e9819eb4aec2708. Rebuild with the product packager and include the preview Worker, routes and delivery directory.
- Run the frontend and backend type checks, website build, backend tests, local transport tests, artifact packaging tests and the Miles Apart cases in tests/personalisation-journey.spec.ts. The [migration](../../../FL-Website/supabase/migrations/20261220130000_miles_apart.sql) follows the Our evening music migration and initially creates a disabled template. The isolated seed enables the local fixture.

## Production release

Production uses the registered [version 2 recipient](https://miles-apart.foreverlink.online/). The public preview checks passed on both `/` and `/v2/`. See the [release record](../../../FL-Website/docs/history/releases/GIFTS-LAUNCH-20261220.json) for the product and cover IDs, deployment details and rollback procedure. Keep customer data and private URLs out of this directory.
