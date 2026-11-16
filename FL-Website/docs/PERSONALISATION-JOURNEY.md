# Production personalisation journey

## Status — 14 November 2026

The user explicitly approved production publication on 14 November 2026. The migration is applied as `20261114124805`, `foreverlink-api` version **36** is active with its previous JWT-gateway setting preserved, and Cloudflare Pages deployment `5094ed3d-c9d1-497f-985f-ae54dcae6805` serves **https://foreverlink.online**. Public desktop/mobile checks passed for all five gifts. All 144 served public asset files match the approved package; the remaining package file is the Pages routing configuration. No real purchase or outbound message was performed. Release evidence: [PERSONALISATION-RELEASE-20261114.json](PERSONALISATION-RELEASE-20261114.json).

The approved playground is implemented at `/personalise/:slug`: Personalisation → Delivery → Payment / Confirm gift → Success. The selected product summary uses catalogue artwork and server prices. All five version-2 templates retain their individual text, date, photo and music fields. Sample controls and simulated customer outcomes are excluded.

Unsubmitted words and selected files are saved in IndexedDB on the current device; PINs are excluded. Final confirmation creates or reuses the order, uploads the selected private files, saves and locks personalization, then enters the existing Razorpay or free-gift fulfillment flow. Saved remote orders can resume after reload, including failed and pending payment recovery. Completion displays server-confirmed preparation, gift access, delivery and captured-payment receipt data.

## Identity and private access

Paid guests receive one random 256-bit capability per journey/order. The browser sends it through `x-fl-guest-token`; the Edge API hashes it before database calls. The database stores only the hash. An order identifier, contact address or price is never authority to access an order.

The private order-management link uses a URL fragment, `/personalise/:slug#manage=<order-id>&key=<capability>`. It is a bearer credential, separate from the recipient's `#gift=` link and account ownership-transfer codes. Treat the whole private link as confidential. The page removes its fragment after loading it and sends no referrer.

The Edge API validates any account session and allows a narrow set of guest-capability actions. SQL independently checks the exact order capability. Guests gain no account listing, admin, free allowance, transfer or post-release PIN-management authority. Private uploaded-media reads use short-lived signed URLs. Gift-content preview remains available only to verified account owners, matching the playground's removal of content-preview controls.

Free confirmation requires a verified permanent account. Existing India-date allowance reservations and the operational free-claim switch remain authoritative. Paid guests have null account ownership and a null payment payer until account attachment.

After a guest signs in, `checkout.claim` requires both the verified identity and the existing guest capability. The transaction attaches purchaser/current ownership, binds null-payer purchase payments to that purchaser, records the ownership event and revokes the guest hash. Reusing the old capability cannot reopen the order. Account recipients who acquire a transferred gift retain content access through the account flow but cannot inspect the original purchaser's checkout receipts or payment identifiers.

## API contracts

All actions use the existing JSON API envelope `{ action, payload }`. Guest commands require the per-order header above. The browser cannot supply internal `_guest_hash`, actor, provider-mode or account-binding fields.

| Action | Payload | Result / guard |
| --- | --- | --- |
| `checkout.create` | `product_id`, stable `request_key`, optional `delivery` and supported initial text | Existing idempotent order draft; guest admission is paid-only. No payment or hosting starts. |
| `checkout.resume` | `order_id` | Authorized purchaser/current owner or guest receives `order`, `personalization`, `uploads`, `payment`. `order.role` is `guest` for unclaimed guests. Content cleanup returns no personalization/media while preserving the available purchase receipt. |
| `checkout.status` | `order_id` | Purchaser or guest receives the safe order summary; ownership transfer does not grant recipient financial access. |
| `checkout.delivery` | `order_id`, nonempty `delivery`, optional `request_key` | Updates delivery only while the checkout is unlocked/unpaid; uses the existing delivery revision/audit flow. |
| `personalizations.get/update/lock` | Existing order, template data/schema and optional PIN contracts | Saves validated text and ready order-owned upload references; lock is idempotent and finalizes content before payment. |
| `uploads.prepare/complete/read/delete` | Existing upload metadata/identifier contracts | Exact order access, media allowances, supported file signatures and ready-file checks remain enforced. `uploads.read` returns `{ signed_url, expires_in: 60 }`. |
| `payments.begin/status/verify` | Existing order/purpose and Razorpay callback contracts | Existing server-priced, mode/account-bound ledger and provider verification; guest capability is retained through setup/attachment/recovery. |
| `gifts.prepare/link` | `order_id` | Existing immutable renderer/release requirements; no public recipient link before entitlement and release. |
| `delivery.update/resend` | Existing contact/channel and request-key contracts | Existing ownership, revision, ambiguous-send and manual WhatsApp duplicate-send protections also cover paid guests. |
| `checkout.claim` | `order_id`, verified account session and guest header | `{ claimed: true, order }`; atomically attaches ownership and payment history, then revokes guest access. |

`checkout.resume` reads persisted payment facts; it does not contact Razorpay. Use `payments.status` for explicit pending-payment reconciliation. Receipts are shown only from a captured payment and its order. Guest receipts are available on the completion page; account payment-confirmation emails are queued only for a registered purchaser. Gift-ready delivery uses the buyer's selected contacts. WhatsApp remains the existing manual operator flow, with its own sent status.

## Database and deployment preflight

Migration: `supabase/migrations/20261114124805_personalisation_guest_journey.sql`.

This migration adds private guest authorization/projection helpers and a checkout wrapper, and surgically extends the existing lifecycle/payment/gift/delivery functions. Each expected source fragment has an exact occurrence-count assertion; unexpected upstream definitions abort migration application. It adds no public table access and preserves the service-only RPC grants, existing RLS, mode isolation, provider setup leases, release evidence, upload ownership and cleanup controls. Explicit false-returning capability checks also prevent SQL NULL comparisons from bypassing a missing-token denial.

Read-only preflight against project `wbmymigalgpaictdhxhq` on 14 November 2026 verified all **15 function-fragment guards** against hosted `pg_get_functiondef` output; every count matched. Required order, payment and upload columns exist, including nullable guest account/payer fields. RLS is enabled on the seven inspected order/content/payment/delivery tables. `fl_production`, `fl_payment` and `fl_gift` are executable by `service_role` and not by `anon` or `authenticated`. Prerequisite migrations `20261112150809`, `20261113075611` and `20261114073756` are recorded. The guest migration/helper were absent during preflight and have since been applied. The local migration filename now matches the hosted timestamp; the reviewed SQL contents are unchanged. No customer rows or private service settings were queried.

Release order: apply the reviewed migration, deploy the matching API while preserving its JWT-gateway configuration and existing private settings, then publish the checked frontend. Verify the public catalogue advertises guest checkout only with the migrated database and configured payments. Public smoke checks should avoid creating orders, votes, real payments or outbound messages merely to test rendering. Any controlled real payment/delivery acceptance is a separately recorded action.

## Verification

- Final complete backend suite: 122 tests passed, including the new guest authorization tests.
- Final guest/payment API run: 41 tests passed; backend typecheck and scoped diff checks passed.
- Independent focused review: financial privacy, guest-preview and receipt-retention findings were fixed; the final review reported no remaining findings.
- Real isolated Postgres transaction: create/retry, missing/wrong capabilities, unrelated verified accounts, upload ownership, delivery revisions, finalization, payment setup/retry, unpaid preparation, captured-ledger release, gift access, account claim/token revocation, transferred-owner financial isolation, receipt retention, manual WhatsApp duplicate-send prevention, service-only privileges and Test Mode isolation passed and rolled back.

- Frontend: 34 new journey checks passed in one desktop/mobile run; 12 targeted account/editor checks and 2 paused-free checks passed. Browser plugin was unavailable, so the installed Chromium and repository Playwright runner were used. Coverage includes all templates, photo/music bytes and ordering across reload, PIN exclusion, paid/free confirmation, pending and lost-response recovery, dismissed-payment retries, tracking reloads, failed-storage-read preservation and reduced motion. Screenshots were inspected on desktop/mobile.
- Frontend and backend typechecks, production Pages build/package and final diff whitespace check passed. The package contains 145 public files, SPA fallback and no server/local-fixture sources. Website package: `/tmp/foreverlink-personalisation-20261114-final.zip`; release identity: `b378905b347e5cb3491e9bdd395f2f81157f1afd5e4ee27a346fbebb056dd02f`. API bundle: `/tmp/foreverlink-personalisation-api-20261114.json`.

The frontend tests replace external service boundaries. The Postgres test uses synthetic provider facts in a disposable local transaction. These checks do not verify a real Razorpay charge or send a real email/WhatsApp message. Post-publication checks passed: ten product/template/viewport checks and saved-draft → delivery → payment-review interactions at 1536 × 1024 and 390 × 844, with no runtime/console errors or horizontal overflow. The public checks allowed only catalogue/review API reads and stopped before confirmation/payment. No mutation was attempted. Public API checks confirmed guest checkout, live payments and registered free claims are enabled, unknown guest access is denied, account access requires sign-in, and CORS allows the production origin. Service-only RPC grants and missing-capability denial were rechecked. Supabase advisors still report the existing pg_net/public-schema and leaked-password-protection warnings; this release does not change those configurations.

To reproduce the exact isolated transaction while the new guest migration is not applied locally:

```sh
python3 - <<'PY'
from pathlib import Path
import subprocess

# The existing disposable fixture stack lacks the production live-payment
# prerequisite. Include it inside this transaction only; everything rolls back.
paths = [
    'supabase/migrations/20261112150809_razorpay_live_pipeline.sql',
    'supabase/migrations/20261114124805_personalisation_guest_journey.sql',
]
source = '\n'.join(Path(path).read_text() for path in paths)
checks = Path('tests/guest-journey.sql').read_text().replace('begin;', '', 1)
result = subprocess.run(
    ['docker', 'exec', '-i', 'supabase_db_foreverlink-gifts-local',
     'psql', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-At'],
    input='begin;\n' + source + '\n' + checks,
    text=True, capture_output=True,
)
print(result.stdout)
print(result.stderr)
raise SystemExit(result.returncode)
PY
```

Run from the website repository. The test first requires the local-only database marker and local fixture buyer; do not substitute a hosted database target. If the live-payment prerequisite is already installed locally, omit its file from `paths`. If the guest migration is already installed, run `tests/guest-journey.sql` directly against that isolated database instead of recreating the migration's functions.

## Rollback and recovery

Retain the previous frontend package and complete Edge Function source/configuration before publication. If release rollback is necessary, restore those known frontend/API versions and leave this forward migration, its private helpers and all accepted order/payment/delivery records in place. Do not run a destructive down migration or rename/drop the preserved function chain under active traffic.

The previous API advertises guest checkout as unavailable and refuses new guest commands. Restoring it therefore pauses guest management for orders already accepted by the new API; those guests can resume when the corrected compatible API is restored. Preserve their order capabilities and reconcile any pending provider setup/capture through the existing ledger and signed webhook paths. Registered account flows and already-created durable worker jobs must remain operable. Do not delete guest orders, rewrite captured payments, promote Test Mode rows or resend ambiguous notifications to simplify recovery.

No Git commit or push was made. The isolated local database was not persistently migrated; production migration, API and frontend publication are complete as recorded above. A real payment, signed provider capture and actual selected-channel message delivery remain untested in this release session.
