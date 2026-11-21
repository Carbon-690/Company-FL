# Forever Link API contract

`POST /functions/v1/foreverlink-api` accepts `{ "action": "…", "payload": {} }` and returns `{ "data": … }` or `{ "error": { "code": "…", "message": "…" } }`. Public catalogue and featured reviews also support `GET ?action=catalog.list` and `GET ?action=reviews.featured`. Requests are limited to 64 KiB. HTTP failures never mean a request was saved, paid, released or delivered.

Signed-in requests use a Supabase access token in `Authorization: Bearer …`. The API verifies the user with Auth and supplies that UUID to service-only `fl_production`/`fl_community`/`fl_operations` commands. Browser role flags, profile metadata, contact matches and short references are not authority. Unknown actions/fields and underscored internal fields are refused. Private tables have default-deny RLS and no browser grants; profiles have verified self-only policies and narrow update grants.

`verify_jwt=false` is intentional because this router verifies user JWTs and separately authenticates its worker. It does not make private operations anonymous. No service key belongs in browser code.

## Browser actions

| Area | Actions and payloads | Result/rules |
| --- | --- | --- |
| Catalogue | `catalog.list {}` | Published public products and capabilities. Payment/guest/free-creation/artifact capabilities remain false. |
| Account orders | `orders.list {}`, `orders.get {order_id}` | Authorized order projections; purchaser history and current-owner controls differ. |
| Drafts | `orders.draft {product_id,request_key,delivery?,personalization?}`, `orders.cancel {order_id}` | `{order,personalization}` draft creation is idempotent within the actor/request scope. Server takes all price/template/hosting snapshots. Cancellation is limited to supported unpaid standard work. `checkout.create` is a compatibility alias, not a payment command. |
| Order status | `checkout.status {order_id}` | Authenticated access or a separate valid guest capability; six-digit reference alone is insufficient. New guest ordering stays disabled. |
| Personalization | `personalizations.get {order_id}`, `personalizations.update {order_id,schema_version,data,pin?}`, `personalizations.lock {order_id}` | Shared one-to-one record; version/template/ready-file ownership validation. Lock is irreversible through customer content APIs. No gift is created. |
| PIN | `personalizations.pin {order_id,pin}` | Separate authorized PIN change on released content during hosting/private grace; `null` clears it. Hashes are never returned. |
| Uploads | `uploads.prepare {order_id,filename,content_type,size_bytes}` | `{upload:{id,bucket,path,signed_url,token}}`; private non-overwriting upload destination. PUT the raw file to `signed_url`. |
| Upload completion | `uploads.complete {upload_id,order_id?}` | Verifies actual file signature and stored size/MIME before marking ready. A successful PUT alone is not a completed upload. |
| Upload reading/removal | `uploads.read {upload_id,order_id?}`, `uploads.delete {upload_id,order_id?}` | Read returns `{signed_url,expires_in:60}` after ownership checks. Removal uses a durable cleanup job; locked content cannot be removed by the customer. |
| Ownership | `transfers.create {order_id}`, `transfers.revoke {order_id}`, `transfers.redeem {code}` | Issue returns `{transfer:{id,expires_at},code}`. The random 256-bit secret is displayed once; only its hash is stored. Reissue revokes prior active codes; redemption is atomic and one-time. Available paid released gifts may transfer during hosting/private grace. Purchaser identity stays unchanged. |
| Reviews | `reviews.list {product_id,limit?,offset?}`, `reviews.featured {limit?}` | Safe public records, total/average where relevant; no customer contacts/private custom details. |
| Own reviews | `reviews.eligibility {product_id?}` (`reviews.eligible` compatibility alias), `reviews.create {order_id,rating,body}`, `reviews.delete {review_id}` | Eligibility returns `{orders,reviews}`. Only original purchasers of released paid gifts; one per purchaser/product, custom one per order. Rating 1–5; public API body 10–2000 characters. No customer edit/feature command. |
| Profile | `profile.update {username?,display_name?,whatsapp_number?}` | Own editable fields only; the existing frontend also uses narrow RLS-protected profile updates. |
| Custom requests | `custom.create {request_key,terms_version,accepted:true,brief}` | `{ticket,username}`. Requires verified account, real terms acceptance and a brief; no order/final URL is required at intake. |
| Custom decisions | `custom.accept_quote {ticket_id,quote_version}`, `custom.approve {ticket_id,approval_note}`, `custom.cancel {ticket_id,reason}` | Exact quote revision acceptance prevents accepting an unseen edit. Design approval records the actor. Unpaid pre-design withdrawal is supported; paid pre-design cancellation preserves refund facts; later cancellation goes through support. |
| Custom notification choice | `custom.notifications.update {ticket_id,channels,delivery}` | Unique `email`/`whatsapp` channels; `[]` explicitly means No Notification, distinct from `null`/undecided. Selected destinations are required. |
| Support | `support.create {request_key,subject,message,email?,order_reference?}`, `support.list {}` | Signed-in intake and own requests; a real reference is returned only after persistence. |

Version 1 personalization accepts `recipient`, `sender`, `message`, `photos` (upload UUID array), `music` (UUID/null), `videos` (UUID array), and `document` (UUID/null). Recipient/sender/message are required at lock. Limits are registered per template/version, independent of subsequent catalogue tier changes: Melody/Valentine/custom allow up to 12 photos/3 videos; the other three templates allow 4 photos/1 video. Text limits are 120 characters for names and 10,000 for message. Every referenced file must be ready and belong to that order.

The API accepts JPEG/PNG/WebP up to 10 MiB, MP3/M4A up to 20 MiB, MP4 video up to 30 MiB and PDF up to 10 MiB. Order upload reservations are bounded by 20 objects/120 MiB, including pending cleanup reservations. Upload capabilities expire after two hours; private reads expire after 60 seconds. Gift PINs are optional and contain exactly four ASCII digits. Send the PIN as a string to preserve leading zeros. PINs use salted PBKDF2-SHA256 with 600,000 iterations. Never log raw PINs or transfer/guest capabilities.

The website converts new gift photos to private WebP files with a longest edge of up to 1600 px before uploading them. JPEG and PNG remain readable and eligible for upload through the existing API for earlier clients and saved drafts.

## Administrator actions

Every command checks live database membership; hiding a UI control is not authorization.

| Action | Payload/behavior |
| --- | --- |
| `admin.status`, `admin.overview` | Membership or authorized catalogue/order/custom/support/job/payment overview. |
| `admin.catalog.create` | Required `{title,slug,template_key}` with optional metadata, `price_minor` (default 0), `currency:'INR'`, `hosting_months` (default 6 for paid gifts), and `template_version` (default 2). Returns `{product}` with a generated ID. Creates an unpublished draft using an active supported v2 personalization template; upload artwork through the gallery actions, then publish with `admin.catalog.update`. Slugs are unique, including removed gifts. |
| `admin.catalog.remove` | `{product_id}` returns `{removed:true,product_id}`. Idempotently archives and unpublishes the listing; it disappears from the catalogue/admin overview and cannot accept new orders or stale edits. Existing orders, personalization, delivered gifts and gallery files are preserved. Current administrator membership is required and the removal is audited. |
| `admin.catalog.update` | `product_id` and supported public product fields: title/slug, price_minor/currency/published, template_key/version, tagline/head_description/sub_description/personalization_description, artwork/demo URLs, feature_badges, search_keywords text, categories, detail_steps, hosting_months/position. Existing IDs and order snapshots stay intact. Currency is INR; zero means free. |
| `admin.catalog.media.prepare`, `admin.catalog.media.complete` | New cover uploads send WebP bytes with `width` and, for larger covers, `thumbnail: { width, size_bytes }`. The response provides signed destinations for both files. Completion verifies each file before publishing one cover. |
| `admin.catalog.media.delete`, `admin.catalog.media.purge` | Delete hides a published cover and retains its stored files. Purge removes a retired cover after the live Pages catalogue manifest is newer than the retirement and excludes that cover ID. |
| `admin.members.list`, `admin.members.lookup`, `admin.members.add` | Lookup requires exact verified `email`; appointment uses immutable `user_id`. No removal or disabling action exists. |
| `admin.reviews.list`, `admin.reviews.feature` | Feature payload `{review_id,is_featured}`; changes are audited. New/reposted reviews start false. |
| `admin.custom.quote` | `{ticket_id,scope,revision_terms,amount_minor,currency:'INR',hosting_months?}`; positive quote, 1–120 hosting months; a revision invalidates prior acceptance. A quote is not captured money. |
| `admin.custom.start`, `admin.custom.approve`, `admin.custom.cancel` | Explicit work start requires accepted scope and full verified payment. Administrative approval notes are audited facts; customer approval has its own actor/time. Cancellation requires reason and supported state. |
| `admin.custom.attach`, `admin.custom.release` | Explicitly unavailable until the real private artifact integration exists. A supplied external demo URL is not private hosting. |
| `admin.support.update` | `{request_id,status}` with open/in_progress/resolved/closed. |
| `admin.operations` | Safe jobs, attempts, settings, counters and recent worker request status; no provider/Vault secrets. |
| `admin.settings.update` | `{busy_period?,registered_free_enabled?}`; free artifact admission cannot be enabled while renderer/delivery gates are unavailable. |
| `admin.jobs.retry` | `{job_id}`; supported failed operational jobs only, audited. Reconcile uncertain provider sends before retrying. |

`payments.begin`, `payments.verify`, `payments.status` and `/webhooks/razorpay` implement Razorpay Test Mode for locked standard orders. They remain unavailable until the complete private test configuration is present; live keys are refused. Test capture is an isolated ledger fact and never establishes real paid release, hosting or notification rights. See [checkout setup and contracts](../docs/RAZORPAY-CHECKOUT.md). Custom payment purposes remain deferred.

## Worker and provider configuration

Gift-link delivery additions are described in [gift preparation and delivery](../docs/GIFT-LINK-DELIVERY.md). `delivery.update {order_id,delivery,request_key}` explicitly revises contacts and queues new messages after release; `delivery.resend {order_id,channel,request_key}` requests another logical send with the same gift URL. Both are current-owner commands, deduplicated by request key. `admin.delivery.consent {order_id,evidence}` retains legacy recipient permission recording. `admin.delivery.reconcile {job_id,outcome,provider_reference?,accepted_at?,evidence}` resolves an ambiguous send using provider evidence; `outcome` is `accepted` or `not_sent`. Administrator evidence is 10–500 characters at the Edge boundary. Order projections include per-channel `delivery_status` and `delivery_revision` for the current owner/admin.

**Manual WhatsApp (13 November):** `admin.delivery.mark_sent {job_id}` records an authenticated administrator's manual send for the current active request after its internal email is accepted. It is idempotent and rejects non-admins, ordinary email jobs, superseded contact revisions, expired/unavailable gifts and unaccepted requests. WhatsApp gift jobs use Resend to the fixed operator inbox; their email receipts never confirm WhatsApp delivery. Logical statuses include `awaiting_manual_delivery` and `manually_sent`, with `manual_sent_at` separate from `delivered_at`. Admin Operations includes `delivery_mode`, `manual_sent_at`, `order_reference` and `can_mark_sent`. Private `FL_WHATSAPP_MANUAL_DELIVERY_ENABLED=true` requires ready/enabled email and exposes the WhatsApp input. See [current manual delivery setup](../docs/MANUAL-WHATSAPP-DELIVERY.md).

Gift-ready messages use a server-recovered `#gift=` URL and a bound communication template. Recipient email uses `gift-link-v1`; internal manual WhatsApp requests use `manual-whatsapp-v1`, both with HTML/plain-text versions. Manual request emails require no Meta credentials or template approval. Test payments still cannot create release/hosting/delivery entitlements.

The private `fl_delivery` router also accepts `notification.replay {channel,provider_reference}` and `notification.sweep {}`. Verified unmatched receipts are durably buffered. The worker replays after acceptance commits and sweeps on later runs; a replay failure never demotes an accepted send. These actions are not in the browser allowlist.

`POST /internal/jobs` is authenticated separately by a dedicated bearer token. The browser action allowlist cannot invoke worker authorization, claim/prepare/finish commands, provider outcomes or release facts. The worker schedules due cleanup, claims bounded batches under leases, rechecks eligibility before external deletion/sending, and records completion only after verified external success. Retries use backoff and a maximum attempt count; failed jobs are visible to admins.

Set server secrets privately in Supabase Edge Function configuration:

| Variable | Purpose |
| --- | --- |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Hosted function database/Auth/Storage access; supplied by Supabase. |
| `SUPABASE_ANON_KEY` | Optional public API key for Auth validation; service key is the server fallback. |
| `FL_ALLOWED_ORIGINS` | Exact comma-separated browser origins. Local localhost/127.0.0.1 ports 5173, 5174 and 4173 are accepted. |
| `FL_PUBLIC_SITE_URL` | Actual deployed HTTPS website origin used for authenticated account-status links in notifications. |
| `RESEND_API_KEY`, `FL_EMAIL_FROM` | Transactional email sender and verified sender address. Auth SMTP is configured separately. |
| `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_GRAPH_VERSION`, `WHATSAPP_TEMPLATE_NAME`, `WHATSAPP_TEMPLATE_LANGUAGE` | Approved-template WhatsApp provider configuration. Use the exact approved template/language and current configured API version; no value is guessed. |
| `FL_WORKER_SECRET` | Optional additional worker bearer credential. Scheduled runs use the database-generated Vault credential. |

Missing provider configuration must produce a visible unavailable/retryable state, never successful delivery. Store provider acceptance/reference separately from order progress. `accepted_at` records provider acceptance; `delivered_at` is established only by a matching signed provider delivery receipt. Resend `email.delivered` and Meta `delivered`/`read` statuses confirm delivery; `sent` and API acceptance do not. Delivery does not imply a human read an email. Keep any ambiguous send under operator review before retrying.

Configuration placeholders are in [.env.example](.env.example). Operational recovery and account deletion are in [README.md](README.md).

## Signed provider receipt endpoints

- `POST /functions/v1/foreverlink-api/webhooks/resend`: exact raw-body Svix HMAC-SHA256, `svix-id`, `svix-timestamp`, `svix-signature`, five-minute replay window, and private `RESEND_WEBHOOK_SECRET` (`whsec_…`). Subscribe to `email.delivered`, `email.bounced`, `email.failed`.
- `GET /functions/v1/foreverlink-api/webhooks/whatsapp`: Meta subscription challenge using private `WHATSAPP_WEBHOOK_VERIFY_TOKEN`. `POST` verifies raw `x-hub-signature-256` HMAC against `WHATSAPP_APP_SECRET`, then accepts status events only for the configured `WHATSAPP_PHONE_NUMBER_ID`.
- The service-only `fl_delivery` receipt transaction maps provider reference/channel to an existing attempt, deduplicates exact event identity/facts, and records delivered/failed timestamps. Browser clients cannot assert delivery. Unknown references and uncertain provider acceptance need operator reconciliation; no order is claimed from an incoming contact address.
- Delivery callbacks can arrive before the sender API response is locally recorded; timestamps are checked against preparation rather than the later observed acceptance time. Late verified delivery preserves history without extending hosting or restoring deleted content. Payment-notification receipts do not deliver a gift.

Register these URLs with the actual provider accounts and confirm signed event handling before enabling notification jobs. No provider registration or live send was performed by this implementation.
