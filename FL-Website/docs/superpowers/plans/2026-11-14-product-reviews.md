# Product reviews implementation

Authorized scope: local implementation in the existing checkout, preserving unrelated edits. The supplied screenshot guides the review layout; cream, wine, and gold remain the site's theme. Owner-confirmed old-site purchases are genuine historical reviews.

1. Add a separate private legacy-review provenance path and private account votes; preserve native paid/released original-purchaser eligibility. Serve safe combined projections through the existing Edge Function, with verified purchase evidence, totals/averages, aggregate Helpful counts and viewer vote state. Test grants, authentication, idempotency and cleanup locally.
2. Preserve all 20 original legacy records in an auditable source snapshot. Generate repeatable operator-only import SQL using a stable source/original-ID key. Keep historical aggregate counts distinct from account votes. Test exact source preservation and retry behavior.
3. Update ProductReviews and its public type for conditional purchase badges and persistent Helpful actions. Share records between inline preview and native dialog; retain focus return/trapping, Escape/backdrop close, body scroll locking and reduced motion. Handle loading/error/retry, viewer changes and pagination without stale vote state.
4. Verify focused API/database/import tests, frontend/backend typechecks, and desktop/mobile Playwright interactions and screenshots. No production mutation, deployment, commit or push.
