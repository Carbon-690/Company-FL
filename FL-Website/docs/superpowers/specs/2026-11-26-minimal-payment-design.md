# Minimal payment screen — approved design

Approved by the user on 26 November 2026 after reviewing the desktop/mobile design image.

## Goal

Reduce cognitive friction in the third personalisation step by making payment the only remaining task. Remove the personalisation and delivery recap sections completely. Earlier steps remain accessible through the existing stepper and back navigation.

## Approved presentation

- Keep the existing warm ivory background, burgundy action colour, DM Serif Display headings and DM Sans body text.
- Use a single centred payment card on desktop; show a compact product thumbnail, title, included hosting duration and the hosting start condition.
- Use the paid heading **Complete your order** and description **We’ll prepare your gift after payment.** Adapt these truthfully for free gifts and full-discount confirmation.
- Hide optional coupon entry behind **Have a coupon?**. Keep applied discounts and checkout recovery visible.
- Show the actual order total and one primary action. On desktop the action sits inside the card; on mobile the same action sits in a fixed bottom dock with safe-area padding.
- Keep **Personalisation is final once you continue to payment.** beside the paid action and **Secure payment via Razorpay** below it. Adapt finality/reassurance for confirmation without payment.
- Remove the large product sidebar, repeated draft-save banner and decorative review copy from this step.

## Scope and constraints

Preserve existing payment, coupon, guest sign-in, free-gift, finalisation, retry, pending-status and recovery behaviour. Server/catalogue values drive amount, currency and hosting; ₹69 and six months in the design image are examples. Do not change provider integration, backend schema, pricing or the first two steps. No new dependencies. Publishing and merging are separate from preparing the implementation.

## Approach

Use an action slot in PaymentStep so the route retains ownership of the one payment handler. Add an opt-in coupon disclosure to the shared CouponControls component, leaving account checkout’s presentation intact. Scope new CSS to the payment stage. This matches the approved compact card and avoids duplicating desktop/mobile payment controls.
