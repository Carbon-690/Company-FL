# Forever Link — refined backend database architecture

Date: 9 November 2026  
Status: Proposed architecture for review. This document does not change the live database, approve new business policies, or imply that unfinished backend features work.

## 1. Recommendation

Refine the existing Supabase/Postgres database incrementally. Keep one product catalogue, one order per gift, one shared private artifact table for personalization, and the existing supporting tables for money, delivery, ownership and operations. Add reviews as the only immediately identified new table. Keep search in this database.

The five suggested CSVs are useful starting points, but they describe five parts of the backend rather than the whole backend. Payment attempts, refunds, custom production, delivery, guest claims, ownership transfers and free allowances need their own records. Combining them into the five tables would make the system harder to reason about.

The live metadata inspected for this review contains `public.profiles` and 17 tables in `foreverlink_private`. There are no live reviews or waitlist tables. The proposed working design therefore has 19 application tables, mostly already present. A waitlist table remains a later addition when its input rules are decided. Table count is a consequence of the responsibilities, not a target.

### Approaches considered

| Approach | Consequence | Recommendation |
| --- | --- | --- |
| Replace the backend with the five CSV tables | Loses necessary payment, custom-work, delivery and ownership distinctions, or pushes them into large nested fields | Do not use |
| Refine the existing tables and add reviews | Reuses established relationships and authorization, with focused improvements to catalogue data and artifact storage | Recommended |
| Separate personalization tables for every product and a separate search database | Every new template requires database changes; shared controls, deletion and search need more coordination | Defer unless a demonstrated requirement justifies it |

These are recommendations, not decisions attributed to the owner.

## 2. How the suggestions have been interpreted

The attached dashboard document is design input. Statements such as “we will create” are treated as proposals to evaluate, rather than authorization to create databases or alter the live system. Older concept rules remain relevant context, with conflicts called out below.

| Suggestion | Refined recommendation | Reason |
| --- | --- | --- |
| `Digital_Artifacts` stores titles, descriptions, prices and demos | Call this table `products` | These rows describe products for sale. An artifact is an individual customer's generated gift |
| `aa`/`bb` ID prefixes distinguish standard and custom products | Keep prefixes only as optional human naming conventions; use an explicit type/source field for behavior | IDs should not contain business rules that must be parsed throughout the backend |
| A null price means free | Prefer `0` for a free standard product and a positive integer for a paid one | Null can then mean genuinely unpriced, particularly a custom request awaiting a quote |
| All prices use INR | Use integer paise with currency `INR` | `6900` means ₹69.00. The sample order value `₹69` must not be stored in `amount_minor` |
| Hosting is in months | Use six calendar months for paid gifts and 24 hours for free gifts | The earlier product concept has a free-gift rule that months alone cannot express |
| Product status is only draft/published | Keep this two-state model | Withdrawing a listing must not delete existing gifts or order snapshots |
| Search/filter data should use a separate database | Keep descriptions and selected filters in `products` initially | There is no demonstrated need for a second datastore or duplicate product copy |
| Reviews exist only when published and cannot be edited | Keep immediate publication and delete/repost, with no draft/status/updated timestamp | This matches the proposed interaction. Abuse protection and admin removal can exist without drafts |
| WhatsApp does not need verification | Treat the saved number as an optional, unverified convenience contact | It must not authorize account recovery, ownership claims or protected actions |
| Multiple admins replace the singleton admin | Allow multiple enabled memberships keyed by Auth UUID | One small membership table is enough; granular roles and invitations can wait |
| Customers need a six-digit order ID | Add a six-digit support reference beside the internal UUID | A short support reference must not become an access credential or relationship key |
| Order status only means hosting active/inactive | Offer a derived hosting state while retaining order workflow information | An unpaid order, a gift awaiting delivery and an expired gift are different operational situations |
| Personalization and PIN hashes belong outside orders | Move them into the shared `artifacts` table | This separates private content from commerce without creating a table per product |
| Order hosting stores the customer's extended plan | Snapshot included hosting and store the actual expiry; record each extension as a payment | A single “current months” number cannot explain early renewals, grace or payment history |

Important changes from older requirements: multiple admins and unverified saved WhatsApp contacts are proposed revisions to the earlier owner-only/verified-contact concept. They have not been silently treated as previously confirmed policies. The new INR statement also resolves an older currency question for this proposal.

## 3. Overall model

```mermaid
erDiagram
    AUTH_USERS ||--o| PROFILES : has
    AUTH_USERS ||--o| ADMIN_USERS : may_authorize
    PRODUCTS o|--o{ ORDERS : selected_for
    ORDERS ||--o| ARTIFACTS : contains
    CUSTOM_TICKETS o|--o| ORDERS : becomes_commercial_order
    ORDERS ||--o{ PAYMENTS : receives
    PAYMENTS ||--o{ REFUNDS : may_refund
    PAYMENTS ||--o{ PROVIDER_EVENTS : reconciles
    ORDERS ||--o{ DELIVERY_ATTEMPTS : dispatches
    ORDERS ||--o{ ORDER_TRANSFER_CODES : issues
    ORDERS ||--o{ ORDER_OWNERSHIP_EVENTS : records
    PRODUCTS ||--o{ REVIEWS : receives
    AUTH_USERS ||--o{ REVIEWS : authors
```

An order has one gift and at most one artifact row. There is no shopping cart or `order_items` table in the current scope. A custom request exists before payment; it can later link to one commercial order. General orders own commercial, ownership and hosting facts; custom tickets own consultation and design-work facts.

`purchaser_id`, `current_owner_id` and `payments.payer_id` represent different relationships. They may initially contain the same account UUID, but they must not be merged. Previous owners retain only their own financial/history rights; they do not retain gift management.

## 4. The seven main application tables

### 4.1 `profiles`

Purpose: customer-facing account information. Supabase Auth remains the identity authority.

| Field | Type | Rule |
| --- | --- | --- |
| `id` | uuid, PK/FK to `auth.users.id` | Actual Auth UUID, not the sample alphanumeric value |
| `username` | text, unique, not null | Generated by the server; not an authentication credential |
| `display_name` | text, nullable | Optional customer-entered name |
| `whatsapp_number` | text, nullable | International phone format, not a numeric column; unverified |
| `created_at` | timestamptz | Server timestamp |
| `updated_at` | timestamptz | Useful for profile edits even though reviews are immutable |

Do not add an independently editable `email_address` column. Auth owns the verified account email. The authorized account API can return that email alongside the profile, and an admin lookup can query Auth through the server. Order-specific delivery email is a separate snapshot.

If the no-verification proposal is adopted, retire the existing `whatsapp_verified_at` field and references after checking dependent code. Storing a phone number does not prove ownership or consent to every type of message. No WhatsApp verification subsystem is proposed.

Keep the existing username format for now. A short username format can be considered separately, but changing it is not necessary to refine the database.

### 4.2 `admin_users`

Purpose: identify accounts permitted to operate the private admin dashboard.

| Field | Type | Rule |
| --- | --- | --- |
| `user_id` | uuid, PK/FK to `auth.users.id` | Existing verified account |
| `enabled` | boolean | Checked server-side for every privileged operation |
| `created_at` | timestamptz | Membership creation time |
| `updated_at` | timestamptz | Enable/disable time |

Remove `singleton` and its unique/check constraints only if multiple admins are adopted. Keep the singleton row in `settings`; that is an unrelated use of the same pattern.

Initially all enabled admins have the same operational permissions. Grant/revoke membership through a trusted operator process and record it in `admin_activity`. Do not add self-service invitations, designer roles or a role-permission matrix without a real need. Never authorize an admin from editable profile fields or user metadata.

### 4.3 `products`

Purpose: the catalogue entry, public presentation and offer defaults. This is the refined version of the proposed `Digital_Artifacts` CSV.

| Field/group | Type | Rule |
| --- | --- | --- |
| `id` | text, PK | Preserve existing product IDs and references; no need to replace them with UUIDs |
| `slug` | text, unique | Human-readable website route |
| `product_type` | text | `standard` or `custom`, if custom offerings are actually listed in the catalogue |
| `title`, `tagline` | text | Product name and product-card copy |
| `headline_description`, `description` | text | Bold introductory copy and fuller product-page copy |
| `feature_keys` | text array | Small list of supported semantic features; UI maps keys to icons |
| `price_minor` | bigint | Standard: required, `0` or greater. Custom: nullable before a negotiated quote |
| `currency` | text | `INR`, including zero-priced standard listings |
| `included_hosting_months` | integer, nullable | Paid launch offer: `6` |
| `included_hosting_hours` | integer, nullable | Free launch offer: `24` |
| `thumbnail_assets` | jsonb array | Ordered storage path/URL plus alt text, if multiple thumbnails are needed |
| `demo_url` | text, nullable | One public demo link initially |
| `template_key` | text, nullable for bespoke custom listings | Stable renderer key such as `melody-secret`; not a website URL |
| `status` | text | `draft` or `published` |
| `position` | integer | Sort by `position, id`; positions need not be unique |
| `created_at`, `updated_at` | timestamptz | Catalogue change tracking |
| Optional agreed filter fields | small set of text/array columns | Add only filters the storefront actually exposes |

The two hosting columns are mutually exclusive. This keeps “six calendar months” and “24 elapsed hours” explicit without introducing hosting-plan tables. Both paid standard and paid custom gifts retain the same six-month launch policy; custom price negotiation does not negotiate hosting. A custom listing, if used, carries that policy even while its design price is unquoted.

The CSV's `***` placeholders do not mean empty values. Feature/icon and thumbnail formats still need a content decision. The arrays above are proposed storage shapes, not an assertion that those fields were approved or populated. One demo URL is enough until there is an actual multiple-demo requirement.

Use `price_minor = 0` to derive free catalogue presentation. A custom product with a null price must say “Custom quote” and cannot enter the free-gift claim path. An order still retains a paid/free entitlement snapshot because its lifecycle must remain stable after a catalogue change.

The current `published` boolean and proposed `status` express the same fact. Choose `status` as the stored field if this naming is adopted, mapping `true` to `published` and `false` to `draft`; the API may continue to return a derived boolean for compatibility. Do not keep two independently editable publication fields.

Keep category and search in this database. Initially search the title, tagline and description, and filter on a small set of explicitly selected attributes. Do not invent occasion/category vocabularies now. If richer search later becomes necessary, a Postgres full-text index or a 1:1 search projection is a smaller next step than another database. A real many-to-many taxonomy can be added when category administration requires it.

Do not create template, feature, price-history, thumbnail or hosting-plan tables solely to normalize small display values. Do not build a database-driven form builder; each coded renderer can validate its own personalization schema.

### 4.4 `orders`

Purpose: one commercial gift transaction, its ownership and its hosting lifecycle.

| Field/group | Type | Rule |
| --- | --- | --- |
| `id` | uuid, PK | Internal relationship key, preserved |
| `reference` | text, unique | Existing references remain valid |
| `support_code` | text, unique | New six-digit customer support reference, if adopted |
| `source` | text | `standard` or `custom` |
| `product_id` | text, nullable FK | Required for a standard purchase; bespoke custom work need not have a fake catalogue product |
| `product_title`, `template_key` | text snapshots | Taken from the chosen catalogue version/accepted custom agreement |
| `template_version` | text/integer, nullable | Snapshot when a coded renderer version exists |
| `kind` | text | Immutable paid/free entitlement for this gift |
| `purchaser_id` | uuid, nullable FK | Original purchase account association; guest initially null |
| `current_owner_id` | uuid, nullable FK | Current management owner; guest initially null |
| `amount_minor`, `currency` | bigint/text | Initial agreed amount and `INR`; use `0` for free orders after migration |
| `status` | text | Order workflow, not hosting availability |
| `included_hosting_months` / `included_hosting_hours` | integer snapshots | Included entitlement at purchase; same exclusivity as product defaults |
| `original_delivery` | validated jsonb | Immutable original buyer-contact/channel snapshot |
| `operational_delivery` | validated jsonb | Current corrected buyer contacts; historical attempts remain separate |
| `request_subject`, `request_key`, `guest_hash` | existing restricted fields | Preserve scoped idempotency and guest checkout capability separation |
| `created_at`, `paid_at`, `ready_at`, `delivered_at` | timestamptz, milestones nullable | Distinct events |
| `expires_at`, `content_deleted_at` | timestamptz, nullable | Hosting deadline and confirmed cleanup completion |

Do not keep `personalization`, `pin_hash` or an independent authoritative `artifact_url` here after the artifact migration. Customer API responses can still include an authorized artifact URL by reading the linked artifact. A response field does not need a duplicate database column.

The order amount is the original sale agreement, not lifetime spending. Extra-work and renewal charges are separate payment rows. `paid_at` describes the initial verified paid milestone, not the most recent renewal.

Six-digit references: use a server allocation sequence in the range `100000`–`999999`, protected by a unique constraint. This gives 900,000 lifetime non-reused codes. Preserve old references and use `support_code` for new display/lookup. Never use `max(code)+1`, recycle codes, or treat a code as proof of ownership. At namespace exhaustion, move to a longer reference rather than overwrite or silently reuse a customer's code. Random six-digit codes would still require collision handling and would not supply access security.

Retain existing workflow labels unless an API migration is justified: `PAYMENT_PENDING`, `ACCEPTED`, `PAID`, `PREPARING`, `READY`, `CANCELLATION_PENDING`, `CANCELLED`. Expose “Delivered” from `delivered_at`; a second stored delivered flag is unnecessary. Payment outcomes come from `payments`, dispatch failures from `delivery_attempts`, and hosting state from dates.

For standard orders, require at least one valid buyer delivery channel. Profile edits must not change an existing order snapshot. Purchaser self-service contact correction stops at the first accepted gift-ready dispatch; later corrections are support-only. Custom notification contacts belong to the ticket and follow its different release cutoff.

### 4.5 `artifacts`

Purpose: private personalized content and the generated gift. This table already exists and can replace the proposed table-per-product design.

| Field/group | Type | Rule |
| --- | --- | --- |
| `id` | uuid, PK | Individual gift artifact |
| `order_id` | uuid, unique FK | At most one artifact row per order |
| `template_key`, `template_version` | text/version | Renderer identity from the order snapshot |
| `schema_version` | integer | Version of the personalization payload shape |
| `private_payload` | jsonb | Product-specific text/settings, validated server-side |
| `media_manifest` | jsonb | References to private storage objects, not file contents or permanent public upload URLs |
| `pin_hash` | text, nullable | Salted password-KDF result; null means no PIN |
| `share_token_hash` | text, unique, nullable before link allocation | Hash of a high-entropy gift-viewing capability |
| `artifact_url` | text, nullable | Restricted generated/external URL if actually needed; never the public demo |
| `access_epoch` | bigint | Revoke previously issued recipient sessions after PIN/security changes |
| `created_at`, `released_at` | timestamptz | Artifact creation and access release |

Create this row when accepting the checkout so personalization is saved before rendering starts. It may exist before the gift is ready. Standard content is locked after final review/checkout. Only permitted PIN/security controls remain editable afterward. Custom work follows recorded approval/admin release; post-release content replacement remains deferred.

For example, Melody Secret can store song/message fields, while another template stores photo captions, in the same `private_payload` column. The server selects the correct validator by `template_key` and `schema_version`, rejects unknown fields, limits sizes, and validates storage-object ownership. JSONB is appropriate for these small template-specific differences; ownership, money and timestamps stay relational columns.

Keep a renderer version that can interpret existing gifts. Catalogue template updates must not make previous payloads unreadable. A new template normally needs renderer code and a validator, not a new database table.

Private media goes in private object storage. A recipient endpoint must validate the gift capability, PIN session, release and expiry before returning content or short-lived media access. It must not return order contacts, payment data, PIN hashes or ownership-transfer codes. PIN changes invalidate existing sessions through `access_epoch`; ongoing media access is bounded by short-lived URLs.

A hash alone cannot recreate a share URL for a customer's dashboard or a later delivery. The existing backend leaves this unresolved. Before implementing recipient links, select one server-only recovery mechanism, such as an encrypted retrievable token alongside its lookup hash. Do the same analysis for redisplaying active TransferCodes. Do not replace this with the six-digit support code or silently promise redisplay from a hash-only record. Encryption keys belong outside tables and source control.

For an externally hosted custom page, a stored HTTPS URL alone does not enforce PIN or hosting expiry. Use controlled hosting/access checks, or keep the unsupported release path disabled. Do not claim expiry enforcement while a public external URL remains accessible.

### 4.6 `custom_tickets`

Purpose: consultation and custom production before and after the commercial order exists.

Retain the existing ticket fields: `id`, unique `reference`, `customer_id`, idempotency key, accepted terms version/time, workflow status, agreed scope, revision terms, negotiated amount/currency, nullable unique `order_id`, `design_started_at`, final approval fact/note/actor, `released_at`, original/current notification choices/contacts, cancellation request time, historical status at request, reason, refund entitlement and creation time.

The ticket quote is the current negotiated offer before checkout. The order is the accepted sale snapshot. Freeze quote changes once any persisted payment intent exists, including before provider-order creation or attachment; changing a live amount beneath an already-created payment request is unsafe. Additional agreed work needs a separately identified payment obligation, not an overwrite of the initial sale.

Keep ticket and general-order status ownership explicit: the ticket controls `REQUESTED` / `PAYMENT_PENDING` / `PAID` / `IN_PROGRESS` / `APPROVED` / `READY` / cancellation progress; the order controls shared commercial/hosting milestones. A single transactional command updates related milestones. Do not let separate admin screens freely edit both statuses.

The ordering customer remains attached to the ticket after a gift ownership transfer. A transferee receives gift controls, not someone else's consultation history, contacts or payments.

Full verified payment is required before Design Started. A valid cancellation request received while `PAID` records its original receipt time/state, preserves full-refund entitlement, and blocks starting design. Admin review does not erase that entitlement. Refund submission and provider-confirmed refund remain distinct.

Final customer approval is recorded before admin release. Release starts paid hosting and dashboard access immediately. Email, WhatsApp, Both or No Notification must be an explicit selection; selected notifications are enqueued automatically without gating access. Customer contact edits stop at release, even if sending fails. Discussion stays on WhatsApp; no duplicate website chat or revision-round tables are proposed.

### 4.7 `reviews`

Purpose: real product reviews and featured review selection. This is a new table, separate from existing illustrative frontend review data.

| Field | Type | Rule |
| --- | --- | --- |
| `id` | uuid, PK | Server-generated |
| `product_id` | text, FK | Standard reviewed catalogue product |
| `author_id` | uuid, FK | Verified signed-in account, derived server-side |
| `author_name` | text snapshot | Public review name at posting; never use account email |
| `rating` | smallint | Integer from 1 to 5 |
| `body` | text | Trimmed, bounded review text; rendered safely |
| `is_featured` | boolean, default false | Only admin can change |
| `created_at` | timestamptz | Server posting time |

Add a unique constraint on `(product_id, author_id)`: one existing review per account/product. Customer content has no update operation; the author may delete and repost. Deletion removes it from public reviews and featured results. No `status`, draft, soft-delete or `updated_at` field is needed for the proposed workflow.

Keep rating averages/counts as queries initially, not manually maintained product columns. Query featured rows from this table; a second featured-review table is unnecessary. Helpful votes remain local/illustrative until persistent voting is explicitly requested.

Recommended initial eligibility is a verified account, with server rate limits and admin removal for abuse. Whether submission additionally requires a completed purchase/free claim needs a product decision. Until that rule is chosen and enforced, do not mark reviews as “verified purchase.” Admin removal is a logged action, not a new customer review status. Reposting is subject to rate limits; it must not become a way to flood the feed.

Do not import sample frontend reviews as genuine customer evidence. Decide review retention/anonymization on account deletion before enabling live submissions; do not accidentally cascade public content or expose an orphaned author name contrary to the chosen policy.

## 5. Supporting tables: retain the responsibilities already present

These are small, purpose-specific records. They are necessary for the whole backend even though they were not included in the CSV suggestions.

| Table | Essential fields/responsibility | Main invariant |
| --- | --- | --- |
| `payments` | Order, payer account, purpose, amount/currency, provider order/payment IDs, captured state/time and receipt reference | A captured charge is immutable; ownership transfer does not move its payer's financial history |
| `refunds` | Payment, optional custom ticket, amount/currency, requested/submitted/pending/processed/failed state, provider refund ID and timestamps | Requested/submitted is not confirmed refunded; total committed/processed refunds cannot exceed the captured amount |
| `provider_events` | Unique provider event ID/type, linked payment, minimal verified normalized facts, processing/receipt time | Replayed events cannot capture, extend, refund or enqueue the same action twice |
| `jobs` | Kind, order/reference IDs, unique dedupe key, status, availability/lease, attempt count and safe error | One transactional outbox supports rendering, notices and cleanup; completion alone never proves delivery |
| `delivery_attempts` | Order, channel, purpose, destination snapshot, provider reference, outcome and accepted time | Every attempt keeps its own destination/outcome; a contact correction does not rewrite history |
| `free_reservations` | Stable allowance subject, India request date, optional order/account association, admitted limit, reserved/consumed/released state, timestamps | One accepted request reserves one slot; first accepted gift-ready dispatch consumes it once |
| `order_transfer_codes` | Order, code hash, purpose, issuance/expiry, active/consumed/revoked facts and timestamps | One current issued code; initial guest code has no automatic expiry, transfer code lasts seven days |
| `order_ownership_events` | Order, previous/new owner, event kind/time; related code where useful | Append a claim/transfer event in the same transaction that changes ownership |
| `support_requests` | Customer, optional order/reference, subject/message, status, idempotency and timestamps | Support references do not authorize access; keep internal notes private |
| `admin_activity` | Actor, action, affected record, time, safe change summary/reason | Append sensitive-action history without raw PINs, tokens, full payloads or unnecessary contacts |
| `settings` | Existing singleton: free-claim gates, busy period, nullable +6/+12 extension prices/currency | A small typed settings row; unset renewal price means unavailable, not free |
| `creation_requests` | Actor/subject, action, request key and timestamp | Preserve existing creation throttling and replay protection; it is not the free-gift allowance |

### Payments and extensions need a small amount of additional detail

Keep `purpose` values such as `purchase`, `custom_initial`, `custom_extra` and `extension`. For each extra-work or renewal purchase, persist an `obligation_key`/`request_key` so repeated API calls cannot create the same charge twice. A fresh, separately agreed purchase gets a new key. Preserve the unique initial-purchase rule.

An extension payment also needs `extension_months` constrained to `6` or `12`, plus `applied_at`, `previous_expires_at` and `new_expires_at`. On verified capture, lock the order, check the payer/owner and eligible lifecycle, add the purchased months to the current expiry, and record the application once in that transaction. This records renewal history without another subscription, hosting-plan or hosting-history table. If ownership changes while a renewal payment is pending, eligibility must be rechecked; do not silently apply an ineligible captured payment or lose it. Send such exceptions for reconciliation under a defined policy.

Preserve the existing captured-payment record as a payment intent/provider-order record. Use provider uniqueness and event history for individual failed retries; a separate payment-attempt table is unnecessary until reconciliation requires one. Failed or out-of-order events must never regress a captured payment.

For partial/multiple refunds, use one row per separately authorized refund operation and a unique request/provider key. The current `(ticket_id, payment_id)` uniqueness would prevent more than one custom refund against the same payment and must be revisited before that workflow is enabled. Verify refund totals under a payment lock, including in-flight commitments to prevent two concurrent over-refunds. Do not invent the standard-store refund policy.

### Free allowance remains an intentionally unfinished design boundary

The existing registered-user ledger uses `subject_id` as an Auth UUID and supports admitted limits of 2/3. Guest support needs a stable, server-controlled allowance subject that survives account association/deletion, support for the guest limit of 1, and a way to merge the guest reservation/usage with the registered total. This is an extension to the existing ledger, not something its present columns already solve.

The proposed responsibility stays in `free_reservations`. The guest identity/abuse method and reservation release conditions must be chosen before finalizing its additional columns or enabling guest claims. Do not use email equality as an ownership/identity rule, reset allowance on signup, invent a reservation timeout, or build fingerprinting by assumption. Serialize admission for each subject/request date so concurrent requests cannot oversubscribe the limit.

### Waitlists

When the intake decisions are made, add one `waitlist_entries` table for both programmes, with programme, appropriate contact/account fields, consent where relevant and submission time. Do not create separate creator/developer databases or marketplace tables. Required fields, account requirement and acknowledgement remain deferred; no active submission path is implied by this proposal.

## 6. Derived hosting and access states

Do not store an `active` boolean that goes stale with time. Compute a hosting state in the backend response from order facts:

| Condition, checked in this order | Hosting state |
| --- | --- |
| `content_deleted_at` is set | `deleted` |
| Gift is cancelled | `cancelled` |
| `ready_at` is null | `not_started` |
| Current time is before `expires_at` | `active` |
| Paid gift and before `expires_at + 7 days` | `grace` |
| Otherwise | `expired` |

This is a hosting projection, not the complete recipient access decision. A standard gift additionally requires `delivered_at`; a custom gift requires approved admin release. PIN/security checks apply separately. If cancellation/refund after release will revoke access, that policy must be decided rather than inferred from a refund row.

At standard Ready: start hosting, using the snapshotted six months or 24 hours. At the first provider-accepted gift-ready dispatch: set `delivered_at` once, unlock standard access, and consume a free reservation once. If both channels were selected, continue the second dispatch even after the first succeeds. A payment-confirmation message does not count as gift-ready delivery.

At custom release: start six months of hosting and dashboard access immediately. Enqueue only selected release notices. Their acceptance/failure does not gate access.

During paid grace: recipient viewing is locked, while the authenticated current owner retains PIN, transfer and renewal controls. A verified eligible renewal adds to the existing expiry, preserving URL/QR and the latest PIN. After the retention cutoff, recipient access stays locked even if cleanup is delayed. PIN/transfer/normal renewal controls must also enforce the eligibility deadline and must not become available simply because a worker has not yet set `content_deleted_at`.

Cleanup uses the existing job mechanism. Lock/recheck the order before committing cleanup so it cannot delete a just-renewed gift. Immediately deny further access when cleanup is committed, delete the private payload, PIN material and storage objects, and set `content_deleted_at` only once cleanup is confirmed. Keep retry state in the job; do not call content deleted merely because deletion was queued. For the simplest retention model, remove the artifact row after confirmed cleanup and keep the non-content order/payment history. No duplicate artifact deletion timestamp is required in the target design.

Free gifts have no grace or renewal. Their 24-hour expiry locks access immediately. Free-allowance usage survives content cleanup and must not be reset by removing the order/artifact. Exact physical retention periods for other nonfinancial records remain to be defined.

An unclaimed initial guest code may still associate the paid purchase history after content deletion. That action does not restore content or enable expired gift controls. A normal ownership transfer cannot bypass the deletion/retention cutoff.

## 7. Access boundaries and data integrity

Keep the existing boundary: browser → authenticated/validated Edge Function → restricted database business commands. Do not replace private-table access with browser calls simply because fields are easier to edit in a dashboard.

Public responses may contain published product presentation and published review projections. Own-profile access remains narrowly authorized. Order responses are explicit projections for the purchaser, current owner, past owner or payment payer. A generic `select *` response is inappropriate, particularly for artifacts, contacts and financial records.

RLS and grants must be considered together. Supabase documents that exposed tables need RLS and that editable `user_metadata` is unsuitable for authorization. Preserve server-only admin membership checks and keep service credentials off the frontend. See [Supabase RLS guidance](https://supabase.com/docs/guides/database/postgres/row-level-security).

Use private Storage buckets and appropriate object policies. Store object references, and issue bounded access only after gift authorization. See [Supabase Storage access control](https://supabase.com/docs/guides/storage/security/access-control).

Use database constraints for ordinary invariants: unique support/reference/provider keys, valid rating/amount ranges, real foreign keys, mutually exclusive hosting units and one artifact per order. Use transaction commands/locks for cross-row rules such as refund totals, allowance admission and transfer redemption; they do not belong in ordinary row `CHECK` constraints. See [PostgreSQL constraints](https://www.postgresql.org/docs/current/ddl-constraints.html).

Tighten lifecycle validation as handlers are added: a ready order must have a valid later expiry; standard delivery cannot precede readiness; paid initial readiness requires verified payment, and custom release additionally requires recorded approval. Row-local timestamp checks belong in constraints, while payment/approval relationships are checked by the transactional command. An invalid or missing expiry must fail closed rather than accidentally grant access.

Keep `timestamptz` for event times, and derive the allowance `request_date` using `Asia/Kolkata`. Prices use integer paise, never floating-point money or currency-formatted strings. Trim CSV headers, use `snake_case`, distinguish SQL null from the text `NULL`, and parse actual booleans/timestamps. Example IDs in the CSVs are placeholders, not valid replacement Auth UUIDs.

Index actual lookup paths: purchaser/owner and payer histories, order foreign keys, provider identifiers, support codes, product review feed, due jobs and hosting cleanup candidates. The unique `(product_id, author_id)` review constraint and a `(product_id, created_at)` index serve different queries. Start with these paths; do not add every possible JSON/search index before measuring a need.

Keep payment/refund and accounting references from cascading with profile or artifact deletion. A deleted account may null its live Auth relationship while preserving financial facts and required historical attribution. Account deletion/re-registration must not automatically reassign old payments by email. Profile rows can follow Auth deletion independently. Contact snapshots, media, provider-event facts and internal notes need their own retention policy; permanent financial history does not mean permanent retention of every piece of personal content.

Transfers and guest claims are atomic: validate code/expiry and eligibility, lock the code/order, update ownership and any permitted initial purchaser association, append history, and consume the code once. Opening an already current owner's own valid link does not consume it. Because a time-based partial index cannot automatically advance with the clock, an expired code still stored as active must be revoked/retired transactionally when a replacement is issued; do not rely on a scheduled expiry job for correctness.

## 8. Incremental adoption order

This is a proposed implementation sequence, not a migration executed by this review.

1. Confirm the policy revisions and naming below. Preserve existing account, product, order and payment IDs and old reference lookups.
2. Add catalogue presentation/hosting fields and reviews. Backfill known catalogue values; leave uncertain icon/asset content for review. Keep frontend illustrative reviews clearly separate from real submissions.
3. Adopt price `0` for free standard products/orders, if agreed. Update database checks, serializers, API types, admin editing and frontend pricing together. Existing code currently expects free amount/currency to be null; a database-only change would break that contract. Catalogue `kind` can become a derived response value rather than a stored duplicate.
4. Move personalization/PIN into `artifacts`. Backfill existing accepted checkouts, including those not yet rendered. Change readers/writers together, compare the affected flows, then remove old columns and old duplicated deletion state. Do not perform a destructive drop before verifying the move.
5. Add support-code allocation without replacing internal UUIDs or invalidating historical references. Apply multi-admin and profile contact changes if adopted, including dependent triggers/UI code.
6. Finish renderer validation, private media, capability recovery/display and recipient access before enabling checkout that promises a completed gift. Keep guest/free/renewal paths gated until their specific rules and handlers exist.
7. Finish accepted delivery, allowance conversion, atomic transfer/renewal, provider reconciliation and cleanup using the existing jobs/events structures. Add waitlists only after their intake rules are settled.

Only affected verification is needed: catalogue publication/price snapshots, profile/admin authorization, review create/delete/feature permissions, personalization privacy/migration, and lifecycle/payment invariants touched by each step. Important scenarios include duplicate webhook capture, two simultaneous free admissions, cancellation racing Design Started, code reuse, renewal racing cleanup, partial-channel delivery, and payer history after transfer. A saved schema or successful migration is not evidence those workflows are operational.

## 9. Decisions to settle before implementation

| Decision | Recommended position / current boundary |
| --- | --- |
| Free pricing | Use `0`; reserve null for genuinely unquoted custom work. Preserve paid/free order entitlement snapshots |
| Personalization structure | One shared `artifacts` table with coded validators and versioned JSONB |
| Admin and WhatsApp revisions | Multiple equal enabled admins; optional saved WhatsApp stays unverified and never authorizes account recovery |
| Support reference | Six digits beside UUID, with a documented 900,000-code capacity and longer-format transition |
| Review eligibility | Verified account initially; decide whether completed purchase/claim is additionally required and define deletion retention before live use |
| Guest free identity and reservation release | Still open. Do not enable guest claims or choose release timeouts by assumption |
| Link/code recovery | Select a server-only retrievable-secret mechanism before implementing stable redisplay and retries |
| Renewal and refund edges | Extension amounts still unset; pending-payment ownership changes and post-release refund/access effects require a policy |
| Retention and operational sending | Decide contact/content retention and practical retry behavior before production; do not invent reminder schedules |

The architecture can be reviewed as a whole now. These boundaries prevent the design from pretending that undecided business behavior is already specified.

## 10. Source material and verification scope

User proposals, read without modifying them:

- [Admin-user CSV](</home/Carbon/Downloads/csv-database/FL-database - Admin-user.csv>)
- [Digital_Artifacts CSV](</home/Carbon/Downloads/csv-database/FL-database - Digital_Artifacts.csv>)
- [Orders CSV](</home/Carbon/Downloads/csv-database/FL-database - Orders.csv>)
- [Profiles CSV](</home/Carbon/Downloads/csv-database/FL-database - Profiles.csv>)
- [Reviews CSV](</home/Carbon/Downloads/csv-database/FL-database - Reviews.csv>)
- [Dashboard Architecture](</home/Carbon/Downloads/Forever Link — Dashboard Architecture.md>)

Existing project context:

- [Website concept](/home/Carbon/Local_E/Codex/FL-Website/docs/product/WEBSITE-CONCEPT.md)
- [Essentials migration](/home/Carbon/Local_E/Codex/FL-Website/supabase/migrations/20261107103631_essential_website_backend.sql)
- [Profile migration](/home/Carbon/Local_E/Codex/FL-Website/supabase/migrations/20261106161100_customer_profiles.sql)
- [Backend contract notes](/home/Carbon/Local_E/Codex/FL-Website/supabase/backend-contract-notes.md)
- [Backend design](/home/Carbon/Local_E/Codex/FL-Website/docs/superpowers/specs/2026-11-07-essential-backend-design.md)

Read-only live verification on 9 November 2026: confirmed the active Forever Link project, listed application tables/RLS metadata, and inspected column metadata for profiles, products, orders, artifacts, payments and free reservations. This verifies the schema observations above, not current runtime/provider behavior. No customer-row export, live write, migration, code change, commit, push or deployment was performed. This architecture document is the only authored deliverable.
