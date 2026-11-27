# Product reviews

Original purchasers of released paid gifts can review the eligible product once per purchaser and product. Custom reviews are per eligible order. Public reviews use the safe review projection. Historical records have separate import provenance and an owner attestation.

Run the commands below from the website directory with the [isolated gift stack](../engineering/local-gift-development.md) for local application.

## Legacy review source

[The legacy review snapshot](../../data/legacy-reviews.json) preserves all 20 entries from `OLD-FL/FL-Website-Codebase/data-reviews.js`, including original IDs, product associations, reviewer names, ratings, exact text, dates and flags. Its source-file SHA-256 is recorded in the snapshot. The owner's confirmation is recorded as an operator attestation, separately from each old `isVerified` flag. Badges for these records reflect that owner-confirmed legacy purchase provenance.

Each imported record retains its source, original ID, original object and attestation privately. The `(source, original_review_id)` constraint makes repeated identical imports a no-op. An attempt to change the original object or attestation is rejected. An unknown product rejects the transaction rather than silently dropping a review.

`helpfulVotes` is a historical aggregate snapshot, stored separately from new account votes. Displayed Helpful totals add that snapshot to newly recorded votes. Repeat imports neither add those counts again nor create voter accounts. Old aggregate data cannot establish whether a current account voted on the old website; the once-per-account rule applies to votes recorded by the current service.

## Generate and apply locally

After applying the product review schema migration to a local database, generate a reviewable SQL artifact:

```sh
node scripts/import-legacy-reviews.mjs --out /tmp/foreverlink-legacy-reviews.sql
```

The generator validates the source and every entry. It never connects to a database or reads credentials. Existing output files are not overwritten. With no arguments it writes SQL to stdout; `--help` describes the available options.

Inspect the artifact, then apply it only to the local gift stack using its operator connection:

```sh
docker exec -i supabase_db_foreverlink-gifts-local psql -U postgres -d postgres -v ON_ERROR_STOP=1 < /tmp/foreverlink-legacy-reviews.sql
```

The private `foreverlink_private.import_legacy_reviews(source, reviews, attestation)` function is restricted to the database operator. Browser and service roles cannot call it. It returns `imported` and `existing` counts. For the original snapshot the first run returns 20 imported reviews; a repeat returns zero imported and 20 existing. Both runs preserve the same Helpful totals and review dates.

The generator produces SQL for review. The [14 November release record](../history/releases/PRODUCT-REVIEWS-RELEASE-20261114.json) contains the dated import, API, and frontend evidence.

## Helpful votes

Public readers can browse without signing in. A verified, permanent signed-in account may mark a review Helpful once through the authenticated Edge Function. The database stores one vote per review/account, and retries return the saved state without another vote. Deleting a review or an account removes its vote records. Native and legacy reviews share this behavior.

Run the focused import checks with:

```sh
node --test --test-isolation=none tests/legacy-reviews-import.test.ts
```
