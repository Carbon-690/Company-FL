# Forever Link database architecture review

Reviewed: 9 November 2026.

## Assessment and scope

The proposal is a useful, readable starting model. Its strongest choices are separating catalogue content from orders, preserving purchaser/current-owner identities, separating personalization from order administration, keeping money in integer minor units, and making homepage reviews a selection from product reviews.

It is not yet a complete production contract. The main gaps are enforceable relationships, order/custom-work lifecycle, access rules, and operational records. More columns alone would not make it reliable: transactions, permissions, validation and background processing must enforce the model.

This review compares the seven supplied CSVs and architecture document with current local frontend/backend source. CSVs are examples, not SQL definitions: a missing constraint or permission is **unspecified**, not proof that a deployed database is insecure. Current source also contains foundations for deferred flows; their presence does not prove live fulfillment, transfer, renewal or delivery works.

Payment tables and provider integration are deliberately excluded. Existing unrelated payment implementation was not assessed. Preserve the agreed order total as a server-generated price snapshot; `amount_paid` should not represent a mere quote. Leave the exact `payment_id` relationship for payment integration rather than assuming each order can only ever have one payment.

Your latest choices are treated as the proposed requirements: multiple admins; user-selected usernames; no WhatsApp verification; immediately published reviews that customers may delete/repost but not edit; and variable product hosting. Differences from older website rules are implementation changes to coordinate, not reasons to reject these choices.

## 1. Keep product identity stable and distinguish products from delivered gifts

Rename catalogue `ARTIFACT` to `products` if convenient. A product is a reusable offering; a delivered artifact is one personalized result belonging to an order. Keeping the terms distinct prevents custom work, catalogue entries and private gifts from being mixed.

The sample maps `xxx1` to Melody Secret, but current code uses `xxx2` for Melody Secret and `xxx1` for Valentine Edition. The storefront matches database entries to frontend entries by ID. Importing these IDs unchanged would associate content/prices with the wrong design. Preserve existing IDs or explicitly migrate every dependent reference. The single supplied catalogue row appears illustrative; populate the remaining products before replacing the catalogue.

Recommended refinements:

- Add `slug UNIQUE NOT NULL`; a title change should not automatically change a product's URL.
- Use `price_minor bigint NOT NULL CHECK (price_minor >= 0)`. With your rule, zero means free. Define INR/paise explicitly; a currency column may default to INR or currency may be a fixed backend contract for this version.
- Keep product title/template/price/initial-hosting snapshots on orders. A later catalogue edit must not change an existing customer's entitlement.
- Use a stable `template_key`, such as `melody-secret`, plus a template version. If a template URL is also needed, call it `template_base_url`. The current backend treats the key as an identifier rather than a deployment URL.
- Keep `draft`/`published`; unpublish referenced products rather than deleting them.
- Resolve the document's object-array `features` versus CSV `featured-icons` and string-array `features`. If these have different purposes, call them `feature_badges` and `search_keywords`; otherwise use one authoritative field.
- Validate JSON shapes and permit only supported icon names. Store public product artwork separately from private customer uploads.

Current source: [catalogue IDs](/home/Carbon/Local_E/Codex/FL-Website/app/data/gifts.ts:13), [storefront matching](/home/Carbon/Local_E/Codex/FL-Website/app/components/Storefront.tsx:79), [product-page content and hosting](/home/Carbon/Local_E/Codex/FL-Website/app/components/GiftDetail.tsx:86).

## 2. Preserve short order references, but keep them separate from access credentials

The six-digit reference is reasonable for support. Keep an internal `orders.id` UUID and add a unique display `reference`. Six decimal digits provide only 1,000,000 possible values if leading zeros are allowed, or 900,000 otherwise. They are finite and guessable: generate with database uniqueness enforcement and collision retry; decide the format to use when that space is exhausted. Never silently reuse a reference for a different order.

Knowing a reference must not grant order details, private delivery contacts, ownership, or gift control. Authorize against authenticated identities or a separate strong guest-access credential.

Do not store the string `GUEST` in purchaser/owner foreign keys. Use nullable account IDs before claim, and an order-specific guest capability whose hash is stored server-side. Claiming an order must validate that capability and link the authenticated account transactionally. Do not claim by matching email or an unverified WhatsApp number.

Keep guest management credentials, gift-viewing credentials, gift PINs and ownership-transfer credentials separate: they grant different rights.

## 3. Hosting activity and order progress are different facts

Your `active/inactive` meaning can remain as a display concept, but it does not explain whether an order is submitted, accepted, preparing, ready, cancelled or failed.

Add `fulfilment_status`, with a small explicit set such as `submitted`, `accepted`, `preparing`, `ready`, `failed`, `cancelled`. Payment integration can later add its own payment state. Preserve separate `ready_at` and `delivered_at`; completed creation is not the same event as successful delivery.

Prefer computing hosting activity when reading an order from readiness, expiry and deletion state rather than storing a boolean that can become stale at midnight. A stored boolean is acceptable only if its update mechanism is part of the design.

Define allowed transitions and enforce them on the server. Two admins or retried requests must not release an unapproved custom gift, overwrite ownership, or create duplicate orders. Restore an idempotency/request key for checkout creation and custom intake, protected by uniqueness within the requesting user's scope.

The current account/admin interface already uses workflow stages; replacing them with `active` would remove information it needs. See [account records](/home/Carbon/Local_E/Codex/FL-Website/app/components/AccountOrders.tsx:117) and [backend contract](/home/Carbon/Local_E/Codex/FL-Website/app/lib/backend.ts:5).

## 4. Use one shared personalization table unless a concrete need justifies per-product tables

The document proposes one table per product, while `Personalisation-form.csv` shows one shared JSON table. This needs a deliberate decision.

I recommend a shared table with approximately:

```text
personalizations
  order_id          primary key, foreign key → orders.id
  schema_version    required
  data              jsonb, required
  pin_hash          nullable, private
  submitted_at      nullable timestamp
  locked_at         nullable timestamp
```

Its primary key makes the relationship one-to-one and prevents one form being accidentally shared between unrelated orders. The order identifies the product/template, so the backend validates `data` against that template's versioned rules. The PIN hash is separate from the general display payload and must never appear in a public response.

Different JSON shapes do not require different tables. Separate per-product tables become useful when the data needs substantially different relational querying or constraints; the current examples do not demonstrate that need.

Define required fields, text lengths, accepted file types/counts/sizes and field names per template. Confirm every referenced upload belongs to this order. An arbitrary `storage_path` supplied by a customer must not allow them to use another customer's file. Use private storage, store durable object references, and issue authorized temporary access when appropriate. Do not store file binaries or expiring signed URLs as the permanent JSON value.

Lock standard content after final review/checkout. Any mutable gift PIN should use its separate authorized operation rather than unlocking message/photo/music edits.

Postgres `jsonb` guarantees valid JSON, not that it contains the right fields. [Supabase documents JSON Schema validation](https://supabase.com/docs/guides/database/extensions/pg_jsonschema); server validation is still necessary for ownership and file checks. [Storage access policies](https://supabase.com/docs/guides/storage/security/access-control) govern the objects independently of the JSON row.

## 5. Expand CUSTOM-ARTIFACT into a custom-request lifecycle

The five current custom columns describe a finished gift. They cannot represent the existing website's consultation request before a final URL, price or order exists.

Use a `custom_requests` table. A request may initially have `order_id NULL`; after an order is created, enforce `order_id UNIQUE REFERENCES orders(id)`. It should contain the request/customer reference, terms acceptance/version, agreed scope/revision terms, quoted amount, work status, design-start time, approval record/actor, release time, cancellation request/reason, and release-notification preference/contacts as needed by the flow.

This does not require storing WhatsApp conversations. It records the operational facts the dashboard must know.

The current notification choices distinguish **not chosen** from an explicit **No Notification**. Preserve that distinction, for example `NULL` versus `[]`. A custom release should follow approval and should not depend on a message being delivered when the buyer chose no notice.

Keep current ownership, final gift location and hosting in one authority—normally `orders` for this simplified model. Do not maintain another independently editable owner, amount, URL and personalization link in `CUSTOM-ARTIFACT`.

For a custom order, use `orders.source='custom'` and `product_id=NULL` unless custom work is intentionally a real catalogue product. A single `product_id` foreign key cannot point sometimes to the catalogue and sometimes to an unrelated custom-artifact table.

Current source: [custom intake](/home/Carbon/Local_E/Codex/FL-Website/app/components/CustomRequestDialog.tsx:80), [admin design/approval actions](/home/Carbon/Local_E/Codex/FL-Website/app/routes/admin.tsx:45), [notification choices](/home/Carbon/Local_E/Codex/FL-Website/app/components/AccountOrders.tsx:27).

## 6. Reviews can stay simple, with explicit permissions and one authoritative relationship

Your published-or-deleted, no-customer-edit design is workable. It does not require a draft/status column or `updated_at` merely for completeness.

Required rules:

- Unique review primary key; rating restricted to 1–5; nonblank bounded review text.
- Derive `author_id` from the verified session. Generate the author-name snapshot from the approved display-name policy rather than accepting an arbitrary impersonated identity.
- Default `is_featured=false`; ordinary users cannot insert a featured review or change this field. Only server-authorized enabled admins can feature/unfeature it.
- Allow the author to delete their own review, according to the chosen policy; an ordinary user receives no update operation. A repost is a new record and starts unfeatured.
- Return only public review fields, never joined profile email/WhatsApp details. Admin removal/reporting and submission rate limits are advisable for instantly public content.

Remove `orders.review_id`. Review deletion/reposting makes a second pointer stale or forces unnecessary order updates. Let the review own its relationship.

Choose eligibility before adding uniqueness: open signed-in reviews could use `(author_id, product_id)`; purchase-linked reviews need an eligible `order_id` and an explicit rule for purchaser versus current owner. Do not show a verified-purchase badge merely because a user or order ID exists.

Custom reviews need an explicit destination. They can be linked to a custom order and considered for homepage testimonials, but should not pretend a private custom artifact is a public catalogue product. Decide whether homepage featuring is intended to include those reviews.

Current product/homepage reviews remain sample fixtures. Their illustrative Helpful counts and verification badges are not reasons to add more tables without choosing those features. See [fixtures](/home/Carbon/Local_E/Codex/FL-Website/app/data/product-reviews.ts:10), [product reviews](/home/Carbon/Local_E/Codex/FL-Website/app/components/ProductReviews.tsx:80), [homepage](/home/Carbon/Local_E/Codex/FL-Website/app/routes/home.tsx:26).

## 7. Tie profiles and admins to actual Auth identities

Keep `profiles.id` equal to the Supabase Auth UUID, or add a required unique `auth_user_id` if a separate customer reference is retained. Use display references such as `FLUser-868` for humans rather than replacing the authentication identity without a mapping.

User-selected usernames are fine: define normalization, allowed characters/length and case-insensitive uniqueness. This changes the existing system-generated, immutable username contract and therefore requires coordinated SQL/API/profile-form changes.

Use verified Auth email as the login authority. If `email_address` is duplicated for display or caching, define how trusted Auth changes synchronize it; an editable profile email must not override account identity or recovery rights.

Removing WhatsApp verification is a valid decision. Still normalize the number and treat it as an unverified contact, never ownership proof.

Multiple admins need `user_id UNIQUE` (or as the primary key), an Auth relationship, `enabled`, creation/update times and a policy for who can add/remove administrators. No complex roles are required if all admins have identical powers. Protect against accidentally disabling/removing the last enabled admin, and record sensitive admin actions with the actor ID.

Current SQL enforces singleton admin membership and system usernames; the new CSV alone does not change that behavior. See [admin membership check](/home/Carbon/Local_E/Codex/FL-Website/supabase/migrations/20261107103631_essential_website_backend.sql:347) and [profile identity contract](/home/Carbon/Local_E/Codex/FL-Website/supabase/migrations/20261106161100_customer_profiles.sql:8).

## 8. Make hosting and deletion precise

Variable hosting is reasonable. However, months alone cannot express the current website's 24-hour free gift. Use `hosting_value` plus `hosting_unit` (`hours` or calendar `months`), or explicitly change that website offer.

Snapshot the initial entitlement on the order. Define the clock start, then make `expires_at` the authoritative deadline. The current website says readiness starts hosting. Its older concept also includes paid grace and renewal from the existing expiry; either carry those rules forward or explicitly replace them. Do not silently recompute old orders from today's product defaults.

Keep extension history when extensions are implemented so there is an explanation for each deadline change; payment details can be added later. Updating a deadline and scheduling deletion must not race. Cleanup must recheck the current order state immediately before irreversible deletion under a safe coordination mechanism.

`content_deleted_at` must represent completed content cleanup, not merely scheduled deletion. Removing JSON does not delete uploaded Storage objects. A retryable operation needs to remove the relevant objects/payload and record completion. Conversely, public gift access must stop at expiry even if physical cleanup is temporarily delayed. Preserve the order/reference and appropriately retained history when expiring content.

## 9. Add operational records only for the flows being supported

The following are missing from the supplied seven-table model:

| Record | Why it is needed | When |
|---|---|---|
| `support_requests` | The current Help page saves requests and the admin resolves them. | Retain for the currently connected flow. |
| `transfer_codes` | Hash, purpose, issue/expiry/consumption/revocation and order link; safe one-time guest claim/transfer. | Before guest claiming or ownership transfer is enabled. |
| Free allowance reservations/usage | Prevent concurrent requests, deletion or later delivery from bypassing a per-day free-gift allowance. | Before free claims are enabled. |
| Delivery attempts | Per-channel destination snapshot, attempt/result, provider reference and accepted time. A contact address alone is not evidence of delivery. | Before automated email/WhatsApp delivery is enabled. |
| Durable background jobs/outbox | Retry creation, delivery and deletion without duplicate side effects. Reuse the existing foundation where appropriate. | Before those automatic operations are enabled. |
| Admin/ownership history | Who changed membership, ownership, hosting, publication, featuring or custom release. | As multiple admins and transfer operations are adopted. |

These need not become six sophisticated subsystems. Keep small focused records, reuse the existing backend foundation, and add them at the activation point. Existing waitlists are explicitly deferred; they do not currently justify a new signup table.

## 10. Enforce permissions, integrity and deletion behavior

The supplied files do not define these rules. They are part of completing the architecture:

- Public reads: published product content and public reviews only.
- Customer reads/writes: their permitted profile/order/personalization operations. Purchaser history and current-owner gift control are distinct.
- Sensitive writes: pricing, paid/ready/delivered facts, expiry, ownership, admin membership and review featuring are trusted server/admin operations.
- A recipient gift link must not reveal order-management data or profile contacts. Public product data must not accidentally include private personalization/PIN hashes.
- Foreign keys for real relationships, primary/unique keys for identities, and checks for prices, enums, ratings and timestamps. Index actual access paths such as orders by purchaser/owner and reviews by product/date; foreign keys do not automatically create referencing-side indexes.
- Transactions for checkout plus personalization creation; atomic one-time claim/transfer; request deduplication; safe admin state changes.
- Decide account-deletion behavior explicitly: remove/anonymize appropriate personal data while retaining necessary order history. Do not cascade-delete all orders simply because an Auth account disappears. Referenced products should generally be unpublished rather than destroyed.

The current private-table/API boundary can be retained. If any tables are exposed through Supabase's Data API, define grants, RLS and permitted columns. A hidden admin button or `enabled` field alone does not protect a request. See [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) and [PostgreSQL constraints](https://www.postgresql.org/docs/current/ddl-constraints.html).

Backups, an actual restore procedure and failure monitoring belong to production operation. They are not extra business tables.

## Sample-data corrections before import

These are defects or omissions in the examples, not evidence about live customer data:

1. `Reviews` repeats primary ID `review-7233`.
2. A custom order refers to `zzz1`, while the supplied custom artifact is `zz1`; the tables also lack a clear common foreign-key target.
3. One order points to `review-7234`, absent from the supplied review rows.
4. The supplied profiles omit referenced owner/admin IDs. Either include those profiles or correct the examples; an incomplete sample export is possible.
5. The catalogue's `xxx1` conflicts with the existing website's Valentine Edition identity; its Melody row also contains Valentine thumbnail alt text.
6. `featured-icons` contains multiple JSON objects without enclosing array brackets. Multi-channel delivery cells also concatenate objects rather than storing one valid object. Use, for example, `{"email":"buyer@example.invalid","whatsapp":"+911234567890"}`.
7. Three personalization examples reuse `orders/order-123/...` despite belonging to different orders. Use order-bound upload references in working examples.
8. A guest example says six months of hosting but contains dates extending into the next year beyond that entitlement. Mixed slash date formats are ambiguous. Use typed `timestamptz` values and ISO timestamps for interchange.
9. Normalize headers to lowercase `snake_case`, remove leading/trailing spaces, and correct spelling. Import true SQL nulls rather than the literal text `"NULL"`.

## Minimal shape I recommend

Keep the seven core concepts, with clearer authority:

```text
Auth identity → profile → admin membership (optional)
                     ↘ orders ← products (standard orders)
                         ├─ personalization (one per order)
                         ├─ custom request (optional; may start before order exists)
                         └─ reviews (if order-linked eligibility is chosen)

products → reviews (for open product reviews, if that policy is chosen)
```

Ownership, expiry and final artifact location have one authoritative order record. Custom-only work facts remain in the custom request. Reviews and personalizations own their links to orders instead of adding reverse pointers everywhere. Add the operational records above only when activating the corresponding flows.

## Decisions to settle before writing final SQL

1. Can any signed-in customer review, or only an eligible purchaser/current owner? Is the limit one review per product per account or per order?
2. May custom-order reviews appear as featured homepage testimonials, and what public label should they carry?
3. Is one shared versioned personalization table acceptable, replacing the document's per-product-table proposal?
4. Does hosting still begin at ready/release, with 24-hour free hosting and paid grace, or are those existing website rules being changed?
5. Who may appoint/remove administrators, and are all admins allowed the same actions?

These questions affect constraints and permissions. They do not require a payment-table design.

## Supplied materials

- [Architecture document](</home/Carbon/Downloads/csv-database/Forever Link — database Architecture.md>)
- [Catalogue](</home/Carbon/Downloads/csv-database/FL-database - ARTIFACT.csv>)
- [Orders](</home/Carbon/Downloads/csv-database/FL-database - Orders.csv>)
- [Personalization](</home/Carbon/Downloads/csv-database/FL-database - Personalisation-form.csv>)
- [Reviews](</home/Carbon/Downloads/csv-database/FL-database - Reviews.csv>)
- [Profiles](</home/Carbon/Downloads/csv-database/FL-database - Profiles.csv>)
- [Admin membership](</home/Carbon/Downloads/csv-database/FL-database - Admin-user.csv>)
- [Custom artifacts](</home/Carbon/Downloads/csv-database/FL-database - CUSTOM-ARTIFACT.csv>)

No schema, customer data, application code or supplied file was changed. No tests or live database mutations were run.
