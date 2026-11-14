# Manual WhatsApp gift delivery

13 November 2026. Local implementation of the workflow approved in chat. This supersedes Cloud API setup for standard gift-link delivery. No hosted migration, website/API deployment, real email or WhatsApp send was performed.

## Behavior

- A customer may supply an international WhatsApp number when the manual channel is enabled.
- Authorized gift release creates the normal logical WhatsApp job. Its actual transport is a Resend email to **rudr137p@gmail.com**. The inbox is server-bound and cannot be selected by the browser.
- The email includes the order reference, product title, frozen sender/recipient names where the gift supports them, WhatsApp number, contact revision and the existing gift link. It does not include the PIN, private personalization message, uploaded media or payment details.
- **Open WhatsApp to deliver** uses `https://wa.me/<international digits>?text=<encoded draft>`. The complete existing gift link, including its `#gift=` fragment, is encoded inside the draft. The operator selects Forever Link's WhatsApp Business account, reviews the message and presses Send. The website cannot choose the sending account or observe that press.
- A Resend acceptance/delivery callback describes the internal request email. It does **not** set the order's delivery timestamp or claim a WhatsApp delivery receipt.
- In Admin → Operations, find the matching order reference and press **Mark as sent** after sending. The server records the verified administrator and server time, with an audit entry. The customer sees **Sent manually**; it remains distinct from confirmed delivery.
- Pending manual work blocks another explicit WhatsApp resend. A failed request email permits an explicit replacement. Duplicate command requests remain idempotent, including when a worker finishes between retries.
- A contact correction creates a new revision and request. Stale revisions cannot be newly marked sent. Already emailed drafts cannot be withdrawn, so check the current order/revision before using an older email.
- Ordinary customer email delivery remains independent. Expiry, cancelled gifts, release authorization, live-payment requirements and stable gift tokens keep their existing controls. Test Mode cannot create real delivery work.

The manual route covers standard prepared template gifts (`notification.gift_ready`). Legacy custom WhatsApp account notices remain paused; enabling this switch cannot wake a Meta API send. Old signed receipt/reconciliation support remains available for historical attempts.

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
