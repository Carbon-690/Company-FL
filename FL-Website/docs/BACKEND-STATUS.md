# Forever Link backend — 9 November 2026

**12 November gift-delivery rollout:** With explicit user approval, applied the three gift-delivery/rollout migrations, deployed `foreverlink-api` version 18, and published the checked frontend to https://foreverlink.online. Production CORS and hosted rollback assertions pass. Email dispatch and public registered free-gift claims are enabled following explicit user approval; WhatsApp remains off and Razorpay remains Test Mode. Actual provider acceptance and signed delivery confirmation await a real gift test. No real message or live charge occurred. See [production setup and current status](PRODUCTION-GIFT-DELIVERY.md).


**11 November gift delivery update:** Local implementation now supports stable gift-link email/WhatsApp templates, per-channel status, authorized contact corrections/resends, recorded recipient opt-in, provider reconciliation and buffered early receipts. Test Mode isolation remains. Local checks and remaining production prerequisites are recorded in [Gift link delivery](GIFT-LINK-DELIVERY.md). No hosted changes or real sends were performed.


**11 November admin catalogue update:** Applied `20261111090306_admin_catalog_lifecycle.sql` to the existing Supabase project and deployed `foreverlink-api` version 17 with its existing authentication configuration. Admins can create draft listings from active supported v2 templates, finish images/content in the existing editor, and publish them. Removal archives listings, prevents new orders and preserves existing orders, personalization and delivered gifts. Verification passed: 36 affected desktop/mobile browser checks, 28 focused API checks, both TypeScript checks and the production build. Lifecycle assertions passed in local PostgreSQL and a hosted transaction that rolled back all synthetic data; the existing five products and eleven orders remained intact. Frontend changes remain local; this change did not publish the public website.

**10 November update:** Product-aware schema-2 forms, private generation and recipient adapters now cover all five templates. The additive product/payment migrations are applied to the existing database and API version 7 is active. The user privately configured Razorpay Test Mode; the hosted API reports checkout enabled. One captured test payment and three accepted signed webhook events are recorded, with zero real gift/hosting entitlements on test orders. Genuine interrupted/failed/dismissed recovery acceptance remains pending. Artifact publication/activation and the current release boundaries are recorded in [the current handoff](NEXT-CHAT-HANDOFF.md); the sections below retain the previous point-in-time record. See [Razorpay setup and acceptance](RAZORPAY-CHECKOUT.md).

Hold Me close integration is deployed and activated under explicit user consent: the migrations, API version 6 and artifact at `https://hold-me-close.foreverlink.online/` are live. Token/PIN, release/payment and hosting checks remain in force. The updated main website UI remains local. See [Hold integration deployment and activation status](HOLD-GIFT-INTEGRATION.md).

This implementation extends the existing Supabase project `wbmymigalgpaictdhxhq` and the existing React website. It implements the approved surrounding product, account and operational flows. Payment collection and the real digital artifact/template codebases remain deferred. A saved draft, accepted quote or successful check does not represent a purchase, created gift, release or delivery.

## Implementation and release status

| Item | Status |
| --- | --- |
| Application source | Implemented locally on `feat/foreverlink-backend`; focused verification passed on 9 November 2026. |
| Database migrations | Production migrations through `20261109182321_activate_hold_template` applied to `wbmymigalgpaictdhxhq`; local filenames match hosted migration versions. |
| Edge Function | `foreverlink-api` version 6 is ACTIVE. Own Auth/capability validation; gateway JWT verification remains off as before. |
| Frontend hosting | Not deployed by these source changes. |
| Commit/push | No commit or push performed. |
| Live notification providers | Require private configuration and real acceptance verification; source alone is not evidence of delivery. |

Existing data preserved: 3 Auth users/profiles, 1 order, 1 enabled administrator. No sample orders, contacts, reviews or files imported. Hosted tests used rollback-only synthetic fixtures; no test Auth users remain.

## Connected website behavior

- Published catalogue content, prices, artwork references, feature badges, detail steps and hosting defaults come from the database. Existing product IDs remain unchanged. Prices are integer INR paise; zero means free.
- Auth UUID and verified Auth email identify the account. Customers select a case-insensitively unique lowercase username. Generated customer labels are retired; WhatsApp is an optional normalized contact, never verified identity or ownership evidence.
- Signed-in customers can save an order draft, edit shared versioned personalization, upload private order-bound files and lock reviewed content. Paid collection and real gift creation remain unavailable. The order retains product title, template version, price and hosting snapshots.
- Orders use internal UUIDs and unique six-digit support references. References grant no private access. Progress and hosting activity are separate; ready, released, provider acceptance and confirmed delivery remain separate facts.
- Custom intake records a brief and terms acceptance before an order exists. Admins quote scope, revision terms, hosting and price. Customers accept the exact displayed quote revision and record design approval. Quotes are not payments. Notification choice distinguishes undecided from explicit No Notification. Real artifact attachment/release remains gated on a private renderer integration.
- Only an original purchaser of a released paid gift can review it. Free claims and current ownership alone do not qualify. Product reviews appear on their corresponding page; only featured records appear on the homepage. Custom reviews use the same table and a public `Custom order` label. Reviews publish immediately; customers delete/repost rather than edit. Reposted reviews start unfeatured. No sample reviews are customer evidence.
- Existing admins can appoint verified accounts. Membership is append-only: there is no peer-removal or peer-disable action. Sensitive admin changes are audited.
- The account and admin pages expose authorized records, personalization, review controls, custom progress, support status, catalogue editing, admin appointment and operational job visibility. Support intake persists only after the customer submits it.

## Hosting, retention and work queues

The user's “realise” instruction is interpreted as **release**. Hosting begins at release. Paid gifts use the calendar months snapshotted from the product or custom quote; every free gift receives exactly 24 hours. Catalogue edits do not rewrite existing entitlements.

Public gift access stops at expiry, independently of cleanup success. Paid content has seven days of private grace after expiry; free content has no extra grace. Abandoned drafts are eligible for cleanup after 30 days; cancellation makes content eligible for cleanup. Submitted work awaiting integrations is preserved rather than falsely completed.

The private worker is scheduled every five minutes through PostgreSQL Cron/HTTP. Each invocation generates a random credential, encrypts it in Vault and stores its hash. It expires after two minutes and is consumed atomically once. An optional separately configured worker secret is an additional authorization route. Jobs use atomic claiming, leases, bounded retry/backoff and attempt records. Cleanup establishes an order-level fence, waits out signed upload capabilities, deletes referenced Storage objects, then clears payloads and records `content_deleted_at`. Database snapshots cannot restore deleted Storage objects.

Email and approved-template WhatsApp notification adapters use private provider configuration. API acceptance records `accepted_at` and provider reference. Only a matching signed Resend/WhatsApp delivery receipt establishes `delivered_at` and delivered progress. Payment-notification receipts never mark the gift delivered. Receipt identity/facts are deduplicated; late receipts retain history without reopening hosting. Ambiguous sends require operator reconciliation and cannot be blindly retried.

Supabase owns the non-relocatable `pg_net` extension and its internal queue ACLs; attempted revokes by the project `postgres` role could not change those platform grants. The `net` schema was verified inaccessible through the public Data API. Keep it unexposed; never add a public RPC/view exposing queue rows or headers. One-use short-lived worker credentials limit queued authentication. The extension-in-public metadata advisory remains; its functions are in `net`, not `public`. Private application tables intentionally have deny-all RLS/no browser grants and service-only RPCs. The pre-existing leaked-password-protection advisory remains; this website currently uses Google/email OTP.

## Configuration and recovery

See [API.md](../supabase/API.md) for exact actions/configuration and [README.md](../supabase/README.md) for setup, recovery and account deletion. Configure the actual frontend origin in CORS, Auth redirects and `FL_PUBLIC_SITE_URL` before publishing the website. The public site URL in notifications links to authenticated account status, not an unprotected permanent artifact URL.

Migrations preserve existing Auth users and real records and retain private pre-migration snapshots for short-term recovery. These are not a substitute for database and Storage backups. Snapshot retention is 30 days; use reviewed forward migrations or an operator-managed restore rather than resetting the live database. Waitlist programmes remain inactive. Guest ordering, free artifact creation and recipient rendering cannot open before the deferred integrations are ready.

## Verification record

- 17 focused API tests pass; frontend/backend TypeScript checks and production build pass.
- Hosted rollback suites `production_community.sql`, `production_lifecycle.sql`, `production_operations.sql` and `production_delivery.sql` pass. They exercise grants, purchaser/owner boundaries, username uniqueness, immutable reviews, admin membership, snapshots, request idempotency, transfer consumption, daily reservation limits, leases, cleanup fences, one-use worker credentials and receipt deduplication/timing. Locking protocols were reviewed; no live load/stress test was performed.
- Live HTTP smoke checks pass: 5 catalogue products with stable IDs and database copy, empty real review records, sign-in/private RPC denial, spoofed actors/session rejection, payments unavailable, network internals excluded from the Data API.
- Controlled scheduled-worker request 3 returned HTTP 200 without timeout. No real notification/artifact job was processed in that check.
- Desktop 1440px/mobile 390px browser checks pass against live public catalogue and sign-in gate, with no page errors or horizontal overflow. Mocked private-browser checks pass for username save, personalization save/lock, catalogue paise editing and admin operations. Mocked checks do not prove a real customer session or provider send; no customer data was written.
- Health advisory check is clear. Security advisories above are recorded with their actual limits rather than reported as all-clear.

## Remaining go-live configuration

Payment collection/verification/renewals and four product recipient adapters remain outstanding. Hold Me close schema-2 generation/recipient code is deployed and its verified registry is enabled. Guest ordering stays closed; secure capabilities remain behind the service boundary.

Frontend publishing has not been performed. Publish the checked website build through the intended host and configure its exact CORS/Auth redirect origins. The live Resend and WhatsApp receipt endpoints currently return `503 NOT_CONFIGURED` as expected. Transactional sender credentials, an approved WhatsApp template, public account URL and signed receipt webhook registrations must be configured and verified before notification jobs are enabled. No actual provider message was sent in this implementation.

The connected organization is on the Free plan (verified). Independent database/Storage backups and a real restore drill are not configured or proven through the available connection; private migration snapshots are only a short-term recovery aid. Supabase recommends off-site exports for Free projects, and database backups do not include Storage object bytes: [backup documentation](https://supabase.com/docs/guides/platform/backups). The runbook documents the operator procedure; production launch needs an actual backup destination/credentials or suitable managed backup configuration. No paid plan or external account was provisioned.

## API deployment update

API version 6 is deployed under the user's explicit production approval. It includes the tested draft-PIN correction and Hold recipient/owner/worker routes. The custom-domain template is published, verified and activated following the user's separate explicit activation consent. Live CORS and denied invalid-capability checks pass; no alternative activation path was used.
