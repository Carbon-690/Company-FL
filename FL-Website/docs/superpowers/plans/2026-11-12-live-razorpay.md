# Live Razorpay activation implementation plan

**Goal:** Accept verified live payments on the existing website, then prepare the purchased gift and queue its email through the deployed delivery pipeline.

**Scope source:** `docs/NEXT-CHAT-LIVE-RAZORPAY-2026-11-12.md` and the explicit implementation/deployment request in this chat. Work in this checkout to retain the existing uncommitted delivery work. No commit or push.

**Architecture:** Extend the existing mode-bound ledger and provider service; reuse `wake_paid_gift`, gift preparation/release and delivery receipt handling. Keep the legacy Razorpay endpoint bound to test credentials and use a separate `/webhooks/razorpay/live` boundary. The current `RAZORPAY_MODE` chooses new checkout mode; credentials and webhook processing remain separate for both modes.

## Constraints

- Historical Test Mode orders and captures never acquire real paid entitlement.
- Prices remain server-owned INR; callbacks need HMAC plus provider capture verification.
- Keep durable setup claims, ambiguous-request fencing, idempotency and monotonic capture.
- Keep email enabled and WhatsApp off. Never put secrets in browser code or documentation.
- Verify production Auth redirects before enabling live admission. User performs any validation charge after reviewing the order and amount.

## Tasks

- [x] Add ledger migration and rollback assertions for live binding, capture-to-paid/job admission, test isolation, retries, duplicate/conflicting events and delayed failures.
- [x] Add failing provider/API tests, generalize service mode and credentials, keep separate webhook routes and advertise the actual active checkout mode.
- [x] Add client/UI tests and exact response/key/mode checks; show live preparation separately from payment confirmation and historical test results.
- [x] Run backend suite, typechecks, affected desktop/mobile checkout tests and local SQL rollback checks; review the integrated change.
- [x] Verify cancelled production Google OAuth flow returns to the production callback (302, checked this chat).
- [x] Apply the reviewed migration, deploy the complete API and publish the inspected static package to the existing projects.
- [x] Confirm private live setup, activate mode, inspect production capabilities and invalid-signature boundaries.
- [ ] Guide the user through a fresh reviewed live purchase.
- [ ] Verify capture, gift release, email acceptance and signed receipt independently; record only the facts actually observed.

**Current dependency:** publication and live activation checks succeeded. Both receipt endpoints reject invalid signatures, catalogue advertises live, email is enabled and WhatsApp is off. The user has been asked for a fresh order reference and amount before personally paying. The controlled real capture/delivery check remains pending. No synthetic capture was written to production.
