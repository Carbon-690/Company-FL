# Help & Support · 14 December 2026

[Page](../../app/routes/help.tsx) · [Answers and search](../../app/data/help.ts) · [Support form](../../app/components/SupportDialog.tsx) · [Search and navigation tests](../../tests/help.spec.ts) · [Request tests](../../tests/help-requests.spec.ts)

| Date | Scope | Status | Evidence | Decision | Check |
| --- | --- | --- | --- | --- | --- |
| 14 Dec 2026 | Help & Support | Local draft for review | The owner asked to include the Store and Custom Orders alongside the first three homepage sections as references and avoid copying another page’s composition. | Use the shared stationery, type, scarf colours, illustrated controls and hand-drawn details. Give Help a layout built around finding an answer, tracking a gift or getting in touch. | On a phone, can a guest with a receipt but no gift find their next step and reach a person without signing in? |

## Two approaches

| Study | Desktop | Phone | Missing gift |
| --- | --- | --- | --- |
| Questions first | A postbox and search area with direct tracking and contact. A topic index sits beside the answers. | Two rows of illustrated topics sit above the questions. The first two questions address tracking and a missing gift. | Open the question directly or search “paid but no gift”. The first match opens with a contact link. |
| Topics first | A centred search field above a list of tasks with the support desk alongside. | Tasks fill the width and the support desk follows the list. | Choose a topic to see its answers or search. The user has to decide whether a missing gift belongs to payments or delivery. |

The topic list gave the team more visibility on desktop, but pushed them down the page on phones. The questions-first layout keeps tracking and contact beside search. Six questions are visible initially. The full list takes more scrolling, so recheck that selecting a topic while scrolled down brings its first question back into view.

## Interaction and review

The menu opens `/help`. The footer and About page can link directly to `#faqs` and `#contact-support`. Closing a dialog returns to its trigger when opened on the page. Google sign-in can return to `#contact` or `#issue`. Neither the search query nor the support draft goes in the URL. The request form requires review and an explicit send. Retrying an unchanged message reuses the request key. Display a reference only after the server confirms it.

The [order rules](../product/site-and-order-rules.md), [checkout guidance](../operations/checkout-and-payments.md) and [refund policy](../../app/legal/refund-policy.html) govern the answers. The contact section offers the configured WhatsApp link or the published email address when WhatsApp is unavailable. It makes no response-time promise.

Independent review identified a clipped search hint and missing results for everyday delivery phrases. The shorter hint fits the narrow search bar. Search ranks matches in question text and common phrases above incidental words in an answer. At enlarged text sizes the topic grid can switch to two columns. Motion is limited to the short underline, disclosure and control feedback, with the site’s reduced-motion override.

## Artwork

The built-in ImageGen tool created [help-desk.webp](../../public/assets/help/help-desk.webp) from the [homepage gift steps](../../public/assets/story/gift-steps.webp) and [Custom Orders drawings](../../public/assets/custom/sketchbook-gifts.webp). The original output `exec-fb001ee2-f4a7-4eee-8a81-d33c98d445e6.png` was encoded locally as a 1024 × 1536 WebP. CSS frames the two drawings separately. The parrot delivers a question to the postbox. The person at the desk identifies the contact section. The flight path and [topic icons](../../app/components/HelpArtwork.tsx) are live SVGs, including controls from the Store.

<details>
<summary>Generation prompt</summary>

```text
Reinterpret the supplied two sheets of Forever Link drawings as a new illustration sheet for the HELP page of exactly this Indian storybook website, matching their distinctive art technique. Make a TALL PORTRAIT CANVAS with EXACTLY TWO illustrations, stacked VERTICALLY on pure white #FFFFFF. Each row of the sheet is a different landscape vignette, a complete freestanding illustration occupying about 90% width of the canvas and centered in its half. Keep all outer edges clear white. Leave an uninterrupted white gap between rows. No text, collage borders, lines or frames, no type anywhere. Use that same hand-drawn crayon-and-ink look absolutely faithfully, visible waxy strokes broken by white flecks and paper tooth, confident quick imperfect thin black contours, little black hatching, flat warm Indian colours and expressive gesture, small grounding scribbles like the original. Restrained, adult and charming. No scenery or background, no watercolour, no gradient or vector clipart.
TOP HALF: One iconic, delightful vignette of a small teal and emerald green Indian ringneck PARROT IN FLIGHT with long tail feathers swept left, yellow-green wing tips, happily carrying one cream envelope sealed with a red heart in its coral beak toward the slot of a classic Indian pillar post box on the right. Draw a gracefully arched flight pose with both wings lifted, face in profile. The little red round postbox is domed, traditional India Post vintage, saturated cherry-red and vermilion crayon, dark mail slot, small golden details and a dark base. No lettering, no numbers. A few wild pink cosmos flowers, little golden blossoms and green leaves grow at the base. A few little pen emphasis lines over letter. Balanced silhouette, red pillar box and bird equally prominent. Both objects in a single drawing, fill the space horizontally.
BOTTOM HALF: A single entirely new illustration of the Indian woman from the fourth panel of the second reference in a new pose, black wavy hair in a loose bun with jasmine, little gold earrings, round glasses, warm smile. She is our help desk assistant, wearing a soft pink patterned kurta and slim black headset with microphone. In three quarter view she leans forward to type a reply on a small open pale sage green laptop showing a tiny red heart sticker on its back. On the desk beside it, one terracotta potted plant and a few pastel envelopes. Her other hand touches the earpiece. No other characters. Keep the image horizontal with just a few light brown crayon strokes for a desktop. Warm helpful mood, scratchy texture and hand-inked simplicity identical to reference.
```
</details>
