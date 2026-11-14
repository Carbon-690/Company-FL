# Gift Link Delivery Implementation Plan

> **For agentic workers:** Use focused parallel implementation with one integration review. Track task completion here.

**Goal:** Prepare eligible standard gifts and deliver stable personalized links through email and WhatsApp with honest per-channel status and recoverable sends.

**Architecture:** Extend the existing Supabase worker, private jobs, artifact/Vault capabilities and provider adapters. Bind each logical delivery to immutable destination/template/artifact facts; assemble raw links only inside worker preparation. Preserve Test Mode isolation and use simulated providers for verification.

**Tech Stack:** PostgreSQL/Supabase, TypeScript Edge Functions, React, Node tests, Playwright.

**Spec:** `docs/architecture/2026-11-11-gift-preparation-and-link-delivery.md`, approved by the user on 11 November 2026.

## Global constraints

- Any purchaser-entered delivery contact is supported; delivery never grants ownership or financial access.
- Retain existing WIP in this checkout. Work in place without resetting, staging, committing or publishing unrelated changes.
- Do not send real email/WhatsApp messages or change hosted services in this implementation run.
- Preserve live payment eligibility, PIN, expiry, template binding, Vault cleanup and Test Mode isolation.
- No QR renderer, custom fulfillment, scheduled delivery or live-payment activation.
- WhatsApp dispatch requires recorded recipient opt-in. An administrator can record evidence received outside the site; purchaser input alone cannot assert recipient consent.

## Review focus

- Provider timeout or worker death after dispatch cannot trigger an automatic duplicate message.
- A verified receipt arriving before local acceptance must survive and later correlate.
- A mixed-channel outcome must not display every channel as delivered.
- A changed contact or retry cannot silently change the original logical message or disclose a payment receipt to a gift recipient.
- Released gifts must open before provider acceptance, while unpaid/test/expired/revoked gifts remain inaccessible.

## Task 1: Durable gift delivery lifecycle

**Files:** additive CLI-created migration in `supabase/migrations/`; rollback tests in `supabase/tests/gift_link_delivery.sql`.

**Interfaces:** existing `fl_production` worker actions remain available. `jobs.prepare` receives an internal `_message_template` candidate and returns `delivery.gift_url` and `delivery.message_template` for gift messages; these are response-only capabilities. Add authorized `delivery.update`, `delivery.resend`, `admin.delivery.consent`, and `admin.delivery.reconcile`. Owner order projections include `delivery_status` per channel, masked destinations and delivery revision. New message binding: `{version:'gift-link-v1',whatsapp_name?:string,whatsapp_language?:string}`. Reuse stable `fl-job-<id>` provider key.

- [x] Add rollback assertions for provider-independent availability, stable Vault recovery, destination/template snapshots, owner/admin boundaries, test isolation, resend and opt-in gates.
- [x] Add migration for worker link recovery and immutable logical sends, lifecycle status and authorized recovery actions. Preserve original contact history and send financial notices only to the purchaser.
- [x] Verify migration and rollback assertions against an isolated local database if available; clearly report any environmental limitation.

## Task 2: Versioned messages and worker integration

**Files:** `notifications.ts`, new message-template module, `handler.ts`, `validation.ts`, focused Node tests.

**Interfaces:** export `notificationTemplate(env,purpose)` returning the Task 1 binding; `sendNotification` consumes prepared delivery fields. Email gift messages contain HTML/plain text with exact stable gift URL; payment messages keep purchaser/account behavior. WhatsApp gift messages use a separate configured approved gift template and the stable gift URL. Successful job finish triggers service-only `notification.replay` to correlate early receipts.

- [x] Write and run failing tests for actual gift URL substitution, escaping, template snapshot reuse, pre-send validation, timeout fencing, worker routing and browser rejection of internal authority fields.
- [x] Implement versioned templates and approved WhatsApp variables. Integrate binding, safe generic worker errors and receipt replay without logging tokens.
- [x] Run focused sender/worker tests and backend typecheck.

## Task 3: Early receipts

**Files:** separate additive CLI-created migration; rollback tests in `supabase/tests/gift_delivery_receipts.sql`.

**Interfaces:** `fl_delivery('notification.receipt',null,payload)` durably buffers signed unmatched receipts; `fl_delivery('notification.replay',null,{channel,provider_reference})` replays once local acceptance is stored. No browser access and no lookup by destination. Existing verified receipt semantics and immutable facts remain.

- [x] Add rollback tests for early/duplicate/conflicting/out-of-order/late receipts and service-only replay.
- [x] Implement bounded receipt inbox, correlation/replay and safe cleanup. Preserve provider receipt history and never reopen hosting.
- [x] Verify focused rollback tests in the available isolated database.

## Task 4: Customer/admin journey and documentation

**Files:** `GiftPersonalizer.tsx`, `AccountOrders.tsx`, focused delivery status component/helpers, `AdminOperations.tsx`, `app/lib/backend.ts`, API/config docs and focused browser tests.

- [x] Write tests for any-contact labels, per-channel mixed outcomes, explicit resend/contact correction and admin consent/reconciliation controls.
- [x] Implement targeted UI using current styles. Keep custom-order notification behavior unchanged.
- [x] Document exact private provider configuration, migrations, pending launch prerequisites and verified local status.
- [x] Run focused desktop/mobile browser coverage, frontend/backend typechecks, production build, and one integration review.

## Execution notes

- User explicitly requested implementation after approving the architecture; proceed without a second plan-approval round.
- Current checkout contains relevant uncommitted product/dashboard work. Preserve it; no new worktree is created from an older commit that would omit those dependencies.
- Production live-payment activation and recipient WhatsApp opt-in acquisition remain outside scope. Admin evidence recording supports opt-ins collected through an existing business process; absent evidence blocks WhatsApp.

## Completion record

Local implementation and verification completed after the quota interruption. Backend 91/91; delivery UI 6/6 desktop/mobile; earlier combined checkout/delivery 36/36; frontend/backend typechecks and production build pass. All 21 migrations and five affected SQL rollback suites pass in an isolated PostgreSQL 17.11 container with explicit synthetic Supabase service stubs.

Independent integration review was interrupted by quota. Author integration review completed instead, with regression fixes for independent email configuration, superseded recipient retry/dispatch gates, and mixed-channel progress labels. No independent review completion, commit, push, deployment or real message is claimed. See `docs/GIFT-LINK-DELIVERY.md` for setup and production prerequisites.
