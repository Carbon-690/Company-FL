# Personalisation journey playground

Approved journey: Personalisation → Delivery → Payment → Success. Free gifts use **Confirm gift**. Guests encounter no login gate; account login is optional after completion.

This independent local copy is separate from the live website. Orders, prices, payment outcomes, tracking, account attachment and delivery are simulated. Files remain on the device. There are no production API integrations or deployments.

## Current experience

- Persistent brand header and three checkpoints. Valid completed steps remain revisitable before finalisation; hash routes support Back and reload.
- The selected product artwork, name and price (or Free) are always visible: alongside the form on desktop and above it on mobile. Artwork is copied locally; prices come from `samples.ts`. The content-preview feature and its actions are removed.
- Personalisation keeps template-aware names, letters/promises/dates, local photo controls, optional music/PIN and local autosave feedback. Photo rendering remains in `MemoryImage` independently of the removed preview.
- **Add delivery address** shows email and WhatsApp choices without the former introductory banner or repetitive headings. Buyers can choose either or both, with inline validation, no OTP and a manual WhatsApp expectation. These are the buyer’s own digital delivery contacts.
- Payment shows editable summaries and illustrative totals. The user can pay directly, or confirm a free gift, when required details are valid. A quiet finality note replaces the mandatory checkbox. In-progress/completed guards, locking, pending checks and failed-payment retries are retained.
- Completion shows simulated preparation/delivery states, paid sample receipts, paid guest tracking and optional account preview. Free completion creates no TransferCode or paid order-management link.
- Reviewer-only template/order/sample controls remain in the top strip. Save and exit opens a local draft landing screen; other former preview surfaces use the same product summary.

## Visual system

Warm cream #faf8f5, plum #392d35, wine #6b2d43, fine warm-gray lines and local DM Sans / DM Serif Display fonts retain the approved design. The desktop form and product summary share an open two-column frame with a persistent lower action bar. Mobile is a single column with an always-visible product summary. The original `concept.png` is historical reference; these targeted corrections supersede its paper-preview treatment.

## Local runtime and review limits

The dependency symlink is read-only. Vite’s native config loader and copy-local `.vite-cache` avoid writing into the website dependency tree. `npm run build` checks TypeScript and creates `dist`; `npm run dev` serves only 127.0.0.1:4317.

Browser-local drafts/media are a prototype convenience, not production guest-session security. Simulated payments do not validate backend payments. Account preview does not implement authentication, ownership or credential redemption. Free allowance identity and abandoned-draft policy remain production decisions.

## Verification — 14 November 2026

- TypeScript check and Vite production build passed.
- Fifteen focused Playwright check groups passed using installed Chromium at 1536 × 1024 and 390 × 844. The Browser plugin was not available, so the supplied Chromium fallback was used.
- Checked always-visible summaries and all five local artwork/illustrative-price mappings; minimal delivery and channel/email/WhatsApp validation; direct paid/free confirmation without a checkbox; finalisation locking, busy/completed guards, failed retry and pending recovery; local photo handling, reload and save/resume; account-summary reuse.
- No app console warnings/errors, framework error overlay, horizontal overflow or external-service requests were observed. Screenshots were visually reviewed against the three supplied references. Product summary replaces the paper preview; the delivery banner/headings and final-review checkbox are absent.
- The updated app was opened in the in-app browser for review. Everything remains local and simulated; no live website code, orders, databases or deployments were changed.

## Microinteractions — 14 November 2026

A separate `motion.css` adds short entrances when checkpoints change, hover/press and focus feedback, progress/checkmark transitions, delivery selection and contact-field reveals, photo replacement/reorder feedback, photo-processing indicators, local-save feedback, native accordion/dialog reveals, checkout processing feedback and a finite completion flourish. Hover movement requires a fine pointer. Navigation and checkout never wait for an animation; all payments and delivery remain simulated. No dependency was added.

The form content is keyed by route so entrances replay on navigation without remounting fields during typing. Memory images replay their reveal only when their source changes. Existing business logic and finalisation guards are unchanged. Reduced-motion preferences disable animations, transitions and validation smooth scrolling while retaining all state information and keyboard behaviour.

TypeScript/Vite build passed. Seventeen focused Chromium checks passed at desktop 1536 × 1024, mobile 390 × 844, and with reduced motion enabled. Checks covered form focus/input stability, local-save feedback, keyboard accordions, photo reorder/replacement, validation, delivery selection, checkout/pending recovery, busy/completed guards, free confirmation, responsive overflow and motion styles. No console warnings/errors or external requests were observed. Desktop/mobile screenshots were visually reviewed. The Browser plugin remains unavailable; installed Chromium supplied automated validation and the in-app browser is open for review.
