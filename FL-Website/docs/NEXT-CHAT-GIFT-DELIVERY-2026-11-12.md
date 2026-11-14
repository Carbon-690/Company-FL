# Forever Link — gift preparation and delivery handoff

**12 November continuation:** The user chose email first, explicitly approved production deployment and then explicitly approved public free-gift claims. All three delivery/rollout migrations are applied, API version 18 is active, and the checked frontend is published at https://foreverlink.online. The user verified `mail.foreverlink.online` in Resend and privately saved sender/webhook settings. Email dispatch and public registered free claims are now enabled and verified through the public API. WhatsApp remains off and Razorpay remains Test Mode. An invalid-signature probe confirms the webhook recognizes a signing secret, but actual sender acceptance and a genuine signed delivery callback still need a real gift test. Continue from [current production setup/status](PRODUCTION-GIFT-DELIVERY.md) and [release evidence](GIFT-DELIVERY-RELEASE-20261112.json); the original context follows.

Prepared 12 November 2026 for a fresh chat. Continue from the user's next instruction; this handoff describes work already done and decisions discussed, not authorization to deploy or activate live payments.

## User intent and working style

The user wanted the complete gift preparation and link-delivery system working on the local server before website deployment. They confirmed the local simulation works, then asked how to make it real and what WhatsApp messages would cost. The production sequence and pricing were explained; the user has not yet selected a next implementation step or authorized deployment, live charges, or real outbound messages. QR delivery is deferred.

Use a warm, plain, candid voice. Keep work and verification proportional, preserve unrelated changes, and distinguish local code, tests, provider setup, actual external delivery, commits, pushes and deployment. The user's supplied AGENTS instructions request reading `/home/Carbon/.codex/SUBCONSCIOUS.md` once at the start of a new chat; follow applicable current instructions.

## Repository and current checkout

- Working directory: `/home/Carbon/Local_E/Codex/Company-FL/FL-Website`.
- Sole Git root: `/home/Carbon/Local_E/Codex/Company-FL`; `Digital-Artifacts/` is a tracked sibling containing the reusable product templates.
- Checked 12 November: branch `main`, HEAD `208a945` (`feat: add account and administration dashboard workspaces`), remote `git@github.com:Carbon-690/Company-FL.git`.
- The working tree contains substantial **pre-existing uncommitted** delivery, local-simulation, catalogue, storefront and dashboard work, plus untracked `../OLD-FL/`. Inspect `git status` before editing. Do not reset, overwrite, stage or commit unrelated changes. No worktree was requested.
- The local gift work described here was not committed, pushed or deployed in its implementation run. Other chats may subsequently change the tree or hosted environment; verify current state when relevant.

## Approved gift architecture

The order binds a registered, version-specific reusable product template URL. Preparation freezes validated personalization and private media, binds the release, and creates or recovers a stable Vault-backed share token. The gift URL is `registered_template_base_url#gift=<share-token>` and must preserve paths such as `/v2/`. The recipient template hydrates private content through the controlled recipient API.

An authorized release queues a separately bound gift message for each selected delivery channel. Purchasers may provide their own or a recipient's email/number; a delivery contact is **not** account ownership or financial authority. Payment messages go to the verified purchaser. Provider acceptance, confirmed delivery and gift opening are separate facts. Retrying or resending preserves the gift token and hosting deadline.

The existing implementation includes immutable destination/template/artifact bindings, per-channel status, owner contact revisions and resends with request-key deduplication, admin-recorded WhatsApp consent, ambiguous-send reconciliation, early signed-receipt buffering/replay, and cleanup of contact/evidence data with gift content. Superseded unsent revisions cannot be revived. Provider acceptance is not required for an otherwise authorized recipient to open a released gift.

Read [approved architecture](architecture/2026-11-11-gift-preparation-and-link-delivery.md), [gift link delivery details](GIFT-LINK-DELIVERY.md), [local development and verification](LOCAL-GIFT-DEVELOPMENT.md), [implementation plan](superpowers/plans/2026-11-11-gift-link-delivery.md), [payment checkout](RAZORPAY-CHECKOUT.md) and [older project handoff](NEXT-CHAT-HANDOFF.md). Treat older status claims as historical and check source/current services before acting.

## What was demonstrated locally

The isolated local Supabase stack runs the real database migrations, Auth, Vault, Storage, existing worker, product templates and recipient API. Gift emails reach the real **local Mailpit inbox**. Payment confirmation, WhatsApp transport and signed provider receipts are **simulations**; no real charge, external email or WhatsApp delivery was demonstrated.

As verified on 11 November:

- All five templates released and opened with personalized content. Paid Melody Secret and Valentine Edition used synthetic local capture; the latter used five real private uploads. Free Hold Me Close, Warm of Kiss and Promises I Made used the existing free admission path with 3/5/5 private uploads and no payments.
- The real local website checkout, recipient links, media authorization, PIN, per-channel progress, synthetic opt-in/receipts, rejected-send retry and normal backoff worked. A full local service restart preserved an existing link and inbox; repeated startup preserved process records.
- `npm run test:backend`: 91 passed. `npm run test:gifts:local`: 10 passed. The real local journey reported 10 critical checks passed; `local-gifts/capture.test.sql` passed against real local Supabase in a rollback transaction. Frontend/backend typechecks and production build passed. Desktop/mobile Chromium checks were performed. `/tmp/foreverlink-local-gifts/` and `/tmp/fl-local-free-verification.json` were temporary evidence and may no longer exist.
- A focused review of the local integration identified and helped fix repeated-startup process tracking. The earlier independent review of the original delivery implementation was interrupted; do not claim a completed independent review of that entire implementation.

Start, if needed, with `npm run gifts:local` from `FL-Website`; stop its containers with `npm run gifts:local:down`. The local website was `http://127.0.0.1:5175`, workbench `http://127.0.0.1:55400`, and inbox `http://127.0.0.1:55324`. The fixture buyer is `local.buyer@example.test` and gets its sign-in code in Mailpit. Runtime status may have changed since the last chat. See the local development doc for the HTTPS development certificate, exact checks and data preservation.

**Never deploy** `local-gifts/seed.sql`, `local-gifts/capture.sql`, the local database marker, fixture credentials or local runtime state. Synthetic local capture uses the live entitlement branch only within a separately marked local database; it is not Razorpay verification. Test Mode orders cannot be converted into real paid orders.

## Production readiness and key gaps

Read-only hosted Supabase migration metadata checked on **11 November** showed catalogue migrations through `20261111090306_admin_catalog_lifecycle` applied, while `20261112034246_gift_delivery_receipt_inbox.sql` and `20261112034324_gift_link_delivery.sql` were not listed. The existing `foreverlink-api` function was active at version 17. This is a historical snapshot, not proof of its current state or full deployed-code equivalence. Recheck migration history, function code/configuration and the target project before proposing any changes.

Existing delivery adapters in `supabase/functions/foreverlink-api/notifications.ts` are built for Resend and Meta WhatsApp Cloud API. Production still needs verified provider/domain configuration, private Edge Function secrets, signed webhooks, worker scheduling, registered real template bindings and actual external-delivery verification. See `supabase/.env.example` for names only; never print or request secrets in chat or put them in browser variables. Verify live configuration; do not assume providers are or are not already configured.

**Live paid fulfillment requires implementation, not a configuration toggle.** `payments.ts`, `fl_payment` SQL and `payments.client.ts`/`OrderCheckout.tsx` currently enforce Test Mode, and the public catalog capabilities in `handler.ts` report test-only payments with free/artifact capabilities disabled. Live support must add verified live Razorpay order/capture/webhook handling across server, ledger and UI, retain amount/currency/account and signature validation, atomically wake eligible fulfillment, prevent duplicates, and preserve the Test Mode boundary. Do not silently promote test payments, expose credentials or enable real charges.

WhatsApp needs an approved gift template and recipient opt-in. Merely entering another person's number does not establish their permission. The admin can record independently verified permission against a contact revision, but how a surprise recipient grants permission remains a product decision. Keep blocked WhatsApp independent of the email channel. Actual provider acceptance is not proof of delivery.

The previous chat recommended: establish production backend and real email delivery, prove a controlled free-gift journey, implement and verify live payment, configure WhatsApp and consent, then publicly launch. WhatsApp provider setup/template approval can proceed in parallel. That is advice, not an approved deployment plan.

## WhatsApp cost context

On 11 November, Meta's official pricing calculator showed Indian (+91) INR list rates of **₹0.115 per delivered utility message** and **₹0.8631 per delivered marketing message**, before applicable taxes and any third-party fees. One utility notification plus one utility gift message would be ₹0.23/order; if the gift message is marketing, the pair would be ₹0.9781/order. Meta determines the template category; don't assume a message to a different gift recipient qualifies as utility. The existing adapter talks directly to Meta, so a third-party automation subscription is not inherently required. Rates and conditions can change: recheck [Meta's pricing calculator](https://whatsappbusiness.com/products/platform-pricing/) before making financial decisions.

## Useful source anchors

- Delivery SQL: `supabase/migrations/20261112034246_gift_delivery_receipt_inbox.sql`, `20261112034324_gift_link_delivery.sql`.
- Worker and API: `supabase/functions/foreverlink-api/handler.ts`, `notifications.ts`, `notification-webhooks.ts`, `gifts.ts`, `validation.ts`, `payments.ts`.
- UI: `app/components/GiftDelivery.tsx`, `AdminDeliveryRecovery.tsx`, `GiftPersonalizer.tsx`, `AccountOrders.tsx`, `OrderCheckout.tsx`, `LocalGiftCheckout.tsx`.
- Local runtime: `local-gifts/` and [local instructions](LOCAL-GIFT-DEVELOPMENT.md).
- Tests: `tests/gift-delivery-messages.test.ts`, `gift-delivery-worker.test.ts`, `gift-delivery.spec.ts`, `supabase/tests/gift_link_delivery.sql`, `gift_delivery_receipts.sql`, and `local-gifts/` tests.
