# Hold Me close Integration Implementation Plan

> **For agentic workers:** Implement independent database, recipient-template and website tasks against the interfaces below; integrate and review the protected flow before expanding to other products.

**Goal:** Connect real Hold Me close personalization to a protected reusable static gift template.

**Architecture:** Cloudflare Pages serves a public, versioned template shell. Supabase owns frozen personalization, token issuance/recovery, recipient PIN/session validation and media authorization. Existing payment and release safeguards remain authoritative.

**Tech Stack:** Existing React/TypeScript website, Supabase SQL/Edge API, static HTML/CSS/JavaScript and Playwright.

**Spec:** `docs/architecture/2026-11-09-digital-artifact-integration-analysis.md`, approved in chat.

## Global constraints

- Work in the supplied two workspaces; preserve unrelated uncommitted cleanup and existing product IDs.
- Hold Me close first; other templates remain unavailable until their own adapters/contracts are implemented and checked.
- Use raw random gift token in URL fragment; lookup hash stays private. Store recoverable tokens through private encrypted Vault storage.
- Recipient access is separate from account authentication and TransferCodes. Service-only database authority never reaches the browser.
- A standard gift becomes viewable after provider acceptance of a gift-ready dispatch; signed delivery receipts remain separate facts. Keep the current release-based hosting clock; do not silently redefine delivery history.
- Use template schema 2 for new Hold orders: recipient, sender, message (letter), optional final_message, exactly three ordered photos at lock, optional single music file. Preserve old schema-1 orders.
- Session/media requests check epoch, release, expiry and cleanup fence. URL remains stable across PIN changes and transfers.
- No payment bypass, fake provider delivery, permanent fixture customers or unrequested messages. Publish only reviewed real template code, with no customer data.
- Implementation is authorized; proceed through testing without a second plan approval. No commit/push is required.

## Review focus

- Hash/UUID/reference alone and wrong PIN cannot authorize private payload/media.
- Epoch/expiry/deletion changes invalidate sessions and subsequent media reads.
- Concurrent generation and repeated release preserve token, snapshot and hosting dates.
- Version-2 draft creation, exact photo count and upload order match the website and template.
- Missing/late network responses never expose sample people or initialize interactions before hydration.

## Shared interfaces

- Public API routes under `/foreverlink-api/gift`: POST `/open` `{token,pin?,template_key:'hold-me-close',template_version:2}`; POST `/session` `{session}`; GET `/media/<upload_uuid>?session=<raw-session>`.
- Open/session response envelope: `{data:{session,expires_at,preview,template_key,template_version,payload:{recipient,sender,message,final_message?,photos:[{id,url}],music:{id,url}|null}}}`. Initial PIN challenge: `{data:{pin_required:true}}`; no payload/session returned before PIN verification.
- Account actions: `gifts.prepare {order_id}`, `gifts.preview {order_id}`, `gifts.link {order_id}`, and existing `personalizations.pin`.
- Prepare returns readiness and generation facts; paid production release still requires verified payment and successful gift-ready dispatch. Preview uses an explicitly private owner session, never a public share capability, and never starts hosting.
- Preview/link return `{url,expires_at?,preview?}`. Deployment URL comes only from an enabled template registry entry. New metadata on `personalizations.get`: `template_key`, `template_version`, plus existing personalization/uploads.
- Service-only RPC `fl_gift(p_action,p_actor,p_payload)` is the new database boundary; exact internal actions are recorded with the migration and tests before API integration.

### Task 1: Database contract and lifecycle

- [x] Write rollback-only SQL tests for new schema/version, token/release, PIN/session epoch and cross-order media boundaries; demonstrate failure against the old schema.
- [x] Add an additive migration for template registry, encrypted stable token recovery, frozen payload/media, short recipient sessions, durable attempt limits, preparation/preview/link and recipient authorization.
- [x] Integrate schema-2 creation/validation and metadata without weakening existing grants or other template contracts.
- [x] Verify with actual PostgreSQL/Supabase rollback checks and keep all fixtures rolled back.

### Task 2: Recipient Edge API

- [x] Add failing API tests for raw-token lookup/PIN challenge and verification, private projection, sessions/media Range and revocation failures.
- [x] Implement isolated gift route handler, server PIN verification, RPC dispatch and private streaming media.
- [x] Add authenticated owner actions and preserve all existing payment guards.
- [x] Run focused API tests and backend typecheck.

### Task 3: Hold Me close artifact

- [x] Add browser checks for missing token, delayed hydration, PIN retry, safe text/media and expired access.
- [x] Replace reload injection with an async loader and explicit initialization; preserve existing animation/assets and fix missing message/unsafe interpolation.
- [x] Add static security headers and runtime API config; no embedded secret or live customer data.
- [x] Verify desktop/mobile start, letter, cards and access-loss behavior.

### Task 4: Website personalization and owner controls

- [x] Add focused checks for Hold schema-2 fields, exactly three ordered image slots, optional music and final message.
- [x] Add prepare/preview/open/share controls, with honest preview/publication/payment status.
- [x] Typecheck/build and run the affected browser flows.

### Task 5: Integration and delivery

- [x] Review combined permissions/lifecycle and address actionable integration findings.
- [x] Deploy additive backend/template changes only after checks; verify production origins and invalid-token behavior.
- [x] Enable the verified Hold template registry after explicit access-activation consent requested by automatic approval review.
- [x] Record implemented and remaining states, distinguishing local checks, backend deployment, Pages publication and real paid fulfillment.

## Execution notes

- Browser plugin is not available; use the installed Playwright/Chromium for focused rendered checks.
- Existing checkout is a copied workspace with uncommitted documentation reorganization; work in place rather than transferring or discarding that state.
- Access timing ruling: use the retained first-provider-acceptance viewing policy, keep confirmed delivery receipt timestamps intact, and retain the current release-based hosting clock. This avoids holding recipient access until a delivery callback while preserving current entitlement calculations.

- Delivery status: production migration, API version 6 and artifact deployment completed after explicit user approval. The verified custom-domain registry was then activated under separate explicit user consent, with live access-boundary checks. No alternate activation was attempted. See `docs/HOLD-GIFT-INTEGRATION.md`.
