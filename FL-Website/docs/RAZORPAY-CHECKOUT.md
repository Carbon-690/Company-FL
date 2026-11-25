# Razorpay checkout foundation

10 November 2026. The active approach is the existing Forever Link codebase, Supabase project and database, with **Razorpay Test Mode initially**. The earlier separate-project proposal was superseded; no test Supabase project was created.

## Implemented behavior

Signed-in original purchasers can lock version-2 standard personalization, review the saved amount and delivery details, then use the same checkout from personalization or My Account. The server uses the order's saved INR price; the browser cannot supply a price. Free products never open Razorpay. Custom payments, extras, renewals, subscriptions and refunds remain deferred.

`payments.begin`, `payments.verify` and `payments.status` use the authenticated API envelope. `/webhooks/razorpay` accepts signed provider events. Internal ledger operations are service-only through `public.fl_payment(text,uuid,jsonb)`; browsers cannot call it directly.

Provider-order creation uses one durable local claim. Concurrent begins reuse the same payment. A definitely rejected request can retry; an ambiguous provider timeout cannot create another order automatically. Callback HMAC verification uses the persisted provider order, followed by an API fetch. Only captured evidence confirms payment. Authorized payments remain pending. Status refresh reconciles existing provider attempts without creating a new order. Signed webhooks verify the exact raw bytes and merchant account, and reject mismatched order, amount, currency or event identity. Capture cannot regress after a late failure or authorization; replaying an already recorded event does not reapply it.

Because test and real records share the database, starting a test checkout explicitly tags the order and ledger. **Test capture never sets the real order's `paid_at`, starts hosting, releases a gift, qualifies a purchaser review or queues a real payment notification.** A database constraint and release/worker guards enforce that separation. Test orders cannot silently become live orders later; use a fresh order when production payments are separately enabled. Private preparation/owner previews remain possible under their existing access rules.

The frontend reports confirmed capture, pending confirmation, ambiguous setup, modal dismissal and recoverable failures separately. A closed modal is not proof of payment failure; refresh status before retrying. Existing captured test payments survive account reloads. No payment success is inferred from a frontend callback alone.

## Test Mode acceptance checkpoint

On 10 November 2026 the user privately configured the test API pair, account ID, separate webhook secret and automatic capture, then enabled the checkout flag. The hosted catalogue reports `payments_enabled:true` and `payments_mode:test`. The user confirmed a test payment works; a read-only database check found one captured test payment, three accepted signed test webhook events and zero test orders with real paid/ready/release/delivery/expiry timestamps. Credentials and raw payment/customer data are not recorded here.

Genuine interrupted-checkout recovery and a failed/dismissed attempt still need acceptance. Existing fixture coverage does not establish those real-provider outcomes. Main website publication, real payment support and actual gift/notification delivery remain separate work.

## Private Razorpay setup

The connected Razorpay plugin is read-only. It cannot generate credentials or register webhooks. Never send provider secrets in chat, add them to browser configuration, commit them or print them in logs.

1. In the [Razorpay Dashboard](https://dashboard.razorpay.com/), select **Test Mode**. Generate the test key pair and obtain the merchant account ID (`acc_…`). The key ID must start `rzp_test_`; the matching secret stays server-side.
2. Configure automatic capture for Test Mode. This implementation observes capture; it does not add a manual capture API.
3. Add a Test Mode webhook for:

   ```text
   https://wbmymigalgpaictdhxhq.supabase.co/functions/v1/foreverlink-api/webhooks/razorpay
   ```

   Select `payment.authorized`, `payment.captured`, `payment.failed` and `order.paid`. Create a distinct webhook secret; it is not the API key secret. Test and live webhook registrations are separate.
4. In the existing [Supabase project](https://supabase.com/dashboard/project/wbmymigalgpaictdhxhq), configure these **Edge Function secrets**, privately:

   | Name | Value |
   | --- | --- |
   | `RAZORPAY_MODE` | `test` |
   | `RAZORPAY_KEY_ID` | Your test public key ID |
   | `RAZORPAY_KEY_SECRET` | Matching private API secret |
   | `RAZORPAY_WEBHOOK_SECRET` | Secret from the test webhook registration |
   | `RAZORPAY_ACCOUNT_ID` | Your merchant account ID |
   | `FL_PAYMENTS_ENABLED` | `true`, after the other values are configured |

   Leave existing Supabase, worker and notification configuration intact. The API reports test checkout unavailable unless all required settings match. Live mode and `rzp_live_` keys are refused by this implementation.
5. Reload the local website so its catalogue capability refreshes, sign in, and use a paid version-2 standard draft. Review and lock it, then choose **Pay in test mode**. The current paid catalogue products are Melody Secret and Valentine Edition; product pricing still comes from the database snapshot. Do not change Hold's free price for testing.
6. Complete a genuine Razorpay test transaction and verify captured state and signed webhook acceptance, then check callback-loss status recovery and one failed/dismissed attempt. Capture and signed webhook recording were verified at the checkpoint above; genuine recovery and failed/dismissed acceptance remain pending.

Only use Razorpay's published test instruments. No real charge or gift delivery should result from this phase.

## Ambiguous setup recovery

An `unknown` setup state means the gateway may have created its order before the response was lost. Status refresh deliberately does not create a replacement. An operator should inspect the Razorpay order identified by receipt `fl_<local-payment-UUID>`, verify its exact amount/currency and matching test account, then repair the association through a reviewed service-only operation. If there are conflicting provider orders or captures, reconcile them before any new attempt. Do not clear the claim or blindly repeat provider order creation.

Key/account rotation also requires reconciling outstanding attempts; an order bound to another key/account is refused. Historical financial records are retained. Do not delete ledger records merely to reset checkout.

## Checks and release boundaries

### Coupon Payment Links

Apply the coupon migration and deploy the Edge Function before admitting new coupon checkouts. In the isolated test environment, set `RAZORPAY_MODE=test`, `FL_COUPONS_TEST_MODE=true` and `FL_COUPONS_ENABLED=true` with the test merchant credentials. Put the test site's HTTPS origin in `FL_PUBLIC_SITE_URL` and `FL_ALLOWED_ORIGINS`. Test coupon inventory is separate from live inventory.

Add `payment_link.paid`, `payment_link.partially_paid`, `payment_link.expired` and `payment_link.cancelled` to the relevant mode's existing Razorpay webhook. Check a captured discounted order (including an exact ₹1 total), a 30-minute expired link with no attempts, a pending payment at expiry, and recovery by refreshing through My Account. Check ₹0 fulfillment separately with the local SQL fixture. [Payment Link webhooks](https://razorpay.com/docs/webhooks/payment-links/)

Keep `FL_COUPONS_ENABLED` off in production until those checks pass. After admission is enabled in live mode, the existing worker also reconciles outstanding links when admissions are paused. Expiry ends the checkout window. If Razorpay still shows an unresolved attempt, the slot remains held until reconciliation. Admin Coupons lists late captures requiring operator review.

Relevant checks are `npm run test:backend`, `npm run typecheck`, `npm run typecheck:backend`, `npm run build`, the focused checkout/product/recipient Playwright files, and `supabase/tests/razorpay_pipeline.sql` in a rollback transaction. The SQL suite uses synthetic accounts inside its rollback and leaves no fixture users behind. Provider/browser fixtures establish behavior under controlled evidence, not real gateway acceptance.

Website source/build, website publication, live database migration, Edge Function deployment, artifact publication/activation and real Razorpay acceptance are separate steps. See `NEXT-CHAT-HANDOFF.md` for the current verified state. Main website publication and live payment activation are not implied by a local build.

## References

- [Standard Checkout and signature verification](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/)
- [Create provider orders](https://razorpay.com/docs/api/orders/create/)
- [Webhook validation, duplicates and ordering](https://razorpay.com/docs/webhooks/validate-test/)
- [Generate API keys](https://razorpay.com/docs/payments/dashboard/account-settings/api-keys/)
