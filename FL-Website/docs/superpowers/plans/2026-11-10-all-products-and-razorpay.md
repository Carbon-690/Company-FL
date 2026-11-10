# All product personalization, then Razorpay

The user's 10 November instruction supersedes the separate-test-project proposal. Work in the existing website/backend/database, preserve existing Hold behavior and unrelated WIP, extend all four other products first, then implement Razorpay. Their follow-up explicitly retains **Razorpay Test Mode initially**. No separate project is to be created.

## Shared contracts

Template/schema version 2 for each new integration; existing version-1 orders are preserved. All strings are plain text. Uploads are ordered private UUID references, never signed URLs in stored content.

- Hold: unchanged recipient/sender <=120, message <=10000, optional final_message <=1000, exactly 3 photos, optional scalar music UUID.
- Promises (`promises-i-made`): recipient <=120, exactly 5 promise strings <=1000 each and exactly 5 photos.
- Warm (`warm-of-kiss`): exactly 5 photos; its fixed wording/music remain template content.
- Melody (`melody-secret`): recipient <=120, message <=10000, optional instagram username <=30 matching `[A-Za-z0-9._]+`, ordered optional music UUID array with at most 2 items. No personal photo fields.
- Valentine (`valentine-edition`): recipient/sender <=120, message <=10000, exactly 5 photos, required calendar dates first_meeting, first_date and proposal_date in YYYY-MM-DD, required promise <=1000 and bucket_list <=2000, optional final_message <=1000. PIN is server-side, never a field in recipient payload.

Empty drafts can save; final locking validates required fields, exact media counts/types, valid calendar dates, unique media and order ownership/readiness. Use namespaced product forms; legacy schema-1 editor remains intact.

## Execution

1. Add product-aware form/types and focused desktop/mobile coverage. Product adapter implementation may run in parallel in disjoint artifact directories; root owns the API/migration contract.
2. Extend private schema validation, immutable generation payload/manifest and recipient projection to all five version-2 templates. Keep token/PIN/epoch, session duration, payment/free admission, release/hosting and dispatch boundaries.
3. Adapt four static artifacts to the Hold loader, with bounded hydration, safe text/URLs, clean initialization/disposal and missing/invalid-link states. Package root and /v2/ copies reproducibly. No customer data in public bundles.
4. Run focused form/API/artifact checks and SQL rollback behavior checks, then apply additive schema migration and API updates to the existing project. Registry activation requires actual checked artifact publication to the intended product projects/domains; never fabricate release identities or enable an unverified release.
5. Build Razorpay initial standard-purchase checkout in existing code/API/database, using server price snapshots, purchaser/locked-content gates, durable provider-order setup, signed callback verification, API-confirmed capture, signed raw-body webhooks and idempotent monotonic recording. Keep custom payments/renewals/refunds deferred.
6. Because Test Mode shares the real database, identify test orders/payment attempts explicitly at creation and keep test capture from satisfying real paid-release/hosting/review/notification eligibility. Fail closed on legacy untagged records or a mode mismatch. Free Hold remains unaffected. Do not reinterpret a test capture as real money.
7. Connect final-review/payment UI and resumable account checkout. Expose test labels, pending confirmation, failed/dismissed recovery and captured status. Keep live collection disabled and secrets private until separately configured.
8. Run frontend/backend typechecks, relevant backend tests, focused desktop/mobile flow checks and build. Review changed boundaries once. Record precisely local code versus applied DB/API, artifact publication, credential configuration and real provider acceptance.

## Validation focus

- Product fields and ordered media match native rendering; replacement/deletion cannot silently detach selected uploads.
- Legacy/Hold preview still works; locked historical content is never silently converted.
- Non-Hold recipient requests cannot access another template/order, and PIN/session/media access remains private.
- Real invalid-link denial and fixtures have separate evidence; fixtures do not establish actual personalized/provider success.
- Test payments cannot start real fulfillment, notification or hosting in the shared database.
- Lost callback, duplicate/unordered webhook, failed-then-successful attempts, concurrent begin and ambiguous provider timeouts do not duplicate chargeable orders or regress capture.

## Decisions and progress

- In-place work is intentional: the user's current instruction targets the real codebase, including uncommitted Hold integration. A fresh HEAD worktree would omit that foundation. No staging/restoring of unrelated changes.
- Separate-project design is superseded; retain it only as historical proposal, not current instructions.
- Implementation authorized directly by the user's revised scope. No repeat design/plan approval stop is needed; ask only for genuinely missing external configuration or an action the tool specifically blocks.

## Completed state

All implementation steps in this plan are complete. Four product artifacts were published and activated under the user's explicit approval; the existing database migrations and API version 7 are applied. Focused checks, typechecks and build pass. The user privately configured Razorpay Test Mode and confirmed payment works; one captured test payment and three signed webhook events are recorded without real release/hosting entitlements. Genuine interrupted/failed/dismissed recovery acceptance, main website publication and the production post-payment journey remain separate next steps. See `docs/NEXT-CHAT-HANDOFF.md` for evidence and release boundaries. This checkpoint does not activate real charges.
