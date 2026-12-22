# Checkout and payments

Use the server’s saved order, provider ledger, and advertised payment capabilities. The catalogue supplies the amount and hosting term. The checkout reference shows example values.

## Standard checkout

- Confirm the saved delivery choices and locked personalisation. For an ordinary purchase, the checkout opens Razorpay for the server-provided amount. Capture can be confirmed through verification or status reconciliation. Pending authorisation and a dismissed payment window need a status check before another attempt.
- A captured live purchase authorizes fulfilment and the purchaser payment notice. A test capture belongs to the isolated test ledger. It does not grant real release, hosting, customer review, or delivery rights.
- For a free claim, follow the server’s free admission and allowance rules. Use a new eligible order when switching from test to live acceptance.

## Coupons

See [Coupon management](coupon-management.md) for eligibility, scheduling, usage limits and Admin actions.

The **Coupon code (optional)** field can preview an eligible offer before sign-in. The preview retains the buyer’s place through sign-in. A verified account rechecks the offer and reviewed totals on the saved order. Previewing a code does not reserve a redemption.

When a buyer closes Razorpay, checkout checks the existing payment. A saved, unpaid order can still use a coupon. The buyer keeps the same order, delivery details and locked personalisation. If a check is interrupted, use **Check payment status** before retrying. An authorisation, pending payment or uncertain checkout setup blocks the switch.

Before replacing a full-price checkout, the API checks Razorpay’s [payments for the order](https://razorpay.com/docs/api/orders/fetch-payments/) and [order details](https://razorpay.com/docs/api/orders/fetch-with-id/). The database rechecks the original payment under the order lock and marks it `superseded_purchase` only when it accepts the new checkout. The old Razorpay order may still receive a payment from another tab. Review any late authorisation or capture in **Admin → Coupons → Payments needing attention** against both provider records. A late event on the old payment never triggers a second fulfilment or an automatic refund.

Release the [migration](../../supabase/migrations/20261222115114_coupon_after_unpaid_checkout.sql), the matching API and then the storefront together. Test with the [rollback fixture](../../supabase/tests/coupon_after_unpaid_checkout.sql) before release. Keep receipt handling for superseded payments active even if new coupons are paused.

A positive discounted total opens a Razorpay Payment Link. Zero-charge fulfilment for a verified full discount is live-mode only. Test and live coupon inventories and outcomes stay separate. Resuming the order refreshes the existing attempt. An expired link can still have an unresolved provider attempt, so status and redemption availability come from reconciliation.

## Provider setup and acceptance

1. Use the intended deployment and the complete credential group for its mode. Configure the key ID, private key secret, account ID, and independent webhook secret in the private Edge Function settings. Names and examples are in [the environment example](../../supabase/.env.example). Explicit mode groups are `RAZORPAY_TEST_*` and `RAZORPAY_LIVE_*`. The older unqualified group belongs to the mode encoded in its key. Keep all fields in the same group.
2. Keep the two webhook boundaries. `/webhooks/razorpay` and `/webhooks/razorpay/test` remain Test Mode. `/webhooks/razorpay/live` uses the live account and signing secret. All are relative to the deployed Edge Function. The standard checkout handles `payment.authorized`, `payment.captured`, `payment.failed`, and `order.paid`. Coupon checkout also uses the `payment_link.paid`, `payment_link.partially_paid`, `payment_link.expired`, and `payment_link.cancelled` events.
3. Reconcile the intended migration, API, and website versions before enabling new checkout. Set the applicable `RAZORPAY_MODE` and `FL_PAYMENTS_ENABLED` in the authorized environment. Live payment availability also requires ready customer email. In the isolated test checkout, `FL_COUPONS_TEST_MODE=true` uses the test coupon inventory. Coupon admission also checks `FL_COUPONS_ENABLED`, mode alignment, and an allowed HTTPS return origin in `FL_PUBLIC_SITE_URL`.
4. Use the approved environment and fixtures for acceptance. Check a normal capture, missing callback and resumed status, a dismissed or failed attempt, discount capture including the minimum supported amount, and link expiry with and without pending provider work. Record the provider and order result separately. Actual live payment is an explicit purchaser action. For a full discount, use the [rollback-only coupon database fixture](../../supabase/tests/checkout_coupons.sql) to verify local zero-charge fulfilment.

## Recovery

For an unknown setup result, preserve the existing provider-order claim and reconcile the order with provider evidence. The standard provider receipt uses the saved payment reference. Match the recorded account, mode, amount, and currency before repairing the binding. An authenticated refresh checks the existing attempt. For refunds, adjustments, or late coupon captures, use the recorded state and the applicable operator procedure.

Pausing new admissions does not settle in-flight payments or cancel the obligation to reconcile accepted provider events. Preserve the old key/account binding until outstanding attempts are resolved. See [API actions](../engineering/api.md) and the [November live Razorpay record](../history/releases/LIVE-RAZORPAY-RELEASE-20261112.json).
