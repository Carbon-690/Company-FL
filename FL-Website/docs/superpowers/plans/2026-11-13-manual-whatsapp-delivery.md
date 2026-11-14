# Manual WhatsApp Delivery Implementation Plan

> Execute inline, keeping existing uncommitted delivery work intact. Use the executing-plans, test-driven-development and verification-before-completion skills in proportion to this change.

**Goal:** Email manual WhatsApp gift-delivery requests to the approved inbox with a prefilled chat CTA and truthful manual-send status.

**Architecture:** Bind logical WhatsApp jobs to an internal Resend email. Preserve durable dispatch and signed receipt handling while separating internal email delivery from the operator's manual send.

**Tech Stack:** React, TypeScript, Supabase PostgreSQL/Edge Functions, Resend, Playwright.

**Spec:** `docs/superpowers/specs/2026-11-13-manual-whatsapp-delivery.md` (workflow approved in chat).

## Constraints and review focus

- Inbox: `rudr137p@gmail.com`; no browser-supplied inbox or raw gift tokens in queue/projections.
- Encode the complete gift URL, including its fragment, inside the WhatsApp draft.
- Internal email acceptance/delivery must never mark WhatsApp delivered.
- Only verified enabled admins may mark a current, active, accepted request sent; repeat marking is idempotent.
- Superseded contacts, expired gifts, unavailable releases and Test Mode cannot send or complete manual work.
- No production changes or real sends; preserve ordinary recipient emails.

## Tasks

- [x] Add failing sender/worker and SQL tests for the manual request, fixed inbox, URL encoding, receipt separation and admin authorization.
- [x] Add the migration, versioned internal email, enabled-channel configuration, and validated admin action. Test against the isolated local database and provider doubles.
- [x] Update customer status/copy and admin completion controls; add focused desktop/mobile interaction checks.
- [x] Run affected tests, frontend/backend typechecks and build; inspect screenshots and document activation settings.

Execution notes and verification results will be recorded here. No separate agents or worktree are needed for this existing uncommitted feature.

## Results

- Backend: 107 tests pass. Local gateway/transport: 10 tests pass.
- Delivery browser suite: 20 desktop/mobile checks pass. After the final email viewport adjustment, the four affected email/admin checks pass again; mobile and desktop screenshots were inspected.
- Five rollback-only SQL contracts pass: manual WhatsApp, gift link delivery, receipt inbox, channel controls, and production delivery.
- Frontend/backend typechecks and production build pass; `git diff --check` is clean. Delivery test files are included in the backend typecheck.
- The new migration is applied and recorded in the isolated local database only. The complete local gift verifier was updated but not rerun; focused SQL, transport and browser checks cover this change.
- Author review checked fixed-inbox authority, raw-token handling, HTTP dispatch fences, request-email receipt separation, admin authorization, stale contacts, expiry, idempotent resend and failed-email replacement. No independent review is claimed.
- Browser plugin is not available; repository Playwright tests provide rendered verification. The sandboxed local-transport run crashed in Node; rerunning with loopback access passed all 10 tests. No application fix was needed for that execution constraint.
- No commit, push, production deployment or real message send. Activation instructions: `docs/MANUAL-WHATSAPP-DELIVERY.md`.
