# Product reviews

## Current activation state — 14 November 2026

The hosted and isolated local databases have migration `20261114073756` and all 20 historical reviews committed. Each of the five products has four historical reviews. The original Helpful snapshot totals 554, separately from new account votes. Hosted `foreverlink-api` version 35 serves the new review RPC and authenticated Helpful endpoint while preserving the previously deployed version 34 cover/delivery behavior.

The official website at `https://foreverlink.online/gifts/melody-secret` and the ordinary local server at `http://127.0.0.1:5173/gifts/melody-secret` now show the saved reviews and real ratings. Public API checks verified all five products; actual desktop/mobile page checks verified the official Melody Secret page and the ordinary local page. No production votes, orders or messages were created by these checks.

The review frontend, including Helpful controls, is published on Cloudflare Pages deployment `236dcee3-648f-4962-bb17-2ab6cdfd2807`. The release preserves the previously published frontend outside the review changes; unrelated local cover/admin edits were excluded. All 143 published asset files match the prepared release. Actual public page checks verified four saved reviews and Helpful controls on all five products, reload persistence, the signed-out sign-in message, desktop/mobile layout and no runtime errors. No production votes were created. The isolated website at `http://127.0.0.1:5175/gifts/melody-secret` also includes those controls and uses the local API at `http://127.0.0.1:55400`.

Product review reads include new purchaser reviews and the historical reviews confirmed by the Forever Link owner on 14 November 2026. Public records contain the attribution, product, rating, text, date, purchase verification, Helpful total and current account's vote state. They never contain order details, account IDs, voter identities or internal import provenance.

New customer reviews retain the existing eligibility rules: the original purchaser of a released paid gift, one review per purchaser/product. Historical reviews use a separate private import path; importing them creates no orders or accounts and changes none of those rules.

## Legacy review source

`data/legacy-reviews.json` preserves all 20 entries from `OLD-FL/FL-Website-Codebase/data-reviews.js`, including original IDs, product associations, reviewer names, ratings, exact text, dates and flags. Its source-file SHA-256 is recorded in the snapshot. The owner's confirmation is recorded as an operator attestation, separately from each old `isVerified` flag. Badges for these records reflect that owner-confirmed legacy purchase provenance.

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

Generating this artifact does not apply a migration, import reviews or deploy anything. The owner authorized live publication on 14 November 2026; the migration, import, API and frontend are now active as noted above. Safe deployment and verification evidence is recorded in `docs/PRODUCT-REVIEWS-RELEASE-20261114.json`.

## Helpful votes

Public readers can browse without signing in. A verified, permanent signed-in account may mark a review Helpful once through the authenticated Edge Function. The database stores one vote per review/account, and retries return the saved state without another vote. Deleting a review or an account removes its vote records. Native and legacy reviews share this behavior.

Run the focused import checks with:

```sh
node --test --test-isolation=none tests/legacy-reviews-import.test.ts
```
