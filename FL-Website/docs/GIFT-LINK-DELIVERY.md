# Gift preparation and link delivery

**13 November:** Standard WhatsApp gift delivery now uses an internal request email and an explicit manual send. See [Manual WhatsApp delivery](MANUAL-WHATSAPP-DELIVERY.md) for current behavior and activation; the Cloud API configuration below describes the earlier implementation.

For the 12 November email-first rollout, private provider setup and current deployment boundary, see [Production gift delivery](PRODUCTION-GIFT-DELIVERY.md).

For the runnable isolated local website, worker, recipient templates and mail inbox, see [Local gift development](LOCAL-GIFT-DEVELOPMENT.md). Its synthetic payment/WhatsApp/receipt lane does not enable production delivery.

11 November 2026. Local implementation of the [approved architecture](architecture/2026-11-11-gift-preparation-and-link-delivery.md). No hosted migration, Edge deployment, website publication or real provider send was performed in this implementation run.

## Behavior

- Eligible standard version-2 gifts reuse the frozen artifact, registered template release and stable Vault-backed token. Authorized release makes the gift available independently of notification acceptance.
- A gift-ready job recovers the exact product URL, including `/v2/` where applicable, and appends `#gift=<share-token>`. Raw tokens are not persisted in queue bindings or order projections.
- Gift emails fill a predefined HTML/plain-text template. Gift WhatsApp messages fill a separately approved template. Both preserve the same gift URL across retries, contact revisions and explicit resends.
- Contacts may belong to the purchaser or recipient. They are destinations, never account identity or ownership proof. Payment confirmations target the verified purchaser account email.
- A logical send binds its contact revision, artifact/release and communication-template version. A safe retry retains that binding; a contact correction or explicit resend creates new logical delivery work.
- Updating contacts after release explicitly sends to every listed contact. Prior accepted messages remain immutable. WhatsApp permission is bound to the contact revision; changing contacts requires permission to be recorded for that revision.
- Customer and admin views expose separate email/WhatsApp progress. The first confirmed delivery timestamp does not imply that all selected channels succeeded.
- Superseded unsent contact revisions cannot be revived by job retry or dispatch. At irreversible content cleanup, delivery contact history, stored destination snapshots and consent evidence are removed while provider acceptance facts remain.

## Private provider configuration

Keep all values in private Edge Function secrets; use `supabase/.env.example` only as a name reference. Never send secrets through chat, source control or `VITE_` browser settings.

| Channel | Required setup |
| --- | --- |
| Email | `RESEND_API_KEY`, verified `FL_EMAIL_FROM`; verified sending domain; sender-domain click tracking disabled |
| WhatsApp transport | `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, current `WHATSAPP_GRAPH_VERSION` |
| WhatsApp gift message | `WHATSAPP_GIFT_TEMPLATE_NAME`, `WHATSAPP_GIFT_TEMPLATE_LANGUAGE`; approved template with two body variables: support reference, then full gift URL |
| Purchaser/legacy notices | HTTPS `FL_PUBLIC_SITE_URL`; legacy WhatsApp notices retain `WHATSAPP_TEMPLATE_NAME` / `WHATSAPP_TEMPLATE_LANGUAGE` |
| Provider receipts | `RESEND_WEBHOOK_SECRET`; `WHATSAPP_APP_SECRET`, `WHATSAPP_WEBHOOK_VERIFY_TOKEN`, configured sender identity |

Defaults are snapshotted on first gift-message preparation. Retain older WhatsApp template names/languages while bound jobs may retry; changing a default does not rewrite their messages. Missing gift configuration fails before dispatch. Resend click tracking is a sender-domain setting, not a per-message flag in this adapter. [Resend tracking](https://resend.com/blog/introducing-custom-tracking-domain)

Register the existing `/webhooks/resend` and `/webhooks/whatsapp` endpoints described in [the API contract](../supabase/API.md). Provider acceptance alone never confirms delivery.

## Recipient WhatsApp opt-in

An administrator records independently verified recipient permission through Operations → Record WhatsApp opt-in, with a support/conversation evidence reference. Merely entering another person's number is insufficient. The record binds the current order/contact revision and resumes eligible blocked WhatsApp jobs. Missing permission leaves email independent and WhatsApp visibly waiting. The acquisition flow for a surprise recipient remains a product decision before launch. [WhatsApp policy](https://whatsappbusiness.com/policy/)

## Recovery

- **Definitely unaccepted failure:** bounded automatic retry or administrator job retry; the original message binding and idempotency key remain.
- **Timeout or crash after the dispatch fence:** retain `sending`/`uncertain`; no automatic duplicate. Operations → Reconcile provider outcome requires provider evidence. Record an accepted message's ID/time, or confirm it was not sent before retrying.
- **Intentional new message:** the current owner uses Resend email/WhatsApp or Update contacts and send. Request keys deduplicate retries of that command; delivery requests are bounded to 10 per day and 100 per order.
- **Early receipt:** the signed receipt is normalized into the private inbox. A separate post-acceptance RPC replays it; later worker runs sweep at most 20 matching references, up to 100 receipts each. Correlation uses channel/provider ID, never a contact address or client-supplied order.
- **Receipt conflicts:** identical event identities/facts deduplicate; contradictory facts are rejected. Receipt timing/correlation failures remain private reconciliation evidence. Inbox retention is seven days, capped at 10,000 globally, 5,000 per channel and 100 per reference.
- **Expired/revoked gift:** no new send; late verified receipts preserve history without restarting hosting. Resends never create a new gift token or extend hosting.

## Local database changes

New migrations, in order:

1. `supabase/migrations/20261112034246_gift_delivery_receipt_inbox.sql`
2. `supabase/migrations/20261112034324_gift_link_delivery.sql`

The checkout also contains earlier uncommitted catalogue migrations from separate work. Deployment must use the complete applicable migration sequence for the target database; do not assume only these two files are pending there.

Both new migrations are additive and keep privileged functions service-only, private tables under RLS, browser mutation authority restricted, and the existing Test Mode isolation. The live payment integration remains a separate prerequisite: captured Test Mode purchases cannot send real gifts.

## Verification and launch boundary

Focused sender/worker tests and real frontend interactions use simulated external providers. SQL rollback suites run in a disposable, network-isolated PostgreSQL 17.11 container with synthetic Auth/Storage and stubbed Vault/cron/net. This executes the SQL lifecycle and permissions, but does not prove actual Supabase Vault encryption, hosted cron behavior or provider deliverability.

Checks used:

```text
npm run test:backend
npm run typecheck:backend
npm run typecheck
npm run build
PLAYWRIGHT_CHROMIUM_EXECUTABLE=/usr/bin/chromium npx --no-install playwright test tests/gift-delivery.spec.ts tests/checkout.spec.ts
```

SQL assertions: `gift_link_delivery.sql`, `gift_delivery_receipts.sql`, updated `production_delivery.sql`, and affected product/recipient lifecycle checks. Browser plugin is not available in this session; browser QA uses the repository's Playwright workflow on desktop/mobile Chromium, with screenshots in `/tmp`.

Production launch still requires applying and verifying migrations on the intended Supabase environment, deploying the API/website, privately configuring providers and signed webhooks, obtaining recipient permission where required, and a separately authorized end-to-end provider acceptance/delivery check. No live-payment mode has been enabled by this work. QR rendering remains deferred and will encode the same gift URL.

## Completion evidence

The implementation run was interrupted by usage quota during the database agent's final edits and independent integration review. Work was preserved; implementation and local verification resumed afterward.

- Backend: 91 tests pass; backend and frontend typechecks pass; production build passes.
- Delivery UI: all six focused desktop/mobile checks pass. The earlier combined delivery/checkout run passed all 36 checks, including 30 existing checkout checks.
- Fresh database: all 21 local migration files apply in order; five affected rollback suites pass (`gift_link_delivery`, `gift_delivery_receipts`, `production_delivery`, `hold_gift`, `product_gifts`). The local Supabase-service stubs described above remain an explicit limit.
- Author integration review fixed email configuration independence, stale-recipient retry authorization and misleading mixed-channel order badges. The independent review was interrupted by quota and did not produce a completed review; no independent review completion is claimed.
- No commit, push, hosted database change, API/website deployment or real delivery was performed.
