# Website and backend operations

Run website commands from `FL-Website/`. See the [beta checkpoint](beta-status.md) and [release history](../history/releases/) before changing a hosted environment.

## Configure and build

- Start from the [browser environment example](../../.env.example) and the [server environment example](../../supabase/.env.example). Browser configuration uses the intended public Supabase URL and publishable key. Provider credentials and webhook signing settings belong in private server configuration.
- Verify the intended Auth Site URL, Google and email-code settings, and allowed callback URLs. Auth email templates use the literals maintained by the [email design system](../design/email-design-system.md). Auth SMTP and transactional order delivery have separate settings.
- With Python 3 installed, run `npm run package:website -- /tmp/foreverlink-pages-UNIQUE` with an unused output path. By default the packager runs the Pages build, including the public catalogue snapshot and prerendered routes, then writes the public client package, manifest, and ZIP. It validates the public production configuration and excludes the server build, local-gift stack, and private files. Use `npm run build:pages` for a standalone build.
- Check sitemap, robots, metadata, product and route status, and the private-route noindex response. Use `npm run test:seo` and the focused Pages/browser checks where the release affects these contracts. Older performance and SEO measurements are in [historical reports](../history/reports/).

**Store order.** Direct visits to `/gifts` start in the order published with the Pages build. The catalogue refresh updates prices and removes unavailable gifts. It appends new gifts so existing cards stay in place during a reorder. Searches, filters and new in-app visits use the latest catalogue order. After changing the order in Admin, a fresh Pages build and release will update the opening order for direct visits.

## Deploy and verify

1. Confirm the intended Supabase project, Cloudflare Pages project, and gift registries. Compare hosted migration history with [versioned migrations](../../supabase/migrations/). Record source version and a recovery point before applying an applicable migration.
2. Deploy the complete [Edge Function directory](../../supabase/functions/foreverlink-api/) with its existing internal authentication setup. Keep compatible API, database, and client changes in their required order.
3. Publish the checked public Pages package. Gift renderers use their own release manifests and template registry entries. Preserve older versions required by existing orders and links. Every gift launch requires the [WhatsApp preview check](gift-delivery.md#required-whatsapp-preview-check-for-every-gift-launch) before publication.
4. Verify the affected public route, Auth callback, catalogue, API capability and migration state. Use synthetic results for local verification. Record provider events and real outcomes only from the corresponding scoped acceptance check.
5. Add dated evidence for each deployed surface. Handle provider activation through [checkout and payments](checkout-and-payments.md) and [gift delivery](gift-delivery.md).

## Worker and recovery

The scheduled worker obtains a short-lived, one-use credential from the database. Monitor Admin Operations, the worker request log, and persisted attempts. A successful HTTP response can contain work that still needs repair. Job claims use leases and bounded retries.

If an incident risks repeated external writes, pause the affected admissions or schedule using the authorized operating controls and let in-flight attempts settle. Reconcile ambiguous payment or delivery outcomes with provider records. Retry only work that the system identifies as eligible. Check the next scheduled run before reopening traffic.

Expiry cuts off public access independently of physical cleanup. Cleanup fences conflicting actions, waits out outstanding upload capabilities, removes referenced Storage objects, and then records deletion. Paid private grace and free expiry use the saved order rules. Abandoned draft cleanup follows the current lifecycle migration.

## Backup, accounts, and administrator recovery

Verify the database restore point and a separate Storage recovery copy before a consequential migration. Short-term private migration snapshots cannot recover deleted Storage objects. Prefer a compatible prior API release or a small forward correction, reconcile legitimate writes made since the backup, and preserve purchase and audit history.

Account deletion is an operator-supported request. Verify the authenticated identity, revoke active sessions, review orders and retention obligations, and use fenced content cleanup. Preserve necessary financial and audit records. Administrator membership and compromised-account recovery follow the audited server and Auth procedures.

For source changes, use `npm run typecheck`, `npm run typecheck:backend`, `npm run test:backend`, affected browser checks, and the relevant transaction-rollback assertions in [Supabase tests](../../supabase/tests/).
