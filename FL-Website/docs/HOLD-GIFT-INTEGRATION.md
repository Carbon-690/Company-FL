# Hold Me close integration — 9 November 2026

## Current state

The website form and reusable protected-template flow are implemented. The approved database migration and API are deployed to Supabase; the checked artifact is published at `https://hold-me-close.foreverlink.online/`, with the versioned entrypoint at `/v2/`. The new database behavior passed synthetic rollback checks on the deployed schema; no fixture users/orders/files remain. A real paid order/provider send has not been exercised.

The user explicitly approved production migration/API deployment and requested the artifact on their existing custom domain. Migration `20261109181322_hold_gift` and API version 6 are live. Cloudflare production deployment `d50809c2-69e8-4ee7-a3ac-395074e34753` on existing project `hold-me-close` replaced the legacy release. All 46 public files match their manifest SHA-256 hashes and approved security headers are present. The earlier empty `fl-hold-me-close` project remains unused; no domain was moved.

The verified custom origin/base URL are configured by `20261109181838_hold_template_host`. After the user explicitly approved activation, migration `20261109182321_activate_hold_template` enabled this exact verified registry entry. Protected recipient/preview access is now active; PIN, payment/admission, dispatch/release, hosting and cleanup checks remain authoritative. The earlier activation restriction was resolved through explicit consent, without an alternative activation route.

The updated main website UI remains local; it was not published by this deployment. The other four product templates are still awaiting their own adapters and schema contracts; QR generation is not included in this first integration.

10 November frontend correction: account preview controls now recover locked/prepared state from the persisted order lifecycle and release timestamp. The earlier UI incorrectly depended on a lock timestamp absent from the real order projection, and forgot preparation after navigation/reload. Regression fixtures now match the live projection; 22 focused desktop/mobile account checks, typecheck and build pass. This is a local website fix; it does not modify saved personalization or require another backend/artifact deployment.

## Implemented flow

1. New Hold orders snapshot template/schema 2. The matching form collects sender/recipient, letter, optional finale, exactly three ordered photos and optional music. Replacements and unused-file deletion remain within the overall upload allowance. Existing schema-1 orders retain their original contract.
2. Locked inputs can be prepared into an immutable recipient payload and media manifest. The stable raw share token is encrypted in Vault, with only its hash used for lookup. Preparing an eligible admitted free/verified paid gift can release it; unpaid preparation never starts hosting.
3. A short private preview is issued separately from the public share capability. Preview does not itself release a gift or start hosting. Preview links are temporary bearer credentials for owner review and should not be shared.
4. Standard sharing opens after a provider accepts a gift-ready dispatch (or a verified signed delivery proves the send). Confirmed delivery timestamps remain separate; a later failure does not erase prior acceptance. Current release-based hosting arithmetic remains intact.
5. A recipient opens `#gift=<raw token>`. The API hashes it, checks lifecycle, verifies the optional salted PIN, and returns only the display payload plus a 15-minute-or-shorter recipient session.
6. The static template initializes after authorization. Private media is streamed through the API with a fresh epoch/lifecycle check and private/no-store responses. PIN changes, transfer, expiry and cleanup invalidate subsequent authorized reads without rotating the share URL. Already received/saved content cannot be recalled.

## Interfaces

All paths below are deployed under `/functions/v1/foreverlink-api`, with the verified Hold template registry enabled.

| Surface | Interface |
| --- | --- |
| Owner | `gifts.prepare {order_id}`, `gifts.preview {order_id}`, `gifts.link {order_id}` via the existing authenticated envelope |
| PIN management | Existing `personalizations.pin {order_id,pin:string|null}`; current owner may manage it during active hosting or retained private grace |
| Recipient open | POST `/gift/open` with `{token,pin?,template_key:"hold-me-close",template_version:2}` |
| Recipient session | POST `/gift/session` with `{session}` |
| Recipient media | GET/HEAD `/gift/media/<upload UUID>?session=<raw session>`, supporting a single Range |
| Database | Service-only `public.fl_gift(text,uuid,jsonb)`; private tables remain denied to browser roles |

Allowed artifact origins are taken from enabled verified template registry entries. CORS never substitutes for token/session authorization. PINs are verified before any private payload or media capability is returned. Durable attempt budgets are global, per client, per artifact, and per artifact/client; denial does not roll back the counter.

## Verification and concrete deployment artifacts

- 28 API tests pass, including raw-token hashing, PIN challenge/verification, epoch forwarding, sanitized output, private Range streaming, origin handling and queued generation. Existing payment guards remain tested.
- Backend and frontend TypeScript checks and production build pass.
- Focused Chromium desktop/mobile checks cover the three-photo editor, schema-1 compatibility, private preview, sharing/PIN/grace boundaries, delayed hydration, PIN retry, safe text/media, expiry, revalidation and network retry. Browser checks replace external Auth/API/media responses with explicit fixtures; they do not prove a real provider send.
- The final SQL rollback suite passes schema/version handling, idempotent preparation/token/hosting, payment and dispatch boundaries, preview, PIN races, cross-order media, transfer, expiry, cleanup, worker leases and registry-disable behavior. No persistent fixture records remain.
- Live HTTP checks pass: five catalogue products and Hold schema 2, sign-in required for owner preview, unknown token/session denied without private data, payment collection still unavailable. The activated custom origin is authorized, its CORS preflight succeeds, and unknown gift tokens remain denied. Unapproved origins remain blocked. Desktop/mobile live checks show safe missing-link and invalid-link states without page errors or horizontal overflow.
- Health advisories are clear. The existing extension-in-public/leaked-password-protection warnings remain; private deny-all tables intentionally have RLS without browser policies. Deployment did not broaden direct anonymous/authenticated RPC grants.

Migration: [20261109181322_hold_gift.sql](/home/Carbon/Local_E/Codex/Company-FL/FL-Website/supabase/migrations/20261109181322_hold_gift.sql). SHA-256: `50cb6a1fe9895d79c0b416bd6f72727dc7a82d581eb32003b15ab4a11a39e135`.

Template: [hold-me-close-v2-20261109.zip](/home/Carbon/Local_E/Codex/Company-FL/Digital-Artifacts/releases/hold-me-close-v2-20261109.zip), verified archive with 47 public files, root and `/v2/` entrypoints, no customer payloads or credentials. Manifest release identity: `371114d20a0e2f1c24c711cb6c3b83659d93fcd04a30935fc5a09b75a5804bb2`.

Rebuild the public directory with `node scripts/package-hold-artifact.mjs`. This packages source only; it does not publish it. API implementation is in [gifts.ts](/home/Carbon/Local_E/Codex/Company-FL/FL-Website/supabase/functions/foreverlink-api/gifts.ts); database behavioral checks are in [hold_gift.sql](/home/Carbon/Local_E/Codex/Company-FL/FL-Website/supabase/tests/hold_gift.sql).

## Deployed identities

1. Supabase project: `wbmymigalgpaictdhxhq`; migrations through `20261109182321_activate_hold_template`. Local filenames match the hosted migration versions; the tested Hold migration contents/hash are unchanged.
2. API: ACTIVE version 6, own Auth/capability validation and existing gateway JWT setting retained. Deployment bundle digest: `89d455c918fe3a27c52137481ee3ed3f11cfd127653995178f5f91a8033a1074`.
3. Pages: existing project `hold-me-close`, production deployment `d50809c2-69e8-4ee7-a3ac-395074e34753`, immutable deployment URL `https://d50809c2.hold-me-close.pages.dev`. Previous deployment `ce844a64-3c4e-4f63-a063-ace1acbc0d05` remains available for an authorized rollback.
4. Registry: verified origin `https://hold-me-close.foreverlink.online`, base URL `https://hold-me-close.foreverlink.online/v2/`, release identity as recorded above, `enabled=true` under explicit user consent. Activation grants no anonymous/authenticated direct RPC execution and fabricates no payment/release/delivery evidence.
5. Live activation boundaries are verified. A real eligible paid-order/provider-send acceptance remains outstanding. Publish the updated main website separately when intended.

Live payment collection and real email/WhatsApp provider setup remain outstanding. An enabled renderer is not permission to fake payment, a free admission, provider acceptance or successful delivery. Real public gift fulfillment still needs its actual prerequisites.
