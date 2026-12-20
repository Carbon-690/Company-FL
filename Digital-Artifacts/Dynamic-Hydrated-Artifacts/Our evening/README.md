# Our evening

The storefront editor, full preview and recipient scene share these production sources. The standalone creative project remains independent.

## Local review

From `FL-Website`, run `npm run gifts:local`. The isolated stack seeds [the Our evening listing](http://127.0.0.1:5175/gifts/our-evening) at ₹69 for six calendar months. The homepage and [Gift Store](http://127.0.0.1:5175/gifts) use this same listing. Later Admin edits survive restarts. This is local only.

- Open [the editor](http://127.0.0.1:5175/personalise/our-evening) to personalise the gift and preview any unfinished section.
- Open [the public demo](https://localhost/templates/our-evening/v2/) for the sample experience. The development HTTPS certificate is local to this machine.
- The site saves a draft in the current browser. After the buyer submits, the existing order flow uploads private files, stores personalisation and locks the reviewed content. Signed-in users can reopen editable drafts from My orders.
- A guest test order stops at checkout. A verified local account can confirm a simulated payment. The existing three-minute preparation window applies before a private gift can open. No provider credentials are required for this local workflow.

## Store handoff

- The local catalogue and the Admin template share `FL-Website/app/data/our-evening.json`. The initial local Store position is 100, after the existing fixtures. Admin can change it. A new Admin listing starts as a draft.
- The local cover uses the website's bundled `/assets/store/our-evening.webp`. Its catalogue media ID selects the matching ticket in `app/data/store-tickets.ts`. When releasing, register the approved cover and bind the ticket to its actual media ID. Replacing the cover in Admin falls back to the replacement artwork.
- The sample runs at [the local Store preview](http://127.0.0.1:5175/gift-previews/our-evening/). The listing's canonical demo URL matches `app/data/store-demos.json`. This selects the website's own demo without contacting a recipient host. An edited URL uses the standard sandboxed preview.
- The social image is for the product link. The recipient tab uses `favicon.ico`. The prepared website contains the email cover. Customer delivery and Store publication still need acceptance testing and approval.

## Local delivery review

With a simulated purchase, the gift can open from three minutes after payment. The worker can send the gift emails from five minutes after payment. Six calendar months of hosting start when the gift is released. The optional PIN also protects visits through the QR card.

1. Choose email and WhatsApp during checkout. Open the two gift-ready messages in [Mailpit](http://127.0.0.1:55324/). There is also a separate payment notification.
2. Check the buyer email cover and `our-evening-qr.png`. The link and card must open the same order. The QR contains the complete private gift URL. Keep both private.
3. Use **Review delivery in Admin** in the internal email. Check the number, draft, QR download and caption. Use only the simulated manual confirmation for test data. Keep the test number out of WhatsApp.
4. Check [delivery operations](../../../FL-Website/docs/operations/gift-delivery.md#our-evening) for eligibility, retries and the hosted release checklist.

## Version 2 contract

| Field | Requirement |
| --- | --- |
| `recipient`, `sender` | Each name is required and allows 32 characters. |
| `messages`, `times` | Five editable messages of up to 100 characters. The editor shows fixed timestamps at 6:07, 6:08, 6:09, 6:11 and 6:12 pm. New submissions supply those times in 24-hour format. Previously issued gifts retain their saved times. |
| `photos` | Three distinct ready upload IDs from this order in the private bucket. The server accepts JPEG, PNG and WebP. |
| `music` | Optional array with one private audio upload ID. If omitted, the original Pichola soundtrack plays. |
| `captions`, `notes` | Three captions of up to 32 characters and three back notes of up to 240 characters. Each index follows its photo when reordered. |
| `message` | The letter allows 3,000 characters. Blank lines separate paragraphs. |
| `promises`, `final_message` | Three promises of up to 140 characters and one closing line of up to 160 characters. |

Advanced personalisation is optional. When moving to delivery, blank promises and the closing line use the same default text as the preview. Custom lines are preserved. All other text is required. Each sample checkbox fills blanks only. The editor keeps sample provenance and photo positions in the device draft. Secure your gift uses an on-screen keypad for the optional four-digit PIN. The PIN travels separately to the existing server PIN handler. It is excluded from the browser draft and recipient payload.

## Rendering and release

The website builds the editor from `editor/` and the shared scene via `scripts/store-demos.mjs`. The editor receives gift fields, the selected photos and an optional song. Under Names, the sender can listen, choose a song or restore Pichola. Music keeps playing as they write, with a play or pause button beside Preview. The website prepares the song as MP3 before storing it in the draft. It creates no standalone download. The site owns order credentials and delivery contacts.

The recipient package contains only the files explicitly selected by `scripts/package-product-artifact.mjs`. Use `node scripts/package-product-artifact.mjs our-evening <new-output-folder>` from the website workspace to materialise the root and versioned renderer for review.

Only a fragmentless URL displays the labelled demo. A valid `#gift=…` link opens through the existing private API. The loader checks the template version, session lifetime and media URLs before creating the scene. Revocation, expiration and navigation remove the scene and its audio. Never put customer data or private links into this directory.

## Hosted recipient

[Our evening v2](https://our-evening.foreverlink.online/v2/) is the registered demo and recipient origin. Only its fragmentless URL is a public sample. The [Pages fallback](https://our-evening.pages.dev/v2/) is for checking the demo. Keep the registered hostname for private gift links. See the [Step 7 release record](../../../FL-Website/docs/history/releases/OUR-EVENING-20261218.json) for verification and recovery details. The main website and Store listing remain unreleased for this gift.

The recipient package also carries a public, unpersonalised QR background under `delivery/`. Preserve its content-addressed filename on every deployment. The server checks its hash before composing each QR locally. The recipient does not download the background. Changing it requires a matching API and packager change while keeping previous files available for old jobs.

## Regression checks

From the website workspace, run `npm run typecheck`, `npm run typecheck:backend`, `npm run test:backend`, `node --test tests/artifact-package.test.ts` and `npm run build`. Run `tests/personalisation-journey.spec.ts` and `tests/our-evening-recipient.spec.ts` with Playwright. Run `supabase/tests/our_evening.sql` against the disposable local database. For delivery, also run `npm run test:gifts:local`, Playwright `tests/gift-delivery.spec.ts` and `supabase/tests/gift_delivery_qr_cards.sql`. The SQL fixtures roll back.
