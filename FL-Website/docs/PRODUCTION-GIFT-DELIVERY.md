# Production gift preparation and email delivery

**13 November local addition:** [Manual WhatsApp delivery](MANUAL-WHATSAPP-DELIVERY.md) replaces the proposed automated WhatsApp gift sender. It is implemented locally and still requires its migration, matching API/frontend deployment, and private activation. The deployment evidence below describes the preceding email rollout.

12 November 2026. The user requested the real website integration and selected **email first**. The prepared rollout preserves the existing Razorpay Test Mode boundary. No live payment support or real message delivery is claimed.

## Current status

Production deployment was explicitly approved by the user and completed on 12 November 2026:

- Hosted project: `wbmymigalgpaictdhxhq`; `foreverlink-api` **version 18**, active, with its existing JWT/authentication configuration preserved.
- All three delivery/rollout migrations below are applied; local filenames match the actual hosted history.
- Main website published to **https://foreverlink.online** through the existing Cloudflare Pages project. Production deployment: `55d6148f-2cfb-452b-9a76-49d956cdb45f`; URL: `https://55d6148f.forever-dot-link.pages.dev`.
- All five published v2 template bindings remain enabled and retain their real `/v2/` URLs. API reports `artifacts_enabled:true`.
- Email dispatch and **public registered free-gift claims are enabled**, following the user's explicit activation approval. The live API confirms both capabilities. WhatsApp remains off, and Razorpay remains Test Mode. The webhook recognizes a signing secret and rejects invalid signatures with HTTP 401; actual sender acceptance and a genuine signed delivery callback still require a real gift test. The earlier admission-activation review rejection was resolved by explicit user approval.
- Existing website origins now pass API CORS. Internal browser grants remain closed; the existing worker has returned HTTP 200 after the API deployment.
- Hosted rollout assertions passed in a rollback transaction. Temporary fixture identity is absent afterward; zero Test Mode orders have real release entitlements; zero accepted messages were observed since the rollout started.
- Automatic review initially rejected the first attempted migration based on the older handoff. The user then explicitly approved all three migrations, API deployment and website publication; deployment succeeded. That rejection is resolved, not an outstanding approval requirement.

## Deployed release

The three migrations, in order:

1. `supabase/migrations/20261112034246_gift_delivery_receipt_inbox.sql`
2. `supabase/migrations/20261112034324_gift_link_delivery.sql`
3. `supabase/migrations/20261112034347_production_gift_delivery_controls.sql`

Deploy the complete eight-module `supabase/functions/foreverlink-api/` directory, preserving `verify_jwt=false`: sessions, worker credentials and signed provider webhooks are authenticated inside the handler. The preceding migrations must exist before the matching API starts serving.

Both outbound channels now require explicit private switches, defaulting off. Credential creation alone cannot activate dispatch. The SQL claim filter leaves paused notifications untouched, preserving attempts and allowing artifact preparation/cleanup to continue. The handler also fences paused sends during a schema/API rolling deployment. Receipt replay remains independent. Enabling a channel can process its eligible queue; inspect backlog before enabling it.

The public catalogue reports actual template/free-claim availability and active delivery channels. Customer forms omit the inactive WhatsApp input. Admin Operations can open registered free claims only after email configuration is ready; the server enforces this as well as the existing daily allowances. Closing admission blocks new free submissions in the database while preserving idempotent replay of already locked orders. Do not alter historical Test Mode orders to grant real fulfillment.

The existing frontend now supports its existing Cloudflare Pages host through `npm run package:website -- /tmp/UNIQUE_OUTPUT_DIRECTORY`. This opt-in build uses SPA routing; default SSR development/server behavior stays available. The archive contains only public client files, with a routing fallback for account/admin/auth and dynamic product URLs. The package includes the checkout's existing local website changes. Do not upload the server build, environment files or local-gifts fixtures.

## Resend setup, one step at a time

1. Open <https://resend.com/domains>, sign in, and add `mail.foreverlink.online`. Choose Tokyo (`ap-northeast-1`) for the sending region. A subdomain keeps gift-email settings separate from the root domain.
2. Copy the exact **sending** DNS records Resend supplies. These public TXT/MX records can be shared with the assistant and added to the existing Cloudflare zone. Preserve existing records; do not invent SPF/DKIM values or enable inbound receiving unnecessarily.
3. Wait for Resend to show the domain as verified. In its domain settings, keep **click tracking off** so private gift links are not rewritten. Open tracking is unnecessary for the delivery system.
4. In <https://resend.com/api-keys>, create a key with **Sending access**, restricted to `mail.foreverlink.online`. Save it privately in Supabase, never in chat or browser environment variables.
5. In <https://resend.com/webhooks>, add this endpoint:

   `https://wbmymigalgpaictdhxhq.supabase.co/functions/v1/foreverlink-api/webhooks/resend`

   Subscribe to `email.delivered`, `email.bounced`, and `email.failed`. Copy the endpoint signing secret privately to Supabase.
6. In <https://supabase.com/dashboard/project/wbmymigalgpaictdhxhq/functions/secrets>, save:

   | Name | Private value or setting |
   | --- | --- |
   | `RESEND_API_KEY` | The domain-restricted sending key |
   | `FL_EMAIL_FROM` | `Forever Link <gifts@mail.foreverlink.online>` |
   | `RESEND_WEBHOOK_SECRET` | Resend endpoint's `whsec_…` signing secret |
   | `FL_PUBLIC_SITE_URL` | `https://foreverlink.online` |
   | `FL_EMAIL_DELIVERY_ENABLED` | `false` until the gated API is deployed and setup is verified |
   | `FL_WHATSAPP_DELIVERY_ENABLED` | `false` |

   Do not add sender credentials to the old API and assume it honors the new switch. Deploy the gated API first. Supabase Auth SMTP remains a separate integration.
7. **Auth redirect configuration needs correction:** a cancelled synthetic Google OAuth flow requested `https://foreverlink.online/auth/callback` but Supabase redirected to `http://127.0.0.1:5173/`; requesting the local callback was accepted. The frontend already uses `window.location.origin + /auth/callback`. Set Supabase Auth Site URL to `https://foreverlink.online` and add the exact production callback `https://foreverlink.online/auth/callback` to Redirect URLs alongside useful local entries. The connector does not expose Auth URL configuration and browser tab control failed, so this dashboard change remains pending. Public CORS readiness does not establish Auth redirect readiness.
8. The API and website are now published with dispatch off. Inspect pending jobs, verify the sender/webhook configuration, then enable email and open free claims through Admin Operations. Use a separately authorized controlled destination for the first actual gift email. Acceptance and a signed delivered receipt must be checked separately; delivery does not prove a person opened the gift.

Official references: [verified domains](https://resend.com/docs/dashboard/domains/introduction), [regions](https://resend.com/docs/dashboard/domains/regions), [API key permissions](https://resend.com/changelog/new-api-key-permissions), [webhooks](https://resend.com/docs/webhooks/introduction).

## Verification

- Backend: 93 tests passed. The affected catalogue/API and worker tests were rerun after the final CORS and rolling-deployment guards; 19 + 4 passed.
- Frontend/backend TypeScript checks pass; the Pages production build/package succeeds.
- Fourteen focused delivery UI checks pass on desktop/mobile, covering mixed status, resend/contact correction, admin recovery, email-first contacts, gated free admission and closed-admission customer copy.
- Twelve direct static-route checks pass on desktop/mobile, including a catalogue-only dynamic slug, account/admin/callback gates and email sign-in interaction. External boundaries were intercepted; no messages were sent.
- Three real local Supabase rollback suites pass: gift link delivery, receipt inbox, and production rollout controls. The rollout migration was recorded in the isolated local stack after application so later local startup will not apply it twice.
- Eight post-publication desktop/mobile checks pass against the real domain and real catalogue, including account/admin gates. The published index matches the approved package exactly; no runtime errors or overflow were observed. Hosted health advisors are clear; the existing pg_net and leaked-password warnings remain unchanged.
- Public archive inspection excludes secrets, source/server files, local simulation settings and source maps. Browser integration could not create a tab (`Cannot read properties of undefined (reading timeoutMs)`); the repository's Playwright workflow checked the real rendered app instead.

No full website audit, unrelated fixes, commit or push is included. Real email acceptance/delivery, Auth production redirect verification and live paid fulfillment remain separate uncompleted facts.
