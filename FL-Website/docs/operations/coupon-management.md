# Coupon management

**Phase 1 · Deployed 22 December 2026.** Open [Admin → Coupons](https://foreverlink.online/admin#coupons). Use **Refresh** to reload the catalogue, usage counts and payment exceptions. The list defaults to unarchived offers. Search by code or campaign and filter by status, eligible gift, category or a day in the schedule. A gift can belong to several categories. Storewide offers match each eligible category.

## Create and review

1. Select **Create coupon** and enter a unique code or choose **Generate code**. Codes are case-insensitive. Campaign name and notes stay in Admin.
2. Choose percentage off, amount off, fixed selling price or free gift. For example, ₹20 off a ₹99 gift leaves ₹79. A fixed price of ₹49 charges ₹49. A percentage cap limits savings. A minimum price excludes lower-priced gifts before the discount is applied.
3. Select all eligible Store gifts, specific gifts, or any of the selected categories. All and category offers follow future eligible catalogue changes. Check the gift-by-gift preview. Prices use whole paise, rounding the discount down. Every applicable gift must become cheaper and still cost at least ₹1 unless the coupon explicitly covers 100%. Set a higher minimum to exclude cheaper gifts.
4. Choose all customers, first-time buyers, returning buyers or selected account emails. A previous confirmed purchase of a paid Store gift in the same payment mode counts, including full coupon coverage. Free claims and custom orders do not count. The verified purchaser account determines eligibility. Use the buyer’s account email for a private offer, never the recipient’s delivery address. Guest previews show estimated prices and reserve nothing.
5. Enter total uses and uses per account. Each limit can be unlimited. The per-account default is one. A first-purchase offer always allows just one. One order can have only one pending or redeemed coupon. For a single compensation gift, choose the specific gift and account, full coverage, one total use and one use per account.
6. Dates use India Standard Time. A blank start means immediately. A blank end means no expiry. The end is exclusive. For a Saturday and Sunday promotion, end at midnight at the start of Monday. Confirm the weekday and time in the preview.
7. Review the offer and choose **Create coupon** or **Schedule coupon**. The maximum displayed savings use current catalogue prices and the total use limit. This estimate is not an enforced campaign budget.

## Manage an offer

- **Edit** changes future uses. The code stays fixed. Existing reservations and completed orders keep their original prices. A stale edit requires reopening the latest version. **Duplicate** copies the rules into a new form and clears the code and dates.
- **Pause** blocks new uses. **Archive** also hides the coupon from the default list. To recover it, filter by Archived, choose **Restore**, check the rules and then **Resume**. Archived codes stay reserved.
- **Delete** appears only in **Archived**. Check the code, then choose **Confirm delete** or **Cancel**. Deletion permanently removes the offer from the manager and prevents restoration or code reuse. The database keeps a record for payment links, order history and auditing. Redeemed and pending totals still include deleted offers.
- Active includes offers expiring in the next 72 hours. Scheduled, paused, archived and expired coupons have zero uses available now. Fully redeemed means all uses are complete. Remaining uses held means pending payments occupy the remaining slots. Only payment reconciliation can release a hold. If prices or publication change and no current gift qualifies, the list shows No eligible gifts. See [checkout recovery](checkout-and-payments.md).
- Coupon definitions are shared between payment modes. Test and live usage counts are separate. Full coverage can only confirm a gift in live mode. Never test an offer against real orders.

## Release and verification

The [archived coupon deletion migration](../../supabase/migrations/20261222123001_delete_archived_coupons.sql) went live on 22 December 2026 with `foreverlink-api` v60 and Pages deployment `469dc7f9-ffb8-4049-b216-4cf280174c8b`. All eight coupons, including six archived offers, and five checkout attempts were preserved. The production API rejected unsigned and incomplete deletion requests. Deletion tests use disposable data.

On 22 December 2026, Supabase recorded migration `20261222121401_versatile_coupons` and activated `foreverlink-api` v59. Cloudflare Pages published deployment `43df474f-2455-45f3-a541-216712ceadb4`. The eight legacy coupons retained their percentage and one-use-per-account defaults. All five existing attempts had matching price snapshots. The live Admin and checkout assets matched the packaged build. No live payment was made for this verification.

Use the [release guide](release-and-backend.md). Apply [the migration](../../supabase/migrations/20261222121401_versatile_coupons.sql) in migration order, then the matching API and frontend. Do not enable new rules while older Admin clients are still being used to manage offers. The migration preserves existing percentage offers, snapshots previous quotes and keeps the original per-order constraint. Per-account limits are enforced under the same coupon row lock used for the total limit.

Run the [rollback-only SQL fixture](../../supabase/tests/checkout_coupons.sql) against an isolated migrated database. Also run the coupon API tests and desktop/mobile tests in admin-dashboard, checkout and personalisation-journey. Recheck the existing payment recovery path when releasing alongside unpaid checkout changes. Local fixture success does not establish live Razorpay acceptance.
