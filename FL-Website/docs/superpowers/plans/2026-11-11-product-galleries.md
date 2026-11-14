# Product Galleries Implementation Plan

> **For agentic workers:** Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Admin-managed product thumbnails backed by storage, rendered per product.
**Architecture:** Ordered media records projected as `gallery: {id,url,alt}[]`; first image synchronizes the existing cover. Dedicated admin media actions authorize and verify uploads before publication. Gallery saves are independent from product detail edits.
**Tech Stack:** React 19, React Router, TypeScript, Supabase Postgres/Storage/Edge Functions, Node tests, Playwright.
**Spec:** `docs/superpowers/specs/2026-11-11-product-galleries-design.md`

## Global Constraints

Preserve the dirty working tree, including catalogue labels. Work in this checkout without git operations so existing edits remain reviewable together. No new dependencies or website publication. Activate the gallery database and Edge API in the existing Supabase project so the admin upload flow works. Limit images to JPEG/PNG/WebP, 5 MiB each, 10 per product.

## Review Focus

- Non-admin callers cannot create, complete, delete or reorder media.
- Reordering/removing a currently viewed card image cannot leave stale selection or broken artwork.
- Empty galleries never revert to hardcoded cross-product artwork.
- Gallery saves cannot discard unsaved product text.
- Failed uploads/deletions stay understandable and retryable.

### Task 1: Backend and migration

Files: new media migration, focused SQL tests, Edge handler/storage/validation and focused API tests.
Interfaces: `admin.catalog.media.prepare/complete/update/delete`; product projection `gallery`; update receives ordered `images: {id,alt}[]`.
- [x] Add API/SQL tests and observe relevant failures.
- [x] Implement admin authorization, storage bucket, media lifecycle, projection and cover synchronization.
- [x] Run focused backend tests and local SQL checks when available.

### Task 2: Admin and customer UI

Files: new AdminProductGallery component/styles; AdminProductEditor, backend types, gifts mapping, Storefront and cover handling in GiftDetail.
- [x] Add browser tests for upload, isolation, order/cover, removal, failure and empty galleries; observe failure.
- [x] Implement gallery manager and consume saved product images with accessible controls.
- [x] Verify desktop/mobile interactions, page health and screenshots using Playwright (Browser plugin not available).

### Task 3: Integration verification

- [x] Run frontend/backend typechecks, build and focused API/browser/SQL checks.
- [x] Review only the gallery change; resolve material issues and report any environment limitations.
- [x] Record implementation and validation status below; leave changes uncommitted.

## Progress

Design approved in chat. Backend delegated with an explicit contract; frontend implementation in primary agent. Existing local edits are preserved. No existing project dependency installation or whole-site baseline audit is needed.


## Hosted activation and upload repair

The first implementation was interrupted before deployment. On resumption, the user reported `Unknown API action.` during upload. Inspection confirmed hosted API version 15 did not recognize the new actions, and neither the media table nor RPC existed. Applied migration `20261111083120_product_catalog_media.sql` and deployed `foreverlink-api` version 16, preserving its existing JWT-gateway setting and handler authentication. A live unauthenticated upload request now returns `SIGN_IN_REQUIRED` instead of `UNKNOWN_ACTION`; the user confirmed that their authenticated upload succeeds.

The admin now clears the upload progress notice on errors, handles duplicate-file responses when retrying a lost upload response, and recovers hidden deletions after a refresh through the admin-only pending endpoint.

Verified: 10 focused gallery browser cases pass across desktop/mobile, 72 backend tests pass, both typechecks and production build pass. An additional existing admin/storefront run had 27 passes and 7 failures: two rely on the removed cross-product secondary artwork; the remainder concern older placeholder/404 expectations and scroll restoration. These are recorded without adopting unrelated behavior changes.

## Remaining existing-cover transfer

Custom uploads are stored in `foreverlink-catalog`. Existing bundled covers were backfilled as legacy references and still require transfer. The server-only utility `scripts/migrate-catalog-artwork.mjs` is prepared and its byte-validation tests pass. Automatic approval review rejected deployment of a temporary privileged import endpoint because it would expand backend access; it was not deployed. Actual transfer remains pending a safe authenticated import path. No website publication, commit, or push occurred.
