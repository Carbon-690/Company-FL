# Live Razorpay and paid gift delivery

12 November 2026. This work extends the existing website, database, API and email pipeline. It supersedes the earlier Test Mode-only implementation scope. No Git commit/push or assistant-made payment is included.

## Runtime behavior

`RAZORPAY_MODE=test|live` selects new checkout admission. `FL_PAYMENTS_ENABLED=true` and a complete matching server credential group are required. Live checkout additionally requires the existing email channel to be configured and enabled. Public catalogue capabilities advertise the actual active mode.

The original `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_ACCOUNT_ID`, `RAZORPAY_WEBHOOK_SECRET` group is retained for the mode identified by its key prefix. Optional complete `RAZORPAY_TEST_*` credentials can replace that test group. Live setup uses **all four** `RAZORPAY_LIVE_KEY_ID`, `RAZORPAY_LIVE_KEY_SECRET`, `RAZORPAY_LIVE_ACCOUNT_ID`, `RAZORPAY_LIVE_WEBHOOK_SECRET`. Credential groups never borrow individual secret fields from one another. Secrets belong only in Supabase Edge Function secrets.

Webhook URLs:

- Existing `/webhooks/razorpay` and explicit `/webhooks/razorpay/test`: always Test Mode, irrespective of active checkout mode.
- `/webhooks/razorpay/live`: always Live Mode, with its independent signing secret and account/key/mode binding.

All endpoints are under `https://wbmymigalgpaictdhxhq.supabase.co/functions/v1/foreverlink-api`. Signed receipts still reconcile in-flight checkouts after new checkout admission is disabled. Never reuse test and live webhook signing secrets.

The server owns price/currency and durable provider-order setup. Browser callback HMAC is checked against the persisted provider order and matching key, then the payment is fetched from Razorpay. Raw-body signed provider events validate account, order, payment, amount, currency and captured state. The private ledger preserves monotonic capture, replay/conflict checks and ambiguous setup fencing.

A first live capture atomically sets the order's paid timestamp, wakes existing artifact fulfillment and queues one purchaser confirmation email. Existing preparation/release creates the stable gift capability, starts hosting at release, and queues the recipient gift email. Provider acceptance and signed delivery receipt remain separate facts. A closed checkout or authorized payment does not establish capture.

Historical Test Mode orders cannot become live orders. Test captures never set real order entitlement or release/email timestamps. Start a **fresh gift order** for live acceptance.

## Provider activation and acceptance

1. Ensure Razorpay account Live Mode is activated. Create the live API pair privately and enable automatic capture.
2. In Live Mode create the `/webhooks/razorpay/live` endpoint, with `payment.captured`, `payment.authorized`, `payment.failed`, `order.paid`, and a new independent signing secret. Keep the existing test endpoint and keys intact.
3. Save the complete live credential group in the existing Supabase project's Edge Function secrets. Leave `RAZORPAY_MODE=test` until code/schema/website publication is verified. Preserve email configuration; WhatsApp stays disabled.
4. Production Auth redirect verification in this chat: a cancelled synthetic Google OAuth request for the production callback returned HTTP 302 to `https://foreverlink.online/auth/callback`, rather than localhost. This verifies redirect acceptance, not a completed user login.
5. After publication, change `RAZORPAY_MODE=live` while retaining `FL_PAYMENTS_ENABLED=true`. Verify catalogue mode, email capability and rejected invalid webhook signatures on both mode boundaries.
6. The user signs into the real website, creates and personalizes a fresh paid gift, reviews its reference, saved INR amount and intended delivery email, then performs the payment personally. Do not create an unsolicited charge or modify catalogue prices for validation.
7. Verify separately: provider capture and ledger binding; paid timestamp; artifact preparation/release and hosting timestamps; recipient email provider acceptance; authentic delivered/bounced/failed receipt. Never infer confirmed delivery from capture or an accepted send.

## Checks

- Backend suite: 100 passing tests, including live credential/callback/webhook boundaries and paused-admission receipt recovery.
- Frontend and Edge TypeScript checks pass.
- Checkout: 54 passing desktop/mobile browser cases, including live capture, mode/key mismatch, pending status and existing modal handoff/interruption behavior.
- Local SQL rollback suites: live Razorpay ledger, historical Test Mode ledger and gift-link delivery. Synthetic captures remain local; none is deployed as data.
- Static production package contains 144 public files; packaging rejects server files, local fixtures, private environment settings and source maps.

## Deployment observations

- Applied hosted migration `20261112150809_razorpay_live_pipeline.sql`; local filename matches the hosted version.
- Deployed existing `foreverlink-api` as **version 24**, active, preserving its internally authenticated `verify_jwt=false` configuration. Bundle SHA-256: `bdb22ece77ca08cc35450a70742e6d2447ecc00f932c6e161855350c520c8f9d`.
- Published existing Cloudflare Pages project `foreverlink` to production: `432fc1d2-e6e1-4554-8fee-21e18a0639c4`, `https://432fc1d2.forever-dot-link.pages.dev`, serving `https://foreverlink.online`.
- Reviewed archive `/tmp/foreverlink-live-razorpay-20261112.zip`, SHA-256 `f6548df31f6a49173e57bed87ebc4842d9a0194670f3b3fe043b8b4af5637794`; release identity `fa618af6222e28040714c8549bf55c7c5870ab3c19598fae5b36b9605262d571`.
- Published index matches the reviewed package exactly. Six live desktop/mobile route checks passed (account, product and Auth callback), HTTP 200, no runtime errors or horizontal overflow. Local full checkout cases use intercepted providers; these live anonymous checks do not establish actual payment acceptance.
- Hosted read-only assertions: service-only ledger installed; five Test Mode captures, zero Test Mode entitlements, zero live captures, zero synthetic fixture users.
- Existing email pipeline now independently has one gift-ready delivered attempt and one authenticated delivered receipt. Four free gifts are released; 18 older failed email attempts remain in history. No resend or new email was initiated in this chat, and no live paid delivery is established by this free-gift receipt.
- Health advisors are clear. Security advisors retain the known pg_net-in-public and disabled leaked-password-protection warnings plus informational default-deny private-table RLS notices; no unrelated settings were changed.
- **Activation is pending private provider setup:** catalogue currently reports `payments_enabled:true`, `payments_mode:test`, email/free claims/artifacts enabled, WhatsApp disabled. Legacy/test receipt endpoints reject invalid signatures with 401. The new live endpoint returns 503 `PAYMENTS_DISABLED`, establishing that its complete live credential group is not available yet. The user has been asked to save it privately; mode activation and a user-reviewed real purchase remain pending.

### Live activation continuation

The user privately saved the four live settings and then changed `RAZORPAY_MODE=live`. Fresh public checks confirm `payments_enabled:true`, `payments_mode:live`, email/free claims/artifacts enabled and WhatsApp disabled. Both legacy test and live webhook boundaries reject an invalid signature with HTTP 401. Existing API is version **30** after secret-setting revisions, with the same reviewed bundle SHA-256 above. No code redeployment was needed.

Read-only database checks at activation still show zero live captures and zero Test Mode entitlements. The scheduled worker is active every five minutes. The user was asked to create a fresh paid order and share only its reference and displayed amount for review before personally paying. Both currently published paid products (Melody Secret and Valentine Edition) are INR 6,900 minor units (**₹69**). Activation is established; actual credential authentication against Razorpay order creation, live capture and paid-email acceptance/receipt remain unverified until the controlled user purchase.

Official setup references: [Razorpay Standard Checkout](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps), [Razorpay webhook verification](https://razorpay.com/docs/webhooks/validate-test), [Supabase redirect configuration](https://supabase.com/docs/guides/auth/redirect-urls).
