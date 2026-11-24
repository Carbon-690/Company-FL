# Manual WhatsApp gift delivery

13 November 2026. Local implementation of the workflow approved in chat. This supersedes Cloud API setup for standard gift-link delivery. No hosted migration, website/API deployment, real email or WhatsApp send was performed.

## Behavior

- The purchaser may supply their own international WhatsApp number when the manual channel is enabled. They receive the prepared gift link and choose when to share it.
- Authorized gift release creates the normal logical WhatsApp job. Its actual transport is a Resend email to **mail-admin@foreverlink.online**. The inbox is server-bound and cannot be selected by the browser.
- The email includes the order reference, product title, personalized sender and recipient names where available, the purchaser’s WhatsApp number, contact revision and the existing gift link. It excludes the PIN, private personalization message, uploaded media and payment details.
- **Open WhatsApp draft** uses `https://wa.me/<international digits>?text=<encoded draft>` to open the purchaser’s chat. The draft includes the complete gift link and its `#gift=` fragment. The operator selects Forever Link's WhatsApp Business account, reviews the message and presses Send.
- Newly prepared paid Constellation Love, Melody Secret and Valentine Edition requests also include a QR card PNG for the same link. Send the draft and the attached PNG in the same chat before marking the request as sent. Free gifts and other products continue to use the gift link.
- A Resend acceptance/delivery callback describes the internal request email. It does **not** set the order's delivery timestamp or claim a WhatsApp delivery receipt.
- In Admin → Operations, find the matching order reference and press **Mark as sent** after sending. The server records the verified administrator and server time, with an audit entry. The customer sees **Sent manually**; it remains distinct from confirmed delivery.
- Pending manual work blocks another explicit WhatsApp resend. A failed request email permits an explicit replacement. Duplicate command requests remain idempotent, including when a worker finishes between retries.
- A contact correction creates a new revision and request. Stale revisions cannot be newly marked sent. Already emailed drafts cannot be withdrawn, so check the current order/revision before using an older email.
- Ordinary customer email delivery remains independent. Expiry, cancelled gifts, release authorization, live-payment requirements and stable gift tokens keep their existing controls. Test Mode cannot create real delivery work.

The manual route covers standard prepared template gifts (`notification.gift_ready`). Legacy custom WhatsApp account notices remain paused; enabling this switch cannot wake a Meta API send. Old signed receipt/reconciliation support remains available for historical attempts.

## Purchaser handoff

With the purchaser handoff enabled, new requests use the purchaser’s saved delivery contact and the contact revision recorded on the job. The order supplies the gift title. A signed-in purchaser’s profile supplies the greeting when available, and guests or purchasers without a display name see “Hi there,”. The link and any QR card use the same version-bound URL from preparation.

1. Open **Review delivery in Admin** from the operator email. Sign in to the authorized account if needed.
2. Check the order, purchaser number, and contact revision. Use **Open WhatsApp draft** to check the request again and open WhatsApp Business. Confirm the active account and number before pressing Send.
3. For eligible paid Constellation Love, Melody Secret, and Valentine Edition gifts, use **Copy QR caption** and send the attached PNG as its own image message. If the link already went out, retry just the image.
4. Return to the task and select **Mark as sent** after sending all listed items. Admin records the operator’s confirmation as **Sent manually**.

Example for an eligible paid gift

```text
*Your gift is ready.*

Hi Kabir,

Your personalized digital gift, *Melody Secret*, is ready for its special moment.

*Gift link*
https://melody-secret.foreverlink.online/v2/#gift=<demo-token>

Your personalized QR card follows in this chat.

Share your gift with someone special, whenever and however you choose.

_We made the gift. You make the moment._

With care,
*Forever Link.*
```

## Purchaser handoff rollout

1. Compare the production function and migrations with the checkout. Apply `20261124092147_whatsapp_gift_handoff.sql` after its dependencies, then deploy the version-aware function and publish the matching Admin UI. Keep Resend click tracking disabled for the sender domain. Review the pending backlog and check the current revision in Admin for any older email that still has a direct draft link.
2. Set `FL_WHATSAPP_TEMPLATE_V2_ENABLED=true` for new preparation once Admin is ready. The version, greeting, and QR choice are bound on first preparation. To pause the rollout, turn this flag off and keep the version-aware function running for existing requests. Keep the existing manual WhatsApp and Resend settings in place.
3. Check a controlled synthetic order through the operator inbox, the Admin task, draft, QR caption and manual completion. Use approved test contacts for any real-device check. Track failed preparations and jobs awaiting manual send in Operations.

## Gift link preview package

Publish `public/assets/gift-delivery/whatsapp-preview-v1.png` with the storefront, then build the Melody Secret Pages preview from the verified deployed renderer and its adjacent manifest. Pass that release’s registry base URL to the packager.

```sh
node scripts/package-gift-link-preview.mjs VERIFIED_RENDERER_DIR PREVIEW_OUTPUT_DIR https://melody-secret.foreverlink.online/v2/
```

The output keeps the base package byte for byte and adds a Pages `_worker.js` plus `_routes.json`. The adjacent preview manifest records both sets of hashes. Use the output directory for Pages and retain the manifest with the release evidence. Set the preview-only Pages function to fail open so a runtime limit falls back to the static renderer. Verify both entry paths and their security headers before enabling the pilot. Repeat with each active renderer’s verified bundle and registry URL.

The shared metadata is served in initial HTML. Test gift opening, PIN and expiry behavior as well as the preview. WhatsApp Android, iOS, and Web are separate checks. Confirm the PNG can be scanned after sending it in the app.

## Activation after deployment

1. Inspect any existing WhatsApp backlog. The migration converts only definitely unsent jobs; accepted or uncertain historical submissions retain their original evidence and require reconciliation.
2. Apply `supabase/migrations/20261113075611_manual_whatsapp_delivery.sql` after the existing migrations. Deploy the matching complete `foreverlink-api` module directory, preserving its existing `verify_jwt=false` configuration and internal authentication.
3. Publish the matching frontend. It already reads the enabled delivery channels from the API, so the WhatsApp input becomes available when the backend is ready.
4. Keep the existing Resend sender, `RESEND_API_KEY`, `FL_EMAIL_FROM`, `RESEND_WEBHOOK_SECRET`, and `FL_EMAIL_DELIVERY_ENABLED=true` configuration. Keep sender-domain click tracking disabled for the gift and draft URLs.
5. Privately set **`FL_WHATSAPP_MANUAL_DELIVERY_ENABLED=true`** after checking backlog and release readiness. Its default is false. Meta tokens, phone-number IDs and approved templates are not required for this route; the old `FL_WHATSAPP_DELIVERY_ENABLED` switch does not activate it.
6. Use one controlled gift to verify real inbox arrival, the Android WhatsApp Business app choice, draft contents, manual sending, and the administrator's saved status. Browser tests verify the generated link, not Android's account/app selection or actual WhatsApp sending.

## Local verification

The migration is applied to the isolated `foreverlink-gifts-local` database only. Tests use rollback fixtures and simulated external providers; no real destinations are contacted. The local runtime captures the operator request in Mailpit using the same production email renderer. Its workbench offers the manual mark action.

Verified: backend tests, frontend/backend TypeScript checks, production build, desktop/mobile gift-delivery interactions and request-email rendering. Five affected database contracts pass: `manual_whatsapp_delivery`, `gift_link_delivery`, `gift_delivery_receipts`, `production_gift_delivery_controls`, and `production_delivery`.

Browser plugin is not available in this session; rendered verification uses the repository's Playwright/Chromium tests. Android app selection and real provider delivery remain deployment-time checks. The broader local gift verifier was updated for the new flow but was not rerun as part of this focused change.

References: [WhatsApp click to chat](https://faq.whatsapp.com/5913398998672934), [Supabase Edge Function secrets](https://supabase.com/docs/guides/functions/secrets).
