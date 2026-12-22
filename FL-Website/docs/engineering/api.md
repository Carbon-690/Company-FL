# Forever Link API contract

`POST /functions/v1/foreverlink-api` takes `{ "action": "…", "payload": {} }` and returns `{ "data": … }` or `{ "error": { "code": "…", "message": "…" } }`. Request JSON is limited to 64 KiB. `GET ?action=catalog.list` and `GET ?action=reviews.featured` support public reads. Use the [validation source](../../supabase/functions/foreverlink-api/validation.ts) for the exact allowlisted fields and the [handler](../../supabase/functions/foreverlink-api/handler.ts) for dispatch and status handling.

Pass the verified Supabase user access token as `Authorization: Bearer …`. Supported guest actions use the order capability in `x-fl-guest-token`. The server checks the capability against the exact order. Account, admin, purchaser, current-owner, and recipient permissions are independent. The Edge gateway setting `verify_jwt=false` allows the handler to verify account and worker credentials and signed provider requests at their respective boundaries.

## Catalogue, orders, and checkout

| Area | Actions and behavior |
| --- | --- |
| Public catalogue | `catalog.list` reports published products and the currently advertised checkout, artifact, and delivery capabilities. |
| Orders | `orders.list`, `orders.get`, and `orders.cancel` use the authorized projection. An unpaid draft can be cancelled only when eligible. Pending provider work can block cancellation. |
| Drafts | `orders.draft` and `checkout.create` take the product ID and stable request key, with optional delivery and initial personalisation. Draft creation is idempotent. The server snapshots value and template fields. Anonymous guest creation is for eligible paid orders. |
| Guest checkout | `checkout.resume {order_id}` restores authorized saved data. `checkout.delivery` updates delivery before checkout is locked/paid. `checkout.status {order_id}` applies order authorization even though it is callable without an account JWT. `checkout.claim {order_id}` requires a verified account and the valid guest capability, then attaches the order and revokes guest access. |
| Personalisation | `personalizations.get`, `personalizations.update`, and `personalizations.lock` apply schema, uploaded-media, and order checks. `personalizations.pin {order_id,pin}` updates a supported PIN independently. Pass an optional PIN as a four-digit string and use `null` to clear an eligible PIN. |
| Uploads | `uploads.prepare` returns a signed destination for the declared file. `uploads.complete` verifies the stored bytes before marking ready. `uploads.read` returns a short-lived signed URL after authorization. `uploads.delete` queues eligible unselected content for cleanup. Check the current MIME and size rules in validation and storage. |
| Payment | `payments.begin`, `payments.status`, and `payments.verify` apply the mode-bound ledger and provider checks. The server determines the amount. Test and live webhooks remain distinct. |
| Coupons | `coupons.preview {code,product_id}` returns an eligible public preview without reserving a redemption. Signed-in `coupons.quote`, `coupons.start`, and `coupons.status` handle authoritative checkout. Start verifies the saved order and reviewed totals again. |

Use the [checkout runbook](../operations/checkout-and-payments.md) for modes, full-discount handling, and provider recovery.

## Gifts, delivery, and customer actions

- `gifts.prepare` and `gifts.link` operate on eligible authorized orders. The [recipient handler](../../supabase/functions/foreverlink-api/gifts.ts) serves `/gift/open`, `/gift/session`, and ranged private media. The renderer submits the gift token, the appropriate template binding, and a PIN where requested. Session projection exposes only fields needed by the recipient. Preserve both historical and compact link support.
- `delivery.update {order_id,delivery,request_key}` creates a contact revision and eligible new delivery jobs. `delivery.resend {order_id,channel,request_key}` creates an eligible new send using the existing gift link. Both use order authorization, revision checks, and deduplication.
- `transfers.create`, `transfers.revoke`, and `transfers.redeem` manage eligible one-time, hashed transfer capabilities. The purchaser and current owner remain separate roles.
- `reviews.list` and `reviews.featured` return public projections. Verified accounts use `reviews.eligibility`, `reviews.mine`, `reviews.create`, `reviews.delete`, and `reviews.helpful`. The [reviews guide](../operations/product-reviews.md) covers eligibility and legacy imports.
- `profile.update` edits supported own-profile fields. `support.create` and `support.list` handle customer support requests. A successful persisted intake supplies the support reference.
- `custom.create` saves the accepted terms and brief. Quote acceptance, customer approval, notification selection, and cancellation use the supported `custom.*` actions with ticket authorization and state checks. Private custom publishing and payment availability follow their implementation gates.

## Administration, jobs, and callbacks

In **Gift Catalogue → Reorder gifts**, hold and drag a gift by its grip, cover or title. Pause near the screen edge to scroll. You can also select a position or use the arrows. Choose **Save order** to update the Store and homepage together.

`admin.catalog.reorder` takes `expected_order` (the published IDs in their original order) and `product_ids` (the same IDs in the desired order). It saves all positions together, leaves unpublished gifts untouched and returns the updated admin catalogue. If someone else changes the published list, cancel, refresh records and try again. A retry of an already saved order is safe.

Administrator actions check live membership. Catalogue actions manage drafts, publication, labels, and one active cover per product. `admin.catalog.media.update` sets the current cover’s alt text. A replacement goes live in the catalogue after the upload is verified. Removal archives the listing while keeping existing order and renderer bindings. The catalogue manifest gates purge of retired covers. [Coupon management](../operations/coupon-management.md) uses `admin.coupons.list`, `admin.coupons.create`, `admin.coupons.update` (same code, coupon ID and current revision), `admin.coupons.set_active` and `admin.coupons.archive` (restore with `archived: false`). The `admin.coupons.delete` action requires an archived coupon, its `coupon_id` and current `revision`. Monetary fields use integer paise. Percentages use basis points. Send UTC timestamps and explicit null for an unlimited use count. Member actions look up verified accounts and add authorized memberships. Customer support, reviews, custom tickets, settings, and failed jobs have their own action groups in the allowlist.

Use `admin.delivery.whatsapp_task` to load the current request, `admin.delivery.mark_sent` to record an operator send, and `admin.delivery.reconcile` to resolve an ambiguous provider outcome. Marking a manual send is idempotent and checks the current contact revision. Legacy consent records and Meta receipt routes remain for historical jobs.

The dedicated bearer credential for `POST /internal/jobs` is separate from a customer session. Worker claims, notification sweep/replay, and provider outcomes use server-only routes and database operations. Resend and Razorpay callbacks authenticate the exact request with their server-side signing settings. A matching signed Resend receipt establishes confirmed email delivery. Razorpay capture is established by verified provider evidence. Early email receipts can be buffered and replayed after acceptance is recorded.

See [server environment names](../../supabase/.env.example), the [backend release guide](../operations/release-and-backend.md), and the [gift delivery runbook](../operations/gift-delivery.md).
