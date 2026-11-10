# Digital artifact integration analysis — 9 November 2026

## Scope and conclusion

Reviewed all five static artifact projects in `/home/Carbon/Local_E/Codex/Company-FL/Digital-Artifacts`, the website personalization/account flow, the API, and effective database migrations. Read-only hosted checks confirmed the five version-1 catalogue templates, the common personalization schemas, the disabled recipient/release branches, migration history through `delivery_receipts`, and ACTIVE API version 5. No customer personalization or uploaded files were queried. No application code, hosted resources or deployments were changed. This document is analysis and a recommended direction, not an approved implementation specification.

The proposed architecture is feasible: **one Cloudflare Pages project per product, shared by all orders of that product, with private personalization fetched at runtime.** There is no need to build or deploy a separate website for each order. The largest gaps are a recipient access API, template-specific data contracts, reliable asynchronous startup, and a release contract that supports reusable static templates.

## 1. Correct the token flow

`share_token_hash` is a private database lookup value. It is neither an order ID nor something the browser can decode into one. Putting that hash in the URL and accepting it directly would make the stored hash itself a bearer credential.

Recommended flow:

1. A trusted backend generates a cryptographically random share token, for example 32 random bytes.
2. The shared URL contains the **raw token**, for example `https://<product-host>/#gift=<raw-token>`.
3. The artifact sends the raw token to a recipient API using POST.
4. The API hashes the token and looks up `artifacts.share_token_hash`.
5. The matching artifact row identifies its order. The API checks viewing eligibility, PIN and hosting, then returns only the recipient payload.
6. The artifact validates the returned template/version, maps the data into its presentation config, and starts its existing experience.

The fragment URL is a recommendation: it avoids sending the token in the initial HTTP request and works at the static root without deep-path routing. Page scripts can still read fragments, so third-party scripts and logging must be controlled. An order UUID or six-digit support reference alone must never authorize gift viewing. The recipient link, account login and ownership TransferCode are separate credentials.

**Stable URL recovery needs explicit implementation.** A random token cannot be reconstructed from its hash. To show the same URL/QR again in the current owner's dashboard, retain a server-only encrypted copy of the token or use a reviewed server-key derivation design. My recommendation is encrypted recovery with the lookup hash kept separate; never persist the complete bearer URL as ordinary public catalogue data. Encryption/key rotation and backup recovery must preserve active URLs.

Evidence: [artifact foundation](/home/Carbon/Local_E/Codex/Company-FL/FL-Website/supabase/migrations/20261107103631_essential_website_backend.sql:76).

## 2. What the five artifacts currently do

All five read `?orderId=`, but that value does not drive a backend request. They expect `window.INJECTED_CONFIG.artifact_data` to exist before their config file executes. Missing data triggers full-page reloads every three seconds, up to five times. Reloading a static Pages site cannot produce missing private data.

All dispatch `ConfigLoaded` synchronously before the following `script.js` is loaded; none subscribes to it. Melody, Promises and Hold start on `DOMContentLoaded`; Valentine and Warm attach/start logic immediately. Simply adding `fetch()` to `config.js` would introduce races.

| Artifact | Existing personalized inputs | Required integration and concrete repairs |
| --- | --- | --- |
| Melody Secret | Recipient name, proposal/confession text, Instagram username, up to two music tracks. Images, background videos, other scene text and timing are template defaults. | Explicit semantic music-track array and adapter; wait before scene startup; remove creation of audio from undefined `impactSound`/`happyAprilSound`; remove or supply the configured but absent `heartbeat.mp3`. Keep two-track behavior consistent with the intake form. |
| Valentine Edition | Both names, first-meeting/first-date/proposal dates, five gallery photos, letter, promise, bucket-list text, final message and legacy password. | Replace browser password comparison and default `"1"` with backend PIN verification. Define valid date formats/timezone and safe invalid-date handling. Hydrate duplicated couple-name placeholders. Keep fixed template wording distinct from customer fields. |
| Promises I made | Recipient name, five photos, five separate promise texts. | Represent promises and their images explicitly; preserve the current reverse DOM insertion so Promise #1 remains the first visible card. Fix `asset//mene2.jpg` versus actual `asset/Mene2.jpg`. Clear/rebuild cards once, rather than append duplicates. |
| Hold Me close | Sender/recipient names, love letter and three photos. Existing captions and character media are fixed. | Replace inconsistent `soulmates_name` with the canonical recipient field through an adapter. Define the missing final-message mapping: script reads `CONFIG.message`, but config never sets it. Remove sample real-person name fallbacks and reconcile duplicated button text. |
| Warm of Kiss | Five uploaded photos. Card copy, final message, character media and music are currently fixed. | Accept a typed photo array; current unconditional `.split()` fails on JSON arrays. Await hydration and GSAP availability before interaction. Do not silently offer personalized names/messages that this artifact does not currently render. |

Primary field evidence:

- [Melody config](/home/Carbon/Local_E/Codex/Company-FL/Digital-Artifacts/Melody%20Secret/config.js:75), [startup/audio](/home/Carbon/Local_E/Codex/Company-FL/Digital-Artifacts/Melody%20Secret/script.js:5).
- [Valentine config](/home/Carbon/Local_E/Codex/Company-FL/Digital-Artifacts/Valentine%20Edition/config.js:34), [local password](/home/Carbon/Local_E/Codex/Company-FL/Digital-Artifacts/Valentine%20Edition/script.js:35).
- [Promises config](/home/Carbon/Local_E/Codex/Company-FL/Digital-Artifacts/Promises%20I%20made/config.js:34), [card rendering](/home/Carbon/Local_E/Codex/Company-FL/Digital-Artifacts/Promises%20I%20made/script.js:2).
- [Hold config](/home/Carbon/Local_E/Codex/Company-FL/Digital-Artifacts/Hold%20Me%20close/editMe.js:76), [missing message/rendering](/home/Carbon/Local_E/Codex/Company-FL/Digital-Artifacts/Hold%20Me%20close/script.js:1).
- [Warm config](/home/Carbon/Local_E/Codex/Company-FL/Digital-Artifacts/Warm%20of%20Kiss/config.js:34), [immediate startup](/home/Carbon/Local_E/Codex/Company-FL/Digital-Artifacts/Warm%20of%20Kiss/script.js:3).

## 3. Artifact code changes shared by all products

Use a small common recipient loader plus a separate product adapter. The loader should handle DOM readiness, token parsing, a bounded fetch/retry, loading state, PIN-required state, expired/unavailable state, template-version validation and media authorization. Only then call the product's initialization function once. A retained readiness Promise is safer than a one-shot event that can fire before listeners attach.

Remove full-page reload polling and all real-person sample fallbacks from production recipient mode. If a demo is retained, use a separate explicit demo route/build with deliberate demo data. A failed live fetch must not display a sample personalized gift or initialize a broken interactive scene.

Use named typed fields rather than form-label substring searches such as `includes('upload_music')`, inconsistent name keys, or splitting URL strings by commas. Resolve media IDs to authorized media access at runtime. Never return the expected PIN or hash in `CONFIG`.

Personalization must be treated as text. Promises, Valentine, Hold and Warm currently interpolate text and/or media URLs into `innerHTML`. Replace those paths with DOM construction, `textContent` and checked URL assignments before exposing them to customer data. Validate the Instagram username and construct its destination on an approved host. Keep audio/video start tied to user gestures; delayed hydration must preserve those interactions.

Recheck availability on resume and at expiry, stop playback and clear rendered content on access loss. This is useful UI behavior; server-side checks remain the authority. Bytes a recipient has already received or saved cannot be recalled.

## 4. Backend and website changes

### A. Define real template contracts and matching customer forms

Currently all schemas accept only `recipient`, `sender`, `message`, `photos`, `music`, `videos`, `document`. The common editor cannot collect five individual promises, relationship dates or two music uploads. Promises and Warm expect five photos while their current backend limit is four. Conversely, the common form offers media that some templates never render.

Create explicit schemas per template and schema version, including required versus optional fields, dates, text limits, media slots/counts/types, and deliberate template defaults. Keep schema version, template code version and adapter version conceptually distinct. Use UUID file references as stored inputs; never save expiring signed URLs as permanent personalization.

Update `PersonalizationEditor` to select a matching form from the order's snapshotted template/schema. Collect only supported options. Preserve existing version-1 records with an explicit compatibility adapter or a reviewed migration; do not silently invent missing customer promises/dates or mutate locked content.

**Versioning defect:** the latest draft branch snapshots the product's template version but creates/validates personalization as version 1. Registering a version 2 schema alone will break version 2 draft creation. Correct the insert/validation/version mapping together before publishing new versions.

Evidence: [schema registry/validation](/home/Carbon/Local_E/Codex/Company-FL/FL-Website/supabase/migrations/20261109062855_production_lifecycle.sql:115), [draft version handling](/home/Carbon/Local_E/Codex/Company-FL/FL-Website/supabase/migrations/20261109065452_delivery_receipts.sql:78), [common editor](/home/Carbon/Local_E/Codex/Company-FL/FL-Website/app/components/PersonalizationEditor.tsx:5).

### B. Register deployed template versions

Add a trusted template-release registry containing template key, supported payload/schema and adapter versions, approved HTTPS origin/base path, immutable code release identity and active/retired state. Verify a release before it can fulfil orders. Keep historic template code available for existing snapshotted orders, for example versioned directories in each product's Pages site.

Use the registry for owner links and recipient/template matching. A client-supplied order ID, product name or origin cannot choose a different order's template. CORS is an additional browser restriction, not the authorization boundary. Never redirect a gift bearer token to an arbitrary caller-provided URL.

### C. Add generation and a static-template release mode

Under this architecture, generation is a trusted preparation step: validate locked personalization and ready order-owned uploads, create an immutable recipient payload plus ordered media manifest, bind a supported deployed template version, issue a share capability, and record completion idempotently. It does not require copying the public HTML per customer.

The existing `release_order()` requires a nonempty generated file in the private `foreverlink-artifacts` bucket. A public Pages deployment cannot satisfy that rule. Add an explicit dynamic-template mode whose release evidence is a complete validated payload, private media manifest, supported verified template release and share-token record. Retain the generated-output mode if needed for bespoke custom work. Do not fabricate a dummy HTML object to pass the old check.

Preserve verified-payment/free-admission rules, locked content, custom approval, hosting snapshots, cancellation and cleanup fencing. Keep preview, generation, readiness, public availability and delivery as separate facts. A preview must not start hosting, produce purchaser review eligibility or publish the gift. Payments remain deferred and may not be bypassed to release paid gifts during integration tests.

Evidence: [release contract](/home/Carbon/Local_E/Codex/Company-FL/FL-Website/supabase/migrations/20261109062855_production_lifecycle.sql:183).

### D. Add a recipient API and backend PIN verification

Proposed conceptual actions are `gift.open` (raw token and optional PIN), `gift.session`/refresh and protected recipient media reads. These names are suggestions, not existing APIs. A recipient needs no customer account. Keep the service role exclusively in backend code and private tables/RPCs closed to browsers.

Look up the hash server-side, enforce the selected readiness/dispatch gate, release state, expiry, deletion state and cleanup fence. Verify the supplied PIN against its existing salted PBKDF2 hash; do not hash it with a new random salt and compare strings. Apply durable attempt limits/backoff before expensive verification and avoid leaking private data through errors.

After successful authorization, return a short-lived recipient session bound to artifact, current `access_epoch`, template version and hosting deadline, plus the allowlisted display payload. Return no account contacts, payment history, owner records, internal authority or PIN hashes. Existing `personalizations.get` and `uploads.read` are owner-management endpoints and should retain their current boundaries.

The current handler treats Authorization bearers as Supabase Auth tokens. Route recipient sessions through a distinct recipient path or token mechanism before that account-auth logic; otherwise valid recipient sessions will fail user validation.

Evidence: [API allowlist](/home/Carbon/Local_E/Codex/Company-FL/FL-Website/supabase/functions/foreverlink-api/validation.ts:7), [authentication flow](/home/Carbon/Local_E/Codex/Company-FL/FL-Website/supabase/functions/foreverlink-api/handler.ts:97), [disabled gift access](/home/Carbon/Local_E/Codex/Company-FL/FL-Website/supabase/migrations/20261109065452_delivery_receipts.sql:273).

### E. Enforce media access and revocation

Only media in the released artifact's manifest may be served. Bind access to that artifact/session, recheck current epoch and hosting state, and support audio/video range requests. Private uploads remain private; public template illustrations may remain in Pages assets.

The existing owner storage helper signs reads for 60 seconds. Short signed URLs are a simpler option with residual access/cache behavior; they do not establish immediate revocation after a PIN change. For the existing immediate-access-control requirement, recommend a media gateway that checks each new request, streams private storage, and returns appropriate private/no-store headers rather than redirecting to reusable storage URLs. Account for CORS, Range/206 responses, request/egress costs and playback renewal. Browser media tags cannot attach arbitrary Authorization headers: use appropriately scoped opaque media capabilities validated by the gateway, or authenticated fetching where practical; do not assume `<img>`/`<audio>` sends the account bearer.

Supabase documents that signed URLs remain valid despite Auth key changes, and Smart CDN caching can outlive signed-token expiry. A bare `expiresIn` value is therefore insufficient evidence for strict cutoff. See [private Storage delivery](https://supabase.com/docs/guides/storage/serving/downloads) and [Smart CDN caching](https://supabase.com/docs/guides/storage/cdn/smart-cdn). The current account is recorded as Free; the Smart CDN caveat applies if that capability is enabled later as well.

PIN changes and transfers already increment `access_epoch`, but no recipient code checks it yet. Preserve the share URL/QR while invalidating old sessions. At expiry, deny viewing even during the paid private grace period and before cleanup completes. Cleanup must also invalidate sessions and remove encrypted share-token recovery data and any new private generation records.

Evidence: [current signed reads](/home/Carbon/Local_E/Codex/Company-FL/FL-Website/supabase/functions/foreverlink-api/storage.ts:21), [PIN epoch change](/home/Carbon/Local_E/Codex/Company-FL/FL-Website/supabase/migrations/20261109065452_delivery_receipts.sql:92), [stable URL policy](/home/Carbon/Local_E/Codex/Company-FL/FL-Website/docs/product/WEBSITE-CONCEPT.md:714), [transfer policy](/home/Carbon/Local_E/Codex/Company-FL/FL-Website/docs/product/WEBSITE-CONCEPT.md:759).

### F. Connect owner access and sharing

Add authorized open/copy-share-link/QR controls and current-owner PIN controls. `AccountOrders` currently renders a link only when `artifact_url` exists, while the latest projection returns `artifact_available`. These must be connected through the new authorized link-recovery action. Keep recipient access separate from dashboard ownership/history.

Existing notifications link to `/account`. Any gift-ready message that carries an actual share URL/QR needs authorized stable-link retrieval as well; do not give notification workers access through unrestricted public order IDs. Custom No Notification remains valid and does not prevent released access.

Evidence: [account link](/home/Carbon/Local_E/Codex/Company-FL/FL-Website/app/components/AccountOrders.tsx:91), [current projection](/home/Carbon/Local_E/Codex/Company-FL/FL-Website/supabase/migrations/20261109062855_production_lifecycle.sql:237), [notification links](/home/Carbon/Local_E/Codex/Company-FL/FL-Website/supabase/functions/foreverlink-api/notifications.ts:14).

## 5. Reconcile access timing before implementation

The retained concept says standard gifts unlock on the first provider-accepted gift-ready dispatch and hosting starts at internal Ready. Current implementation starts hosting at `released_at` and gates standard dashboard artifact availability on `delivered_at`; the latest receipt code sets that only on confirmed signed provider delivery. These are different events. Later approved implementation decisions may supersede the retained concept, so this review does not silently select one.

Define one authoritative recipient-availability predicate shared by dashboard, recipient payload, media and notifications. Keep provider acceptance and confirmed delivery as independent facts; a payment-confirmation notification must never unlock a gift. Custom gifts retain access after approved admin release regardless of notification choice/outcome. Preserve other deferred custom update and reminder policies.

Evidence: [concept timing](/home/Carbon/Local_E/Codex/Company-FL/FL-Website/docs/product/WEBSITE-CONCEPT.md:637), [implemented availability](/home/Carbon/Local_E/Codex/Company-FL/FL-Website/supabase/migrations/20261109062855_production_lifecycle.sql:246), [receipt processing](/home/Carbon/Local_E/Codex/Company-FL/FL-Website/supabase/migrations/20261109065452_delivery_receipts.sql:470).

## 6. Cloudflare deployment shape

Keep the requested one-Pages-project-per-product architecture. A static root with fragment token can use the supplied plain HTML/CSS/JS; no framework rewrite or Pages Function is required for hydration itself. Each project needs an approved production hostname, reproducible asset bundle and versioned template code. Keep private data and credentials out of all public deploy files and source maps.

Configure the exact five artifact origins/custom domains in API CORS. Set static security headers through `_headers`: a deliberate CSP, `Referrer-Policy: no-referrer`, `X-Content-Type-Options: nosniff`, appropriate frame policy and `X-Robots-Tag: noindex, nofollow`. CSP must account for existing GSAP/fonts/audio and inline code; self-host/pin dependencies where appropriate. Personalized JSON/media gateway headers must be set by their backend, not assumed to inherit the Pages header file. See [Pages headers](https://developers.cloudflare.com/pages/configuration/headers/).

Cache shared template assets by version; do not cache private recipient responses or put personalization into a service-worker cache. The root fragment approach also avoids relying on implicit SPA fallback. If path-based token links are chosen instead, define/test routing deliberately: [Pages route behavior](https://developers.cloudflare.com/pages/configuration/serving-pages/).

## 7. Suggested implementation sequence and acceptance checks

1. Reconcile access timing and define versioned template contracts, including old version-1 compatibility and the draft-version repair.
2. Implement trusted template registration, dynamic generation/release evidence, token issue/recovery, recipient PIN/session and media boundaries.
3. Integrate **Hold Me close** first: it exercises text, ordered photos and music interaction with a relatively small script. Add its matching website form, owner preview and share/QR controls.
4. Reuse the loader/API for Promises, Warm, Melody and Valentine, with explicit product adapters and forms. Valentine adds the most date/PIN presentation work.
5. Publish verified template versions and complete production domain/CORS configuration; test real order release only after required payment/provider integrations are available.

Focused acceptance coverage:

- Valid/invalid/unknown raw tokens; stored hash, UUID and support reference cannot open a gift; wrong product/version fails safely.
- Missing/wrong/correct PIN; attempt limits; no payload/media before unlock; PIN change/removal invalidates old sessions without changing URL.
- Release/dispatch/confirmed-delivery rules and custom No Notification; previews do not publish or start hosting; payment notices never unlock.
- Cross-order media denied; arbitrary filenames/paths denied; range playback, session refresh and cache behavior checked.
- Expiry before cleanup and paid grace deny viewing; cleanup fence/deletion deny access; transfer retains URL and removes prior management access.
- Version-2 draft creation, old locked version-1 records, five-photo contracts, two-track Melody and promise-photo ordering.
- Literal hostile text remains text; API timeout/reload/resume states; mobile audio gestures and focused desktop/mobile interaction checks per artifact.

No runtime tests/builds were run for this read-only analysis. Deployment correctness, live provider delivery and real browser interaction remain implementation acceptance work.
