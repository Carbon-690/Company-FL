# Brand and design

Forever Link makes personal digital gifts for meaningful moments. The design should feel warm, intimate, and considered. Use the brand voice to help the purchaser choose, personalise, and share a gift with confidence.

## Visual language

- Use warm paper and blush surfaces, ink typography, and wine actions. Reserve the coral dot or red-thread motif for accents.
- Use editorial serif headings and legible sans-serif controls. [Shared tokens](../../app/styles/tokens.css) and [font definitions](../../app/styles/global.css) are the source for shipped values. Use the applicable component stylesheet for page-specific styles.
- Let original gift artwork carry visual detail. Keep real text, labels, and controls in the interface. Preserve the owner-approved desktop and mobile compositions and record meaningful artwork changes in [artwork provenance](artwork-provenance.md).
- Keep simple tasks clear. The cinematic homepage can use richer imagery and motion. Checkout, delivery, and account screens need readable totals, obvious actions, and clear progress. Use visible focus, keyboard-operable controls, reduced-motion behavior, and useful mobile layouts.

## Website applications

- [Homepage](../../reference/homepage/) contains the approved hero and story sequence. Preserve the breathing room for headlines and actions in the desktop and mobile crops.
- [Storefront](../../reference/storefront/) contains the opening and catalogue concepts, product-card variations, and search directions. Let the live catalogue supply prices and product details. Keep the search and filter controls together, preserve access to results and reset actions, and keep sticky controls bounded by the collection. Keep carousel and preview controls operable with keyboard and touch.
- [Checkout](../../reference/checkout/) shows the approved compact desktop card and mobile layout. Use one primary payment action, a clear total, and a visible applied coupon or recovery state. [Personalisation references](../../reference/personalisation/) document the earlier form and success direction.
- [Custom and support](../../reference/custom-and-support/) includes the public page and the request/FAQ prototypes. Explain the WhatsApp consultation and saved request clearly.
- [Messaging](../../reference/messaging/) has the preview artwork and synthetic screenshots. The [email design system](email-design-system.md) covers email-specific fonts, fallback styles, and template sources.

## Website consistency · 21 December 2026 · Local implementation

The owner approved the remaining website updates and excluded a delivery and checkout redesign. Keep the existing screens and order flow. The hosted payment dialog receives the website mark and wine accent. The [receipt](../../reference/messaging/foreverlink-order-receipt-sample.pdf) uses the same typography and scarf colours.

- A Store ticket opens the detail page through **View gift**. Keep **Personalise this gift** for entry into the editor. The Free filter uses price. Show the required photos, dates or music before buyers start. Free gifts require sign-in and reach the buyer by email.
- The [six form editors](../../app/components/personalisation/DraftPreview.tsx) show a live summary beside the fields. On phones it starts collapsed. **Play gift** uses the actual scene with a local copy of the draft. Keep private links, PINs, contact details and external replies out of playback. Verify [return to editing](../../tests/draft-preview.spec.ts) and [saving unfinished work](../../tests/personalisation-journey.spec.ts) on phones and desktop.
- Sign-in, account, orders and confirmation retained their existing layouts. Check the mobile forms, expired codes, draft recovery, receipts and delivery progress when changing these screens.

## Website loading · Owner direction, 18 December 2026

The owner chose **05 — The Bloom** from the supplied loading preview. The [full-screen loader](../../app/components/BloomLoader.tsx) uses the homepage paper, four scarf colours and a quiet wordmark. Keep the 1.8-second breathing cycle and 150ms stagger. Let fast navigation, in-page links and background updates pass without covering the page. [Check](../../tests/bloom-loader.spec.ts) the static reduced-motion mark, longer waits, failed scripts and the return to usable content.

## Homepage How It Works · Owner direction, 18 December 2026

The first scroll from the hero should land on step one, even after a fast flick. When the story fits and motion is enabled, each new scroll moves one step in either direction. The next downward scroll after step four continues into reviews. Keep direct links, arrows and diamonds available. [Check fast swipes, wheel momentum and keyboard paging](../../tests/story-gestures.spec.ts).

## Gift Store direction · 14 December 2026

The owner asked to redesign the existing Store as a continuation of the website after reviewing earlier concepts. The [shared catalogue](../../app/components/Storefront.tsx) on the homepage and `/gifts` is a local draft for review. It reuses the homepage paper, type, couple from `gift-steps.webp` and scarf colours. Inline search and occasion filters leave room for the original covers and prices. Check both entry points on desktop and mobile, including enlarged text, empty results and returning from a gift with filters intact.

**Product cards · 14 December 2026 · Concepts under review.** The owner likes the Store design and wants to keep its surroundings. The current cards feel like a gallery of images and captions. Compare six standalone treatments that group the cover, editorial tag, title, short description, illustrated features and separate Preview and Personalise actions. Keep the price at the top right. Verify free, full-price and discounted examples on phones and desktop. No card design or sample promotion has been approved.

**Store preview · Approved 17 December 2026.** Open the [gift in a ticket frame](../../app/components/StorePreview.tsx) above the catalogue on both the homepage and Gift Store. Start wide on desktop. Resize the same gift with the desktop and phone switcher so playback continues. On phones, keep the compact title and Close control. Return to the same ticket and filters on dismissal. [Check playback and recovery](../../tests/store-page.spec.ts) and [homepage scroll restoration](../../tests/storefront.spec.ts).

The [website build](../../scripts/store-demos.mjs) reads the public sample assets from the sibling Digital-Artifacts workspace. Keep the [published demo addresses](../../app/data/store-demos.json) in sync with the catalogue. Rebuild the website when samples change. Recipient pages keep their existing embedding restrictions.

**Our evening · Approved for local review 18 December 2026.** Use the [catalogue defaults](../../app/data/our-evening.json) for the local listing and new Admin drafts. The approved price is ₹69 for six calendar months, with the New label in Love and Anniversary. The sender edits five messages. Their timestamps are fixed story details, so display them as plain text in the editor and preview. Advanced personalisation is always optional. Keep the optional PIN in its own Secure your gift section, separate from the ending. Open Advanced only through the quiet **Edit** link on Letter. Keep Letter active in the top navigation while editing the ending. Both Letter and Advanced use **Add pin** to open Secure your gift. Back returns to the originating section. Senders can skip straight to delivery with an empty PIN or enter four digits and continue. Delivery uses the preview defaults for blank promises and the closing line, and preserves the sender’s wording for each completed line. Buyers need three photos of their own. Show this requirement at both entry points to the editor. Keep the Store ticket, square product cover, social image and recipient favicon distinct. Reserve the email and QR artwork for delivery.

**Our evening · Secure your gift · Owner direction, 19 December 2026.** Use a compact, lightly outlined keypad on the same cream paper as the editor. Keep the header and full gift preview action. Omit the live preview pane and text field on this step. Verify that the lock closes on the fourth tap, correction reopens it, and clearing the PIN restores Skip to delivery.

**Our evening · Missing fields · Owner direction, 20 December 2026.** Keep missing-field warnings beside the relevant field in its own section. Use an amber panel with a warning icon and dark text so errors stand apart from burgundy controls. Leave the full gift preview free of validation banners. Check that correcting the field clears its warning and continuing to delivery opens the first missing item, including the right photo.

## Homepage invitations and help · 15 December 2026

The owner asked to refresh sections 5–7 in place, as with the Gift Store. Both [earlier concepts](../../storehouse/homepage-closing/README.md) are archived. The local draft keeps the original sequence, copy and actions. The main invitation leads to the catalogue, the custom strip offers a second path and the questions stay together with WhatsApp support.

**Scroll boundary · Owner direction, 15 December 2026.** Keep the artwork and the staggered entrance from the recording. On desktop, hold Explore Gifts below the header while the custom invitation folds. Release both links as soon as the visible custom strip meets the bottom edge of the wrapping. This supersedes the earlier interpretation that held them over the FAQs until the footer. [Check both directions, keyboard focus and section links](../../tests/invitation-stack.spec.ts). Touch, short screens and reduced motion keep normal document flow.

**Mobile scroll · Local draft, 15 December 2026.** The owner asked for transitions where the mobile homepage still felt static, with performance in mind. This pass follows the swipe through the invitation lines, FAQ heading, two speech bubbles, footer ribbon and signature. Keep tap targets still and use native CSS scroll timelines so reduced motion and unsupported browsers retain the complete design. [Check forward and reverse scrolling, FAQ taps and the static fallback](../../tests/closing-motion.spec.ts).

**Mobile invitations and FAQ · Local revision, 19 December 2026.** The owner found the entrances hard to notice on phones and asked for lightweight motion specific to each section. The invitation signs off with an ink stroke, the pencils settle beside the custom offer and FAQ answers ease in on tap. Keep body copy at full contrast during a swipe and keep links still. [Check](../../tests/closing-motion.spec.ts) partial scrolls, the one-time entrance on browsers without scroll timelines and the static reduced-motion layout.

**Invitation motion · Owner selection, 19 December 2026.** On mobile, use [A2 Poetic reveal and A5 Closing chapter](../../playgrounds/closing-motion/index.html). Bring the invitation in line by line, hold it at full contrast while reading, then shrink and fade the message as the reader scrolls down to Custom Gifts. Keep Explore Gifts reachable and restore the invitation on reverse scroll. [Check entry, exit, focus and reduced motion](../../tests/closing-motion.spec.ts).

**Illustration use · Owner direction, 15 December 2026.** The owner asked to remove both invitation portraits and reduce visual noise across sections 5–7. Let type, colour, spacing and familiar controls carry the brand. Keep a drawing when it helps someone understand a choice, follow a story or feel the intended emotion. Check the smallest layout with the drawing removed and favour the clearer reading path.

## Shared footer · 15 December 2026 · Owner direction

The owner chose **03 Dusk with the background from 01 Rosewood**. The [footer](../../app/components/Footer.tsx) centers the [store’s gift ribbon](../../app/components/StorefrontArtwork.tsx), serif wordmark and handwritten line on a [burgundy gradient](../../app/components/Footer.module.css). Keep Dusk’s ivory links, gold headings and blush accents. This replaces the paper footer and scarf diamonds.

Open link groups keep orders and support one tap away. Policies sit beside the copyright. Both waitlists remain informational. Keep four columns while the labels fit, then two on phones and one for large text on narrow screens. Preserve the space needed for the desktop invitations and [store filters](../../tests/store-sticky.spec.ts) to release. [Check](../../tests/footer.spec.ts) that a buyer can open My Orders, go back and reach Contact Us, and that Back to top returns keyboard navigation to the header.

## Your space and administration · 15 December 2026 · Local draft for review

The owner asked for Your space, sign-in, My dashboard and the admin workspace to feel consistent with the website. [Your space](../../app/components/AccountDialog.tsx) carries the menu’s airmail edge into [sign-in](../../app/components/AccountPaper.tsx). The small jar of messages is a CSS crop of the existing [custom gift illustration](../../public/assets/custom/sketchbook-gifts.webp). It drops away when space is tight. Keep handwritten type for short greetings and use the interface font for form labels, amounts, statuses and actions.

We compared a welcome page of summaries with a [shared section index](../../app/components/Workspace.tsx). The local version opens My orders directly so returning buyers can continue a draft or check delivery in one step. A chosen account shortcut survives email or Google sign-in. Administrators see failed jobs and open support requests above totals, with links to the relevant lists. Keep the separate access check before showing staff records.

At 320px, a horizontal strip alone made the last sections easy to miss. **All sections** exposes the full list and utility links. Check keyboard focus, rotation, large text and direct links on both sides of the sidebar breakpoint. Revisit the index if people still miss settings or admin access. Retest [sign-in recovery](../../tests/auth.spec.ts), [customer records and private gift access](../../tests/dashboard.spec.ts) and [admin actions](../../tests/admin-dashboard.spec.ts) together.

### Store order · 22 December 2026 · Owner request

The owner asked to hold and drag gifts in Admin to change their order on the Store page. The [reorder view](../../app/components/AdminStoreOrder.tsx) also offers numbers and arrows. Check that a quick swipe on the title scrolls the list, a hold lets the operator move the gift, and only **Save order** changes the storefront. [Test long lists and cancelled drags](../../tests/admin-dashboard.spec.ts).

### Admin delivery contacts · 19 December 2026 · Owner request

The owner flagged masked contact details in Gift delivery. Show the full current email and WhatsApp number in Store Orders. In Operations, show the destination recorded for each attempt while retained. [Check long addresses on mobile](../../tests/admin-dashboard.spec.ts) and [keep customer delivery status masked](../../tests/gift-delivery.spec.ts).

### Inside the dashboard · 15 December 2026 · Local draft for review

The owner’s six screenshots showed that the old design remained inside each section. Check the full task, including the record, its controls and the return trip. Five purchases of the same gift made the cover alone a poor way to find the right order.

We compared a compact list with a side panel against [dated gift cards](../../app/components/AccountOrders.tsx) with a separate detail view. The cards keep the date, reference, amount and status together on phones. Search and the Delayed filter limit scrolling. [Payment history](../../app/components/PaymentHistory.tsx) keeps a denser list for comparing transactions. Keep payment, delivery and hosting distinct, including for staff. Show saved words only on request and keep gift links and QR codes out of order details.

[Retest](../../tests/dashboard.spec.ts) two identical purchases, returning from an open receipt, a long custom reference, deliberate star selection and discarding profile edits. Check the [admin editors](../../tests/admin-dashboard.spec.ts) on narrow screens with large text. Revisit the card layout if repeat buyers struggle to compare many orders.

## Gift confirmation and tracking · 22 December 2026 · Owner direction

The owner chose the same standalone success page for signed-in buyers and guests. This supersedes the automatic dashboard redirect and embedded celebration. Keep buyers on confirmation while they check delivery, expand **Order details** or download the receipt. Signed-in buyers see **Saved to your account** and can choose **Manage my gift** to open this purchase in the ordinary dashboard. Browser Back returns to confirmation.

Place the optional guest invitation after the receipt. **Save & manage my gift** explains how an account helps buyers find the order on another device, request a resend and change the gift PIN. Keep **Maybe later** available. Delivery continues either way.

Open guest sign-in in a centered dialog over the blurred confirmation page. Match the heading to **Order details** or **Save & manage my gift** and explain that signing in saves the gift to the chosen account. Let the buyer continue as a guest or use Google or email. On dismissal, restore focus to the opening button without moving the page. On success, open that exact order in the dashboard. If saving fails, keep progress visible and let the buyer retry without repeating checkout.

Keep the warm confirmation header, explain where the buyer can find the link to share, and show each selected contact, outcome and time in one timeline. Keep refresh, delivery help and **Download receipt** available without opening **Order details**. Offer a receipt for a captured payment above ₹0. Prices and discounts belong in the expandable section, including a ₹0 total. On phones, place the receipt after the expanded content so it never separates the control from its details.

Keep the [tracking link and sign-in return](../../tests/order-tracking-auth.spec.ts) working without replaying the checkout celebration. Check account access before showing the order reference and price breakdown. Keep the private gift link and QR code in the delivery messages. Retest [guest sign-in, partial delivery and refresh recovery](../../tests/personalisation-journey.spec.ts) on desktop and mobile.

### Checkout delivery progress · 20 December 2026 · Owner request

The owner flagged an extra WhatsApp step on email-only orders. On [confirmation and tracking](../../app/components/personalisation/CheckoutConfirmation.tsx), show only the methods saved for that order. [Check](../../tests/personalisation-journey.spec.ts) email alone, WhatsApp alone and both after changing a choice or refreshing. Keep each outcome visible if one send fails. A manual WhatsApp send counts as sent and an email delivery receipt confirms delivery.

## Gift product pages · 15 December 2026

**Owner direction.** Refine the existing composition only where it helps a buyer understand, preview or personalize a gift. Keep the summary to one description. Leave out the preview caption and the [archived walkthrough](../../storehouse/product-page-walkthrough/README.md). Keep the gift-specific personalization guidance available on request.

**Design B approved and implemented locally.** The owner selected [inline details](../../playgrounds/product-page/README.md) after comparing them with illustrated cover tabs. Keep the gift visible when the buyer checks personalization or delivery. On phones, lead with the name and price, then the artwork and both actions. The [shared page](../../app/components/GiftDetail.tsx) uses the catalogue’s delivery channels and the review list’s rating. [Check the complete path](../../tests/product-cover.spec.ts) on a small phone, including free gifts, unavailable previews, enlarged type and keyboard navigation.

## Approval and marketing

Develop a visual reference for the owner to review. Implement against the approved reference, compare responsive screenshots and interactions, and document changes that affect future work. Retain approved compositions and editable source artwork beside their corresponding references.

For [short-form examples](../../reference/marketing/), lead with the feeling or gift interaction, use legible captions and deliberate motion, and let the reveal have room. Use sample gift footage and keep pricing, delivery, and product claims consistent with the working product rules.

### WhatsApp Delivery · 19 December 2026 · Approved workflow, local implementation

The owner approved a notification-only admin email and a dedicated delivery section. The ordinal counts all paid orders, including email-only purchases. Keep it separate from the pending badge and the count of WhatsApp sends. A numbered, dated alert opens the exact protected task. The Admin queue works independently of email.

Use the existing section navigation and an oldest-first list leading to one order at a time. An inline editor in every row would put several customers’ send controls together on small screens. Keep the buyer and current number visible above the message and QR actions. Retest failed alerts, contact corrections and QR-only resume with [delivery fixtures](../../tests/gift-delivery.spec.ts). Phone handoff remains a separate release check.

### WhatsApp Delivery · 22 December 2026 · Guided steps selected

The owner chose Guided steps and requested a professional tone and **Copy message**. Keep one active stage, one prominent action and the buyer’s full number above the work. Use short status labels and reserve confirmation for sends made outside Admin. The gift link comes first, followed by the QR card, its caption and final confirmation. The link checkpoint protects against sending the first message again after an interruption.

### Admin coupons · Phase 1 local draft · 22 December 2026

The owner requested flexible offer rules and a redesigned Coupons section. A permanently split list and form would keep creation in sight on wide screens but leave little width for comparing offers. On phones it would push either existing offers or the form below the fold. Use a searchable list first, with Create coupon opening a dedicated editor. On wide screens show a paper offer preview alongside the fields. On narrow screens put the same review directly above the save action. Keep text and controls live, using the workspace type, paper and wine action styles. Show the actual discounted price per eligible gift, the intended customer and unambiguous IST dates before scheduling.

Keep manual controls distinct from availability. Compare a fully redeemed code, a pending last slot, a paused unlimited offer and a scheduled weekend code in [Admin browser tests](../../tests/admin-dashboard.spec.ts). Revisit the layout if operators miss creation or have to scroll repeatedly to compare the preview and settings. See [coupon management](../operations/coupon-management.md).
