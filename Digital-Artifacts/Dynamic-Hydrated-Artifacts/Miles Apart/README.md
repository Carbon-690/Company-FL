Miles Apart · 4. Local Store verified on 20 December 2026 with provisional pricing · [Store](http://127.0.0.1:5175/gifts/miles-apart) · Next, confirm commercial settings and approve checkpoint 5 before hosting

# Miles Apart

The [editor](http://127.0.0.1:5175/personalise/miles-apart), [Store demo](http://127.0.0.1:5175/gift-previews/miles-apart/) and [recipient demo](https://localhost/templates/miles-apart/) use the same six scenes. Start the [isolated gift stack](../../../FL-Website/docs/engineering/local-gift-development.md) from FL-Website. The standalone [creative source](../../../Artifacts%20creation/Miles%20Apart/README.md) is separate.

## Buyer journey

Keep the familiar Names → Messages → Photos → Letter → Secure → Delivery flow. Putting each picture’s caption and reverse on the same step keeps the three together when the buyer changes the order. The five plans are available from Messages and Letter. They use the same heart, so the sender can change the activity without needing to find an icon. The optional keypad is last, after the buyer has seen the gift.

| Section | What the recipient sees | Defaults and limits |
| --- | --- | --- |
| Names | Dedication, chat name, signature, cover heading and counters | Names and heading up to 32 characters each. Riya, Aarav and “I Miss You” are samples. The 46 and 1,762 examples are fixed day counts. Enter 0–99,999 for each. Zero days until meeting displays “Today we meet!” |
| Music under Names | Soundtrack, with the original effects and mute button | Original synthesised piano or one private song prepared by the website as MP3. |
| Messages | Attachment at the end of the branching chat and one message across all endings | Named ticket or one private JPG, PNG, WebP or PDF up to 10 MB. Message up to 240 characters. The editor offers “One day closer to that very long hug. ♡” as a sample. |
| Photos | 3–5 flip cards, in the chosen order | Add private photos or any of four built-in illustrations. Each needs a caption up to 32 characters and back note up to 140. Sample text fills blanks only. The attachment is separate. |
| When we meet | Five selectable plans | Up to 100 characters each. Blank plans use the original five suggestions. |
| Letter | Greeting and letter on one sheet, signed by the sender | Up to 3,000 characters including the greeting. The sample uses the supplied “My love” letter through “Always yours”. |
| Secure | Optional access prompt | Four digits, held separately from the gift and excluded from browser draft storage. |

The chat replies, opening subtitle, distance in the hug and final closing line remain fixed. The public demo keeps the original branch-specific endings. The editor uses separate local illustration IDs. On submission, album stores the ordered illustration keys and upload positions, while photos contains only ready upload IDs. Captions and notes address album positions. The API checks the media manifest and derives PDF status from the verified upload type.

## Local verification

- Used the [Miles Apart v001 artwork](../../Warehouse/gift-visuals/miles-apart/v001/artwork.md). The [listing](../../../FL-Website/app/data/miles-apart.json) uses ₹69 and six months from Our evening as provisional development values. Confirm these and the proposed miles-apart.foreverlink.online domain before release.
- Checked Store search, product, demo dialog, editor, upload overflow, reordering, draft reload, full preview and checkout. Inspected desktop, 320 and 390 px phone emulation and the 820/821 px breakpoint. Verified browser audio activity, mute and resume.
- Synthetic order 100553 used five mixed memories, an image attachment, a custom track and no PIN. Order 100554 used three illustrations, a PDF fixture, original piano and a PIN. Both released locally. Verified the wrong PIN, cross-order media denial, both saved journeys through the letter, attachment after undo, and personalised plans. Verified public demo isolation and invalid fragments. [SQL tests](../../../FL-Website/supabase/tests/miles_apart.sql) cover expired access and invalid media.
- Both Mailpit emails used the cover and QR attachment. Software decoded each card to the corresponding clean private link. The buyer QR download also matched.
- Local Pages verification passed for / and /v2/ including the dedicated 1200 × 630 JPEG. Checked renderer identity aa0fa1612f7226805daf08e43722d82e41e0e0295aafcb388e9819eb4aec2708. Rebuild with the product packager and include the preview Worker, routes and delivery directory.
- Run the frontend and backend type checks, website build, backend tests, local transport tests, artifact packaging tests and the Miles Apart cases in tests/personalisation-journey.spec.ts. The [migration](../../../FL-Website/supabase/migrations/20261220130000_miles_apart.sql) follows the Our evening music migration and leaves production disabled. Only the isolated seed enables the local fixture.

## Release boundary

No production registration, upload or publication. Follow the [roadmap](../../Gift-rollout-roadmap.md) after approval. Confirm the recipient host, QR artwork URL, API origin allowlist and actual catalogue cover ID. Recheck the public root and versioned link, previous gifts, real inbox, physical phone, QR scan and WhatsApp draft before Store publication. No customer data or private URLs belong in this directory.
