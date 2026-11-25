# Minimal Payment Screen Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans for this focused change; a fresh reviewer checks the whole diff before delivery. Steps use checkbox syntax for tracking.

**Goal:** Implement the approved compact desktop payment card and mobile payment dock without changing checkout behaviour.

**Architecture:** Keep the route as the owner of payment state and its sole primary action. PaymentStep renders product/pricing and places that action in a responsive wrapper. CouponControls gains an opt-in disclosure that never conceals recovery state.

**Tech Stack:** Existing React 19, React Router 7, TypeScript, CSS and Playwright.

**Spec:** `docs/superpowers/specs/2026-11-26-minimal-payment-design.md`

## Global Constraints

- No new dependencies or backend/payment-provider changes.
- Amount, currency and hosting remain dynamic.
- Exactly one payment action at either viewport.
- Preserve guest sign-in, free gifts, ₹0 coupons, pending/expired/retry recovery and reduced motion.

## Review Focus

- Coupon errors or reservations must remain visible and must not enable an unintended full-price charge.
- A free gift or zero-total coupon must use confirmation language and never open ordinary paid checkout.
- Mobile dock, coupon input, sign-in panel and long product names must not overlap or cause horizontal overflow.
- Optional editing/back navigation preserves draft fields despite removing review sections.
- The shared account checkout keeps its existing coupon behaviour.

## Task 1: Payment presentation and safe optional coupon entry

**Files:** Modify `app/components/personalisation/JourneySteps.tsx`, `app/components/personalisation/draft-store.ts`, `app/routes/personalise.tsx`, `app/components/CouponCheckout.tsx`, `tests/personalisation-journey.spec.ts`; create `app/components/personalisation/payment-checkout.css`.

**Interfaces:** PaymentStep consumes the existing product/draft/coupon state and a route-owned ReactNode action. CouponControls consumes an optional `collapsible` boolean, default false, and optional controlled expansion. The journey saves the expansion choice with its draft so sign-in redirects preserve coupon entry.

- [x] Add a responsive payment-surface regression covering one visible CTA, readable totals, hidden optional entry, navigation back to saved delivery, and no mobile overflow/dock overlap. Extend existing coupon tests to open the disclosure and retain backend assertions.
- [x] Run the focused new regression against baseline; expect failure because the new payment surface/disclosure does not exist.
- [x] Implement the approved layout, dynamic summaries, one action slot, conditional copy and safe coupon disclosure. Keep recovery notices outside the collapsible entry.
- [x] Update obsolete review-text selectors while retaining assertions that submitted delivery, music and PIN data are preserved.
- [x] Run TypeScript, build, backend and relevant desktop/mobile browser checks; document legacy account-suite drift.
- [x] Render and inspect desktop and mobile screenshots using the real application with intercepted test services; verify a narrow viewport and expanded coupon state.
- [x] Obtain an independent diff review, address material findings and rerun affected checks.
- [x] Prepare the verified feature-branch change and pull request description, including test evidence and limitations. Keep merge and production deployment separate.

## Verification — 26 November 2026

- `npm run typecheck`: passed.
- `npm run build`: passed.
- `npm run test:backend`: 159 passed, zero failures.
- Playwright: 70 passed, zero failures. This includes the complete personalisation journey suite and the two current shared-coupon account scenarios, each on desktop and mobile Chromium.
- Visual and geometry checks cover the default card, expanded coupon entry, one primary action, 320px-wide portrait, short landscape, and reduced motion.
- Independent review findings addressed: focus/reveal sign-in, retain coupon entry through a real Google callback, and show the order's original hosting term when the catalogue changes. Regression cases cover email-code and Google sign-in, and a one-month order with a twelve-month current catalogue.

Browser selection:

```sh
npx playwright test tests/personalisation-journey.spec.ts tests/checkout.spec.ts \
  --grep 'personalisation-journey|account recovers an existing discounted checkout|account review applies a coupon' \
  --workers=4 --reporter=line
```

The local runner used an isolated Chromium executable and a local-only configuration with a loopback host and static-asset readiness URL. Tests intercept external authentication, API, uploads, and Razorpay boundaries; they make no real charges. The product-entry test follows the actual Back to gift link so its existing browser boundary mocks also cover the catalogue navigation.

The remaining legacy account checkout tests expect direct Continue/View order actions for unpaid drafts. The current account UI uses View draft and routes v2 drafts into the personalisation journey. This unrelated test drift remains unchanged; both current account coupon cases pass on both viewports.
