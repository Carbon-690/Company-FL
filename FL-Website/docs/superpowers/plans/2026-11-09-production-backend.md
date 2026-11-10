# Forever Link production backend implementation plan

> **For agentic workers:** Execute the approved requirements in parallel by subsystem, integrate through the service-only `fl_production` RPC, and verify focused permissions and lifecycle invariants.

**Goal:** Connect the existing website to the complete surrounding backend while keeping payments and actual artifact templates deferred.

**Architecture:** Preserve Supabase Auth users and existing private tables. Add migrations rather than reset data; keep the authenticated Edge API as the public boundary and service-only SQL transactions as the authority for state and ownership. Public catalogue and review projections contain no customer contacts or gift secrets.

**Tech stack:** React Router, TypeScript, Supabase Auth/Postgres/Storage/Edge Functions, scheduled durable jobs.

**Spec:** `/home/Carbon/Local_E/Codex/FL-Website/docs/architecture/DATABASE-ARCHITECTURE-REVIEW-2026-11-09.md` plus the approved decisions carried in the implementation handoff.

## Global constraints

- No sample customers/orders/reviews imported. Preserve existing Auth accounts and data.
- Payment collection and real artifact creation/release/delivery remain unavailable until their actual integrations exist.
- Six-digit order support references are unique identifiers, never credentials.
- Hosting starts at release: free exactly 24 hours; paid calendar months snapshotted at order creation.
- One versioned personalization per order; private order-bound uploads; hashed PINs; irreversible content locking.
- Reviews require actual paid purchase and release; one per purchaser/product, custom one per order; delete/repost only; new reviews unfeatured.
- Users select normalized usernames; verified Auth email owns account identity. WhatsApp contact is unverified.
- Admins may appoint verified accounts; nobody can remove/disable another administrator. Existing membership remains.
- Focused tests only: permission boundaries, race/idempotency guards, entitlement snapshots, expiry/cleanup, and affected UI.

## Review focus

- Simultaneous commands must not duplicate orders, spend allowance twice or consume a transfer twice.
- A former owner/purchaser must not gain another owner's private personalization or uploads.
- Expired gifts must stop access even while physical cleanup is retrying.
- Catalogue edits must leave existing price/template/hosting snapshots intact.
- Neither browser fields nor legacy endpoints may fabricate payment, release, delivery or review eligibility.

### Task 1: Core lifecycle and operations

- [x] Add shared personalization/upload metadata, immutable snapshots, six-digit references, release-based hosting, custom lifecycle, free reservations, transfer capabilities and leased cleanup/delivery jobs.
- [x] Override legacy state mutations through service-only `fl_production`; route community actions to `fl_community`.
- [x] Add rollback-only SQL verification covering ownership, locking, idempotency, entitlement snapshots, expiry and transfer reuse.

### Task 2: Catalogue, profile, reviews and membership

- [x] Add validated database product content from the existing five products without swapping IDs.
- [x] Replace generated usernames/WhatsApp verification dependencies, preserve admins and prohibit peer removal/disable at the database boundary.
- [x] Add purchaser-only immutable reviews and safe public projections; replace homepage/product fixture reviews with real records and empty states.
- [x] Verify grants, review eligibility/uniqueness/featuring and admin membership rules in a rolled-back transaction.

### Task 3: Website customer/admin workflows

- [x] Connect profile username, draft/personalization/private upload/locking/transfer screens and custom brief/quote/consent flow.
- [x] Connect admin catalogue, custom/support operations, review featuring and admin appointment.
- [x] Check affected desktop/mobile screens and typecheck/build once integration settles.

### Task 4: API and runtime operations

- [x] Whitelist and normalize new commands, derive hashes/one-time secrets on server, enforce verified actor and private Storage access.
- [x] Run leased cleanup/notification worker with explicit unavailable artifact/payment behavior; install database scheduler and safe secret storage where available.
- [x] Test malformed/spoofed requests, disabled deferred integrations, Storage isolation and worker completion truthfulness.

### Task 5: Apply, deploy and record evidence

- [x] Review additive migrations and preserve pre-change inventory; apply in dependency order.
- [x] Run rollback SQL checks against actual schema; deploy API; confirm live public/private boundaries and advisories.
- [x] Document operational configuration, recovery, retention and remaining external dependencies; distinguish frontend deployment and commits from local implementation.

## Decisions and progress

- Existing branch `feat/foreverlink-backend` was clean at start; continuing in the explicitly requested repository.
- Initial live inventory: 3 Auth accounts/profiles, 1 order, 1 enabled administrator, no custom tickets, no Storage buckets. No reset or fixture import.
- "realise" interpreted as release, as directed. Review eligibility excludes free claims because they are not purchases; current ownership never grants purchaser eligibility.
- Implementation approval is already granted; no additional architecture approval cycle.

- Completion evidence is recorded in `docs/BACKEND-STATUS.md`. Backend migrations/API deployed; frontend hosting and operational external configuration remain explicitly separate.
- Release-based calendar-month arithmetic uses the project database UTC time convention; the free allowance request date uses Asia/Kolkata.
- Worker tokens are one-use/two-minute credentials; signed delivery callbacks, rather than send acceptance, establish delivery.
