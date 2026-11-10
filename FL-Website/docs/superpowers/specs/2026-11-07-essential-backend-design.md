# Essential website backend

The owner authorized implementation of the shared Supabase architecture in this chat, then clarified that digital artifact renderers will be coded later. Implement the website's durable commerce/account/custom/admin foundation now. Both existing paid catalogue products are explicitly approved at INR 69 (6900 minor units). Preserve all pre-existing frontend/auth work.

## Scope

- Reuse the existing Supabase project `wbmymigalgpaictdhxhq`, verified Google/email OTP identity and private profiles.
- Shared TypeScript Edge Function `foreverlink-api`; PostgreSQL transactional business commands; restricted private tables; public service-only RPC entry point.
- Durable catalogue, checkout/order snapshots, verified Razorpay payments, customer dashboard, custom request tickets and cancellation, support intake, owner-only administrative operations, outbox/job records, and an artifact/hosting foundation.
- Wire existing frontend flows to actual API results. Add account order/ticket views and a private admin route. No local fake tickets or success messages.
- Artifact rendering, recipient content/media endpoints and rich template personalization are deliberately deferred by the owner. Do not generate a substitute renderer, make external demos look personalized, or mark orders fulfilled without an attached real artifact and established release event.
- Payment collection requires explicit server configuration and Razorpay credentials. Default collection is disabled until these are set. Authoritative prices are nevertheless saved now. Missing providers fail clearly rather than simulating success.
- Do not activate waitlist submission, reminder schedules, standard refunds, arbitrary custom updates, or unspecified extension prices.

## Boundaries

Frontend -> `foreverlink-api` -> service-role-only `public.fl_backend(p_action text, p_actor uuid, p_payload jsonb) returns jsonb`. The API alone derives p_actor from a validated Supabase user and injects trusted underscore-prefixed fields. Public callers cannot invoke the RPC. The API removes/rejects client keys beginning `_` and never trusts client amounts, actor IDs, role flags, payment outcomes or release timestamps.

Private schema: `foreverlink_private`, preserving existing profile helpers. All new tables use RLS and no grants to anon/authenticated. Public RPC is SECURITY DEFINER with empty search_path, executable only by service_role. All financial writes use row locks/unique constraints and one transaction. User-visible domain errors use SQLSTATE P0001 with a safe message; API maps them to 400/403/409 without raw database errors.

Request envelope: POST JSON `{ action, payload }` to Edge Function root. Response success `{ data: result }`; failure `{ error: { code, message } }`. `GET ?action=catalog.list` may be supported; POST remains canonical. No cookie-based auth. Verified user bearer token when signed in; public publishable apikey only for guests. `x-fl-guest-token` is a browser-generated 32-byte opaque checkout capability, SHA-256 hashed by API before DB. Guest checkout access is limited to its own checkout snapshot; permanent management uses TransferCodes. Allowlist browser origins; CORS is not authorization.

## Database/API contract

Names below are binding interfaces for independently implemented modules. Additional internal actions must be documented before consumption.

| action | payload | response |
|---|---|---|
| catalog.list | empty | `{ products: Product[] }` |
| checkout.create | `{ product_id, request_key, personalization:{recipient,sender,message}, delivery:{email,whatsapp}, pin? }` plus trusted `_guest_hash`, `_pin_hash` | `{ order: OrderSummary }` |
| checkout.status | `{ order_id }` plus `_guest_hash` | `{ order: OrderSummary }`, only buyer/checkout capability, no private management |
| orders.list | empty, verified actor | `{ orders: OrderSummary[], payments: PaymentSummary[], tickets: CustomTicket[] }` with role-appropriate records |
| orders.get | `{ order_id }`, verified role | `{ order, payments, delivery_attempts }` with payer-only money/contact separation |
| payment.prepare | `{ order_id, purpose? }` plus `_guest_hash` | `{ payment: PaymentIntent }`, authoritative amount/currency, order locking/idempotency |
| payment.attach | trusted `{ payment_id, provider_order_id }` | `{ payment }` |
| payment.record | trusted `{ provider_event_id, provider_order_id, provider_payment_id, amount_minor, currency, status }` | `{ payment, order }`, idempotent captured transition and durable outbox |
| custom.create | `{ request_key, terms_version, accepted:true }`, verified actor | `{ ticket: CustomTicket, username }` |
| custom.cancel | `{ ticket_id, reason }`, verified owning customer | `{ ticket }`, preserve PAID cancellation entitlement and block start |
| support.create | `{ request_key, subject, message, email?, order_reference? }` plus `_guest_hash` | `{ reference }` |
| admin.overview | empty, verified immutable admin ID | `{ products, orders, tickets, support_requests, jobs, payments, settings }`, no credentials |
| admin.catalog.update | `{ product_id, price_minor?, currency?, published? }` | `{ product }` |
| admin.custom.quote | `{ ticket_id, scope, revision_terms, amount_minor, currency }` | `{ ticket }`, no overwrite of captured payments |
| admin.custom.start | `{ ticket_id }` | `{ ticket }`, full verified payment and no preserved cancellation |
| admin.custom.approve | `{ ticket_id, approval_note }` | `{ ticket }`, record WhatsApp approval fact |
| admin.custom.attach | `{ ticket_id, artifact_url }` | `{ ticket }`, HTTPS allowlisted artifact URL, trusted admin only |
| admin.custom.release | `{ ticket_id }` | `{ ticket }`, payment + existing artifact + approval; six calendar months access; notifications outbox |
| admin.support.update | `{ request_id, status }` | `{ request }` |
| jobs.claim | trusted `{ limit }` | `{ jobs }`, atomic leases; internal worker only |
| jobs.finish | trusted `{ job_id, success, error? }` | `{ job }`; no fake provider acceptance |

Product: `{id,slug,title,kind:'paid'|'free',price_minor:number|null,currency:string|null,published:boolean,template_key:string}`. Seed xxx1/xxx2 paid INR6900; xxx3/xxx4/xxx5 free. Product presentation assets remain existing frontend files. Runtime availability distinguishes provider configuration and deferred artifacts from catalogue pricing.

OrderSummary: `{id,reference,product_id,product_title,kind,status,amount_minor,currency,created_at,paid_at,ready_at,delivered_at,expires_at,artifact_url?,role?}`. Unreleased artifact_url must be omitted. Purchaser/current owner/payer separation remains enforced.

PaymentIntent: `{id,order_id,amount_minor,currency,status,provider_order_id?,purpose}`. Custom initial quote payments may use same order/payment path with a custom-associated order. `payment.prepare` must reject a custom amount without an accepted persisted quote.

CustomTicket: `{id,reference,status,created_at,scope,revision_terms,amount_minor,currency,order_id?,design_started_at,approval_recorded_at,released_at,cancellation_requested_at,refund_entitlement,artifact_url?}`. No released URL before admin release.

## Provider/API-only actions

- `payments.begin`: require FL_PAYMENTS_ENABLED=true, credentials, validated actor/checkout capability; call payment.prepare, create provider order using authoritative DB values, attach it. Return `{ payment, key_id, checkout_name:'Forever Link' }`.
- `payments.verify`: validate Razorpay checkout signature and fetch provider payment server-side; validate matching order/amount/currency and captured status, then payment.record. Never trust a browser success callback alone.
- `/webhooks/razorpay`: verify raw-body HMAC, persist/deduplicate event ID plus unique payment identity, handle captured/paid and confirmed refund events without regression. No end-user JWT required; provider signature is its authentication.
- `/internal/jobs`: authenticate a dedicated configured worker secret; process only implemented jobs. Artifact fulfilment jobs remain awaiting implementation and do not mark Ready/Delivered. Notification jobs remain visibly pending/failed when no configured sender. No automatic retry schedule is invented.
- `admin.status`: explicit verified admin membership, safe boolean only.

## Nonnegotiable product/security constraints

- Admin bootstrap requires an explicitly identified verified Auth ID; never select the first registered user or trust user_metadata. Existing two customer accounts remain untouched.
- Standard readiness/hosting and provider-accepted gift-ready dispatch gates remain distinct; custom admin release enables access immediately independently of notices.
- Paid hosting six calendar months, seven-day private grace; free hosting 24 hours; extension only 6/12 months, prices unconfigured.
- No content edit after standard checkout. At least one buyer-controlled delivery channel.
- PIN hash is generated with salted password KDF server-side and is never returned. Access epoch is available for future recipient sessions.
- Guest free allowance/abuse policy is unselected; keep free submission gated until configured instead of implementing an unlimited guest endpoint. Registered admission/reservation uses India request date and confirmed 3/2 total caps; no allowance consumed without accepted delivery.
- No raw credentials in logs, URLs emitted to analytics, admin projections or errors. Financial records never cascade away when auth/content is deleted.
- Preserve deferred TransferCode secret/display resolution: reserve schema and implement no misleading insecure code flow in this essentials phase. Guest paid checkout must remain disabled until permanent tracking/initial-code delivery is implemented; signed-in checkout can be tested with Razorpay test credentials.
- No money collected or gift claimed as delivered during this phase without explicitly enabling complete provider/fulfilment configuration.

## Verification

Unit/integration tests for API auth, caller spoofing, checkout normalization, Razorpay signature verification and idempotency; live PostgreSQL transactional rollback tests for private-table/RPC grants, cross-user isolation, quote/payment/start/cancellation races, safe projections, duplicate events and constraints. Typecheck/build and focused desktop/mobile flow checks. The preexisting passwordless profile/auth implementation is preserved.
