# Forever Link backend setup and operations

Project: **Forever Link**, reference `wbmymigalgpaictdhxhq`. Reuse this project and preserve its existing Auth users/real records. The approved implementation extends the existing private schema and service-only API; it does not reset the database or import illustrative customer CSV rows.

See [backend status](../docs/BACKEND-STATUS.md) for implementation/deployment evidence and [API.md](API.md) for contracts. Local files, an applied migration, a deployed function and a published website are separate release steps.

## Database and function source

Apply the versioned migrations in order, only once per project:

1. `20261106161100_customer_profiles.sql`
2. `20261107103631_essential_website_backend.sql`
3. `20261109055058_production_community.sql`
4. `20261109055355_production_lifecycle.sql`
5. `20261109055601_production_operations.sql`

The first two already belong to the existing project history. Compare live migration history before applying later versions. Do not rerun `CREATE TABLE` files against a migrated database. Use a new reviewed forward migration for subsequent corrections.

`functions/foreverlink-api/index.ts` starts the Deno handler. Deploy the entire relative module set (`handler.ts`, `validation.ts`, `storage.ts` and any additional local dependencies), keeping `verify_jwt=false`: the handler independently verifies Auth user tokens and dedicated worker credentials. The service-only RPCs and private tables must retain their restricted grants.

Use the project tools to inspect current schema, Auth/project configuration, function deployment and advisors before asserting that source changes are live. No provider credentials belong in source, terminal logs, chat or `VITE_` variables. [.env.example](.env.example) contains empty server placeholders.

## Auth and public frontend configuration

The ignored application `.env.local` needs `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` only for Supabase browser access. `VITE_WHATSAPP_BUSINESS_NUMBER` is the optional public support-chat number; it does not configure automated WhatsApp delivery.

In [Auth URL configuration](https://supabase.com/dashboard/project/wbmymigalgpaictdhxhq/auth/url-configuration), use the actual frontend Site URL and exact `/auth/callback` redirect URLs. Local development may use localhost/127.0.0.1 on ports 5173/5174. Before publishing, add the actual HTTPS origin to Auth redirects and `FL_ALLOWED_ORIGINS`, and set `FL_PUBLIC_SITE_URL` to that deployed origin. Owning a domain does not establish deployment.

Google's OAuth redirect URI is separately:

```text
https://wbmymigalgpaictdhxhq.supabase.co/auth/v1/callback
```

Enable Google and email OTP with email confirmation required and anonymous accounts disabled. Use [email-otp.html](templates/email-otp.html) for Magic Link and [email-confirmation.html](templates/email-confirmation.html) for Confirm Signup, preserving the literal `{{ .Token }}` in each. The UI accepts 6–10 digit codes and uses PKCE for Google. Configure SMTP privately in Supabase. Transactional order notifications use separate Edge Function provider settings. [Email design system and template generation](../docs/EMAIL-DESIGN-SYSTEM.md)

The account authority is the immutable Auth UUID with a verified Auth email. Profiles contain an optional-until-chosen username, display name and optional normalized E.164 WhatsApp contact. Usernames normalize to lowercase, use 3–24 ASCII letters/digits/underscores, start with a letter and are case-insensitively unique. Reserved operational names are blocked. The app never associates orders or merges accounts by matching contact strings. No WhatsApp verification is required.

Browser sessions persist through the Supabase SDK. Private data is obtained through verified client sessions/RLS or authenticated API calls; no authenticated SSR session is implied by public prerendering. A future private server loader must verify its own caller.

## Providers and closed integrations

Razorpay Test Mode checkout, verification, status reconciliation and signed webhooks are implemented. They stay unavailable until the full private test configuration is present; legacy flags alone cannot enable them and live keys are refused. Test capture never creates real paid entitlement. See [setup and remaining acceptance](../docs/RAZORPAY-CHECKOUT.md).

The standard version-2 templates use reusable shells, frozen personalization, and server-side PIN, session, and media checks for recipient links. Hold Me Close serves a bundled product demo at the fragmentless `/v2/` URL. `#gift=` opens the personalized version after authorization. The preview retirement migration closes access through legacy preview sessions and updates the Hold Me Close catalog URL. Publish the new Hold Me Close artifact before switching its catalog URL.

Short gift tokens contain four case-sensitive ASCII letters and two digits in any order. Apply the migration with issuance disabled and deploy the compatible API. Publish the compatible loader updates at the six registered v2 URLs, preserving the registry identities that existing gifts are bound to, and record the new deployment hashes separately. Verify both formats in a fresh browser and with cached renderer assets before enabling new issuance for free and paid gifts with `update foreverlink_private.settings set short_gift_tokens_enabled=true where singleton;`. Switching the setting back to `false` resumes long-token issuance. Keep both formats readable and retain the Vault lookup key for links already sent.

Short tokens spend a client and a shared guess budget on unavailable lookups. When the shared budget is exhausted, short links can temporarily return a retry message even for valid recipients. Buyers can set a PIN for additional protection.

Email notifications use `RESEND_API_KEY`, `FL_EMAIL_FROM` and `FL_PUBLIC_SITE_URL`. WhatsApp requires `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_GRAPH_VERSION`, `WHATSAPP_TEMPLATE_NAME` and `WHATSAPP_TEMPLATE_LANGUAGE` for an approved transactional template. Configure exact provider-approved values privately and verify against a controlled destination before claiming live acceptance. Existing Auth SMTP configuration does not establish order-notification configuration.

Provider acceptance is logged with its reference and `accepted_at`, separately from release and actual delivery. Only matching signed provider delivery receipts establish `delivered_at`; webhook signatures, event identity and attempt/channel mapping are verified. This does not establish that a human read an email. Reconcile uncertain sends before retrying, especially when a request may have been accepted before a network timeout.

## Scheduled operations and monitoring

`foreverlink-worker` runs every five minutes. PostgreSQL Cron invokes a private SQL function, which uses HTTP to call `/internal/jobs`. A random token is generated for each invocation inside the database, encrypted in Vault and represented by a hash in the private credential table. It expires after two minutes and can be consumed only once. The cron command and application responses do not expose it. `FL_WORKER_SECRET` is an optional additional manual worker credential, not a replacement for scheduled authorization.

The worker schedules expiry/cancellation/abandoned-draft cleanup, atomically claims bounded batches with leases, prepares each operation under database locks and records its outcome. Failed attempts retry with backoff up to the saved maximum. Admin Operations exposes safe job/attempt projections, failure/blocked/overdue counters and recent worker request statuses. Check both HTTP status and persisted job outcomes; an HTTP 200 alone does not prove every job succeeded.

Cleanup waits for signed upload capabilities to expire, fences the order against conflicting ownership/hosting changes, removes referenced Storage objects and then clears payloads/PINs/contacts and records deletion completion. Access cutoff is calculated from expiry independently of physical deletion. Paid hosting is the snapshotted calendar-month period with seven days of private grace; free hosting is exactly 24 hours from release with no extra grace. Abandoned drafts are eligible after 30 days. Preserved submitted work is not silently treated as an abandoned draft.

For a suspected cleanup/provider fault:

1. Inspect Admin Operations, job attempts and project logs. Record affected job/order IDs and provider references without copying secrets/customer content.
2. If continued scheduling risks repeated side effects, pause the named cron job as an operator:

   ```sql
   select cron.alter_job(jobid, active := false)
   from cron.job where jobname = 'foreverlink-worker';
   ```

   Pausing scheduling does not cancel an in-flight request. Allow leases/requests to settle before repair; do not force a running job to succeeded.
3. Reconcile external state. A provider timeout may still have sent a message. An expired public gift must stay inaccessible even while Storage cleanup fails. Never set `content_deleted_at` to hide a failed deletion.
4. Correct the cause. Retry supported **failed** jobs through Admin Operations; `admin.jobs.retry` audits the retry. Unavailable artifact jobs remain blocked until the real renderer exists. Avoid blindly resending an uncertain notification.
5. Resume scheduling with the same `cron.alter_job` query using `active := true`. An operator may invoke `select foreverlink_private.invoke_worker();` once for a controlled run; it returns an HTTP request ID, not a credential. Recheck persisted results.

The scheduled worker credential rotates automatically on each invocation and is consumed once. To recover a failed invocation, fix its cause and invoke the scheduler again; do not reuse or print the old credential. Keep at least one authorized recovery route available, and verify the next scheduled run. Do not print decrypted Vault values as a diagnostic step.

## Backups, migration recovery and retention

The production migrations capture private pre-change snapshots of affected application rows. Short-term snapshot retention is 30 days; these snapshots may contain personal data and must remain inaccessible to clients. Worker request-ID logs are retained for 30 days. Neither record set is a substitute for independent database and Storage backups.

Before a consequential migration, confirm the project's available backup/restore capability and an appropriate Storage recovery copy. Do not assume a particular paid backup/PITR plan is enabled. Record the source migration/version, database backup point and Storage inventory separately.

To recover a failed release, pause affected writes/scheduling, retain logs, and restore the previous verified Edge Function source when compatible. Prefer a small forward schema correction. Restore selected snapshot data only through a reviewed operator migration that accounts for new columns, foreign keys and legitimate writes made after the snapshot. A wholesale reset or blind replacement can erase real customers. SQL JSON snapshots cannot restore physically deleted Storage objects; those require an actual Storage backup. Reconcile order references and artifact/cleanup state before reopening access.

## Account deletion and administrator recovery

Account deletion is an operator-supported request initiated through authenticated support. It is not a contact-match claim or a browser command that cascades away order history.

1. Verify the request against the authenticated account UUID and verified Auth identity. Do not use an unverified WhatsApp number or a six-digit order reference as proof.
2. Revoke Auth sessions before deleting a non-admin account and follow the Auth token-expiry/revocation procedure; deleting a user alone does not instantly invalidate an already issued JWT.
3. Review active orders, disputes and retention needs. Preserve necessary order/payment/ownership/admin audit records while removing or anonymizing personal fields appropriately. Profile deletion anonymizes review attribution through its nullable profile relationship; it must not delete all orders.
4. Queue eligible expired/abandoned/cancelled content for normal fenced cleanup, including Storage objects. Confirm completion rather than changing deletion timestamps manually. Observe independent backup/snapshot retention.

Administrator memberships cannot be removed or disabled, including through routine Auth deletion. Existing admins can appoint additional verified admins; no admin can revoke a peer. A compromised administrator requires explicit external operator recovery of the Auth account/sessions with an audit record. Do not turn that recovery procedure into a hidden peer-disable control or silently delete membership records. Preserve legitimate administrator access during migrations and recovery.

## Focused verification

Use the current production SQL assertions under `tests/` with transaction rollback; they create no genuine customers/orders/reviews. Run the API boundary checks with `npm run test:backend`, plus `npm run typecheck:backend`, `npm run typecheck` and a production build when source changes warrant them. Use affected desktop/mobile browser flows for frontend integration. Older essentials/profile fixtures describe the older contract and must not be used as proof that the revised username/admin/lifecycle contract is correct.

Record actual pass/fail results and any provider or deployed-origin limitations in the implementation report. Do not infer frontend deployment from a build, ZIP, database migration, function deployment, commit or push.

## Delivery confirmations and verified operational limits

Provider acceptance is separate from delivery. Configure the signed Resend/WhatsApp webhook endpoints described in [API.md](API.md); only a matching delivered receipt sets an order's delivery timestamp. No real messages were sent during verification. Uncertain dispatches remain blocked for reconciliation, and successful jobs cannot be replayed as a resend.

The connected organization was verified on the Free plan. Supabase's managed daily backup availability for paid plans must not be assumed here; configure actual off-site database exports and independent Storage byte backups, then exercise a restore into an isolated destination. The current connection does not provide a database backup credential/destination or a managed restore drill. Current private pre-migration snapshots retain affected application data for 30 days, but do not protect against losing the whole project. See [Supabase backups](https://supabase.com/docs/guides/platform/backups).

`pg_net` is platform-owned and non-relocatable. The project role cannot revoke its internal PUBLIC queue ACLs; the attempted permissions migration is retained in history. Direct browser Data API access to schema `net` was verified rejected. Keep that schema outside exposed Data API/GraphQL/search paths and do not wrap its queues/headers in public views or RPCs. Short-lived one-use worker credentials limit queued authorization. Do not print queue headers or Vault secrets. Read worker HTTP status and timeout metadata, then inspect safe application job projections.

The extension-in-public metadata advisory remains (extension functions live in `net`); deny-all RLS advisories for private RPC-only application tables are expected. The existing leaked-password-protection advisory is unchanged; current customer auth is Google/email OTP. Health advisories were clear on 9 November 2026.
