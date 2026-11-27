# Gift delivery

Forever Link delivers the finished gift to the purchaser, who chooses when and how to share it. The purchaser gift-ready message and a payment confirmation are separate messages with separate outcomes.

## Release and links

The worker prepares the eligible order using its frozen personalisation and registered renderer. Authorized release starts hosting and makes the gift available. Delivery retries use the same gift link and expiry. Preserve the registered host/path and the complete `#gift=` fragment in messages and QR cards. The recipient loaders accept the historical and compact token formats. Eligible optional PINs still apply.

A PDF, preview, or QR mockup is a reference. The [server notification templates](../../supabase/functions/foreverlink-api/email/) and [WhatsApp message generator](../../supabase/functions/foreverlink-api/whatsapp-message.ts) own buyer copy. Use the [preview gallery samples](../../reference/messaging/) for design review. Private capabilities, PINs, and signed media belong in the authorized flow and should be kept out of public screenshots and records.

## Email

Set `FL_EMAIL_DELIVERY_ENABLED=true` in the private server settings and configure `RESEND_API_KEY`, the verified `FL_EMAIL_FROM`, and `RESEND_WEBHOOK_SECRET`. Keep click tracking disabled for gift links. Set `FL_PUBLIC_SITE_URL` to the public HTTPS site for order and operator task links. Auth SMTP has separate settings.

The Resend callback under `/webhooks/resend` belongs to the deployed Edge Function and uses `RESEND_WEBHOOK_SECRET`. Match the delivered, bounced, or failed event to the original email attempt. Record acceptance and confirmed delivery independently. A payment-notification receipt does not establish gift delivery.

## Manual WhatsApp

1. Choose **Review delivery in Admin** in the internal request email to open the protected task. The operator inbox receives the request through Resend. Current requests are listed in [Admin Operations](https://foreverlink.online/admin#operations).
2. Confirm the order reference, current contact revision, and purchaser number. Use **Open WhatsApp draft**, verify the business account and destination, and send the buyer’s prepared link message.
3. For eligible paid gifts with a QR card, use **Copy QR caption** and send the PNG in the same chat. If the link has already been sent, finish the pending image step.
4. Return to Admin and choose **Mark as sent**. This records the operator’s confirmation as **Sent manually**. Opening the draft and delivering the internal email each have their own status.

The manual route requires `FL_WHATSAPP_MANUAL_DELIVERY_ENABLED=true` and ready email. Set `FL_WHATSAPP_TEMPLATE_V2_ENABLED=true` to use the protected Admin task for newly prepared requests. For earlier requests with a draft in the email, verify the current contact in Admin Operations before using that draft. Keep already prepared template and revision bindings. Legacy Meta receipt handling remains available for earlier jobs.

## Recover a failed or stale send

- Inspect the current job and revision in Admin. A contact correction creates new delivery work. An old operator email or message draft may still exist, so reopen the current task before sending.
- Use the available retry for a definite pre-acceptance failure. A timeout or uncertain dispatch needs provider reconciliation before another send. The retry retains the original logical message binding.
- For an authorized resend, use the current contact and existing link. The server applies duplicate-send, expiry, and per-order limits. Pending manual WhatsApp work blocks a second manual request.
- Diagnose an internal email failure separately from an operator send or a customer email failure. Confirm the relevant provider receipt before recording a provider outcome.

The [link-preview packager](../../scripts/package-gift-link-preview.mjs) can add a Pages Worker to a verified renderer package. When deployed on the renderer project, the worker inserts generic public preview artwork metadata into the initial HTML. Keep private gift data out of metadata. Check the deployed HTML, gift access, and the preview in a real messaging client.

See the [local test guide](../engineering/local-gift-development.md), [email design system](../design/email-design-system.md), and [release records](../history/releases/).
