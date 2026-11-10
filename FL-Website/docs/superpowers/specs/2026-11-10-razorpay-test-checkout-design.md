# Razorpay test checkout foundation

Date: 10 November 2026. Status: **superseded** by the user's instruction to extend all products and implement payments in the existing codebase/backend/database, keeping Razorpay Test Mode initially. No separate test project was created. See `../plans/2026-11-10-all-products-and-razorpay.md` for the active scope. The remainder is the historical unapproved separate-environment proposal.

## Intent and agreed decisions

Build a reusable payment foundation for the Forever Link checkout journey using Razorpay Test Mode. The user confirmed that the actual personalized Hold preview works, deferred the four other artifact adapters, selected a separate Supabase test project, and selected the existing **FL** organization.

Proposed project: **Forever Link Test**, Mumbai (`ap-south-1`), in organization `mnarjtqspxwkazoexjkz`. Supabase quoted **$0/month** on 10 November 2026. Confirm that quote with the user before provisioning; do not accept a nonzero replacement quote implicitly.

The current production project (`wbmymigalgpaictdhxhq`), existing customer records, Hold deployment, and production website configuration are outside this change's deployment scope.

## Approaches considered

1. **Separate test project — selected by the user.** Independent Auth, database, Storage, secrets, Edge Function and webhook destination. Requires a repeatable bootstrap but provides a clean payment testing environment.
2. **Shared project with explicit test-order isolation.** Less initial setup, but every payment, release, job, report and notification path would need to distinguish test from live. The user chose the separate project instead.

Use the existing React application, Supabase service boundary, private payment ledger and Razorpay Standard Checkout. A separate payment service or Payment Links would add a second order flow without helping the present embedded checkout journey.

## Proposed first scope (builder recommendations, not prior user decisions)

- Initial purchases of paid standard products, signed-in verified customers, INR only.
- Final review and locked personalization before payment. Order price, currency, product title, hosting and template snapshots remain authoritative.
- Continue checkout in the personalization flow after locking, with the same resumable action in My Account. Show the order reference, amount, delivery contacts and hosting rule before opening Razorpay.
- Clearly identify the test environment and test payment actions. A successful test purchase is visible as a test payment in this environment.
- Use an existing paid catalogue product and its synthetic personalization for acceptance. Hold remains free; do not change its price merely to obtain a payable order.
- Verify payment capture without promising an artifact from a deferred adapter. Display “Test payment confirmed” and separately show gift preparation as unavailable/pending integration. No release, delivery or hosting is inferred from payment.
- Custom quote payments, extras, renewals/extensions, subscriptions, refunds, guest checkout, real notification delivery, production payment activation and the four artifact adapters remain later work. Reject their payment purposes server-side in this phase.

## What already exists and what changes

- `app/lib/payments.client.ts` loads Razorpay Standard Checkout and calls `payments.begin` / `payments.verify`; it is not connected to a working payment backend.
- `handler.ts` unconditionally rejects both actions and `/webhooks/razorpay`. Catalogue capabilities report payments disabled.
- The private ledger has authoritative amount/currency, unique provider IDs, payment states, provider-event deduplication and initial-payment uniqueness.
- Existing `payment.prepare`, `payment.attach` and `payment.record` RPC branches are useful starting points, not complete payment authorization. They need locked-content checks, supported-purpose checks, safe provider-order creation and explicit test deployment guards.
- `payment.record` currently queues notification/fulfilment work. Test capture must not bypass the environment's disabled providers/templates or turn a queued job into delivered content.
- Existing UI work and unrelated deleted/reorganized files are uncommitted. Edit/stage only the new payment scope; preserve the Hold preview fix and unrelated work. A design approval is not a blanket commit, push or production deployment instruction.

## Environment and bootstrap

Use a clean test project, not a copy of customer records. Replay required schema migrations in order after auditing their prerequisites and environment-specific effects; do not edit historical migrations or reset the live project.

The operations migration contains a default live project URL in Vault and creates the worker cron schedule. Before it can schedule a request, bootstrap the test project's own URL and keep its cron inactive. Keep real notification credentials absent, all recipient template releases disabled, and automatic fulfilment unavailable during payment acceptance. Do not blindly replay production Hold host publication/activation as test configuration. Record exactly which schema migrations and environment configuration were applied.

Configure verified email OTP sign-in in the test project for the owner's controlled account. Reuse neither production Auth users nor production sessions; OAuth provider setup can remain later if OTP is sufficient. Test email sign-in may require its own Auth email provider configuration; do not claim it works before a real sign-in succeeds. Only public catalogue/presentation data and controlled synthetic records belong here.

Keep the existing `.env.local` pointing to production for the normal local preview. Add an explicit payment-test launch mode reading a Git-ignored `.env.payment-test.local`, and verify its resolved Supabase URL against an explicit test project allowlist. Fail startup on missing/mismatched configuration instead of falling back to production. Public build values contain the test Supabase URL/publishable key and an environment label, never provider secrets. Use a distinct test origin/port so the two environments are clear to the user.

Deploy the payment-capable API only to the test project. Keep the existing own-auth checks and `verify_jwt = false` for the mixed account/webhook endpoint. Restrict browser CORS to intended test origins; webhook authentication is independent of CORS.

### Private configuration

Store these only in test-project Edge Function secrets (or an ignored server-only local secrets file for local execution):

- `FL_ENVIRONMENT=test` and an explicit expected test project identifier.
- `FL_PAYMENTS_ENABLED=true` plus `RAZORPAY_MODE=test`.
- `RAZORPAY_KEY_ID` beginning `rzp_test_`, its matching `RAZORPAY_KEY_SECRET`, and a distinct `RAZORPAY_WEBHOOK_SECRET`.
- Intended test `FL_ALLOWED_ORIGINS` and `FL_PUBLIC_SITE_URL`.

Initialization must require all test guards and credentials together, match the runtime Supabase project to the expected test project, and refuse `rzp_live_` keys. A lone legacy enable flag never activates payments. The browser receives only the public key ID in an authenticated begin response. Never request secrets in chat, commit them, echo them in logs or add them to `VITE_` variables.

The connected Razorpay plugin is read-only: it can inspect a known transaction if useful, but cannot generate keys, create orders, register webhooks or configure capture. Set credentials privately through the Razorpay/Supabase dashboards or an authenticated secure CLI path. Prefer a short user setup step over an unrelated plugin/account provisioning workflow.

## Checkout and payment contracts

Retain the authenticated envelope and the existing owner access checks. Add a service-only payment RPC boundary or carefully scoped private helper; internal ledger commands are never browser actions. Private tables retain deny-all browser access/RLS.

### Begin

`payments.begin {order_id}`:

1. Verify the caller using test Auth and require the original purchaser, a paid standard order, locked valid personalization, a delivery contact, the snapshotted INR amount and an eligible non-cancelled state. Transferred ownership alone cannot initiate payment.
2. Reserve/reuse one local initial payment for the order under database locks. Serialize provider-order creation through a durable claim/lease; concurrent requests must not independently create chargeable orders.
3. Create the Razorpay order server-side with Basic authentication, the exact ledger amount/currency, partial payments disabled, a stable receipt within Razorpay's length limit, and minimal internal references in notes. Do not send the private gift message, files or PIN.
4. Validate the returned provider order and attach it atomically to the reserved payment. Persist provider/account/test identity for later checks.
5. Return the sanitized payment, public key ID, checkout name and explicit mode. Never return service credentials or the key secret.

Retries reuse the attached provider order. A provider timeout can occur after successful creation: retain an ambiguous state and reconcile by the stable receipt/provider evidence before creating anything else. Do not assume a receipt is a native idempotency guarantee. If automatic reconciliation cannot prove one order, surface “checking payment setup” / operator reconciliation rather than silently creating another.

### Verify and refresh

`payments.verify {order_id, razorpay_order_id, razorpay_payment_id, razorpay_signature}`:

- Re-authorize the purchaser and load the persisted provider order. Require the supplied order reference to match it.
- Verify HMAC-SHA256 over `persisted_provider_order_id + "|" + payment_id` using the server key secret, with a fixed-length timing-safe comparison. Never derive the signed order from untrusted client input.
- Fetch provider payment/order evidence using the same test credentials. Match provider order, payment, amount, INR currency and account/mode binding; treat only a confirmed `captured` payment as paid.
- A valid signature with `authorized` status remains pending confirmation. This phase uses Razorpay automatic capture configured in Test Mode; do not add a manual capture endpoint.
- Atomically record the evidence through the shared ledger path, returning an explicit payment state. A browser success callback alone cannot mark a purchase paid.

Add an authenticated, rate-limited reconciliation/status action for an existing payment. It can fetch the persisted provider order's payment attempts to repair a lost callback; it cannot create another provider order. Reuse it after a pending verification or user-requested refresh and after checkout dismissal/network failure before allowing a new attempt. Ordinary account reads do not silently contact Razorpay on every render.

### Webhooks

`POST /webhooks/razorpay` on the **test project's** API:

- Bound the raw request body, verify `X-Razorpay-Signature` over the untouched bytes with the separate webhook secret, and only then parse JSON.
- Subscribe to `payment.authorized`, `payment.captured`, `payment.failed` and `order.paid`. Verify the signed merchant/account identity and map only to a known attached test provider order.
- Match amount/currency/payment/order facts. Capture-bearing events must establish full capture; `order.paid` alone without matching payment facts requires a provider fetch rather than unconditional success.
- Deduplicate using `x-razorpay-event-id`, with a namespaced identity distinct from checkout verification/reconciliation observations. Reusing an event identity with different normalized facts is a conflict.
- Signature verification precedes deduplication; captured state never regresses when delayed authorized/failed events arrive. A failed attempt must not block a later captured attempt with a different payment ID.
- Acknowledge valid irrelevant events without financial mutation. Unknown order events never attach themselves to a local order from caller-controlled notes. Return a retriable failure if a known valid event cannot be persisted; distinguish it from intentionally ignored unsupported events.

### Ledger and lifecycle

Extend the schema with provider creation state/claim details and minimal test/provider/account binding where needed. Preserve financial facts, unique provider identities, captured timestamps and existing events. Callbacks and webhook events converge on the same atomic, idempotent transition, using the established ticket/order/payment lock ordering where applicable.

Test paid status changes only test records. Capture does not set `released_at`, `ready_at`, `delivered_at` or hosting deadlines. Unavailable adapters remain unavailable, queued notifications remain unsent and test orders never link to the production Hold renderer. Payment confirmation, fulfilment, release, provider acceptance and confirmed delivery stay distinct facts.

## Customer experience

After locking a paid draft, show a final summary and **Pay in test mode**. The same action appears for an eligible unpaid order in My Account and uses the existing order reference. The backend decides eligibility; UI state is not the authority.

Show “Opening checkout”, “Confirming payment”, “Payment awaiting confirmation”, “Test payment confirmed”, and specific recoverable setup/failure states. Closing the modal is not proof of failure. Keep a captured order paid even if the tab closes, the callback fails, the user reloads or a later failed attempt event arrives. Refresh status before offering another payment attempt. Disable repeated clicks while an action is running; do not permanently cache a rejected script-load promise.

Display the actual payment amount and keep hosting copy tied to release. Do not promise recipient access from these test purchases while adapters remain deferred. Free Hold orders never open Razorpay. Retain the verified Hold preview behavior when payments are disabled.

## Verification and acceptance

Keep checks focused on payment boundaries and changed UI:

- API tests: environment/live-key rejection; sign-in/ownership/content/amount gates; forged/mismatched signatures; authorized versus captured; known-order binding; raw webhook verification; deduplication/conflicting IDs; failed-then-successful retry; timeout recovery.
- Database rollback tests in the test project: concurrent begin claims, payment/event uniqueness, captured-state monotonicity, no content release or hosting/notification side effects. Inspect schema/advisories before/after the new migration; no broad production security audit.
- Browser checks at desktop/mobile: locked draft to checkout, resume from account, test label/amount, dismiss/fail/pending/success, reload recovery and free-product exclusion. Browser fixtures prove UI behavior only.
- Frontend/backend typechecks, relevant backend tests and production build once the change stabilizes. Re-run only after relevant edits or failures.
- Real Razorpay Test Mode acceptance with the owner's controlled test Auth account: create one provider order, complete a test payment, verify API-backed captured state, receive a genuine signed test webhook, and confirm one ledger transition. Test the callback-missing recovery path and a failed/cancelled attempt. No real charge, customer contacts or gift release.

Record provider evidence without secrets/card data. Separate local checks, test-project deployment, actual test payment and actual webhook acceptance. Missing credentials/Auth setup/webhook registration block those acceptance steps, not implementation of the reviewed code.

## Delivery order and later production use

After design approval: write an implementation plan; establish the guarded test bootstrap; implement and test the payment service/ledger; connect the checkout UI; deploy only to the test project; configure private keys/automatic capture/webhook; perform real test-mode acceptance.

No production payment enablement is part of this phase. Later go-live requires explicit production mode/account credentials, a reviewed migration/deployment, working fulfillment for purchasable products, notification/checkout policy decisions and its own acceptance. This phase's explicit refusal of live keys should remain until that separate change.

## Sources checked

- [Razorpay Standard Checkout](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/) — server orders, persisted-order signature verification, capture.
- [Create an order](https://razorpay.com/docs/api/orders/create/) — authoritative subunit amounts and order parameters.
- [Validate and test webhooks](https://razorpay.com/docs/webhooks/validate-test/) — raw-body HMAC, event IDs, unordered/duplicate delivery and public staging endpoints.
- [API keys](https://razorpay.com/docs/payments/dashboard/account-settings/api-keys/) — separate test credentials.
- [Supabase Edge Function authentication](https://supabase.com/docs/guides/functions/auth) — own authentication for external signed webhooks and private environment configuration.

The Supabase changelog Markdown endpoint could not be read through the web tool in this session. Current Edge Function auth documentation was retrieved through Supabase's documentation tool; confirm relevant platform changes during implementation if needed.

## Items left to the builder

Choose the minimal migration/helper structure, field names, creation claim timeout, bounded reconciliation polling and exact UI placement consistent with this contract. Avoid a new provider SDK unless it materially helps: the existing Deno fetch/Web Crypto runtime can implement the required small REST/HMAC surface. Preserve unrelated work and use focused verification.
