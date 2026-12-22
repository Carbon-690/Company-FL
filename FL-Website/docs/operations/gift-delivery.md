# Gift delivery

Forever Link delivers the finished gift to the purchaser, who chooses when and how to share it. The purchaser gift-ready message and a payment confirmation are separate messages with separate outcomes.

## Release and links

A verified live payment or confirmed full discount makes a standard gift eligible for preparation on the next worker pass. Release queues the selected channels immediately. Generation, worker availability and provider processing still take time. The dashboard uses saved release and channel status. A pending manual WhatsApp task stays pending until the operator sends it. Retry backoff and resend limits still apply.

The worker prepares the eligible order using its frozen personalisation and registered renderer. Authorized release starts hosting and makes the gift available. The database retains the version, registered URL and release identity bound to the order. The [recipient link helper](../../supabase/functions/foreverlink-api/recipient-links.ts) maps only the seven approved v2 addresses to the same host’s root. Email, WhatsApp, QR cards, retries and `gifts.link` use that public address with the original case-sensitive `#gift=` fragment. Both token formats, expiry and optional PIN checks still apply.

### Releasing clean links

1. Verify that `/` and `/v2/` serve the same recipient files and security headers without redirects. Check the PIN prompt and a private gift with disposable data. Keep both routes and their assets available for the lifetime of issued links.
2. Release the website first. Verify that `/view-gift` accepts both addresses, copies the clean link and downloads a matching card. Check a product preview with a legacy catalogue URL.
3. Release the complete Edge Function, including `recipient-links.ts`. No database migration or registry update is needed for this change. Compare the direct URL in a test email, WhatsApp draft and decoded QR. To pause clean link issuance, roll back the API first and keep the compatible website and both recipient paths.
4. Before a future incompatible renderer replaces the root, provide routing to the version bound to each gift or use a separate host. The root currently serves v2. Never point it blindly at the newest version.

A PDF, preview, or QR mockup is a reference. The [server notification templates](../../supabase/functions/foreverlink-api/email/) and [WhatsApp message generator](../../supabase/functions/foreverlink-api/whatsapp-message.ts) own buyer copy. Use the [preview gallery samples](../../reference/messaging/) for design review. Private capabilities, PINs, and signed media belong in the authorized flow and should be kept out of public screenshots and records.

## Email

Set `FL_EMAIL_DELIVERY_ENABLED=true` in the private server settings and configure `RESEND_API_KEY`, the verified `FL_EMAIL_FROM`, and `RESEND_WEBHOOK_SECRET`. Keep click tracking disabled for gift links. Set `FL_PUBLIC_SITE_URL` to the public HTTPS site for order and operator task links. Auth SMTP has separate settings.

The Resend callback under `/webhooks/resend` belongs to the deployed Edge Function and uses `RESEND_WEBHOOK_SECRET`. Match the delivered, bounced, or failed event to the original email attempt. Record acceptance and confirmed delivery independently. A payment-notification receipt does not establish gift delivery.

### Buyer gift page

**View your gift** opens the private `/view-gift` page without sign-in. The email carries the original recipient URL and optional bound card name in the fragment. Keep that fragment out of logs, redirects, analytics, previews and query parameters. **Open your gift**, **Copy gift link** and the downloadable QR use the same clean recipient URL even for older emails carrying an approved `/v2/` link. The buyer page never opens a recipient session automatically. The recipient service continues to enforce expiry and PIN checks.

Publish and verify the website route before enabling the new email template in the Edge Function. Add reviewed addresses to [recipient-links.ts](../../supabase/functions/foreverlink-api/recipient-links.ts) and the corresponding title and card to [buyer-gift.ts](../../app/lib/buyer-gift.ts) before issuing links. Retain previously released addresses. The page only offers a download when the email specifies the matching card for that release. The browser renders the PNG locally from a public blank. This is a presentation choice, never proof of purchase or authority to access order details. The server still binds QR eligibility and attaches the card. Run `node scripts/export-qr-blanks.ts` when artwork changes, then compare the downloaded and attached PNGs and scan disposable examples.

## Manual WhatsApp

1. Open **Admin → WhatsApp Delivery** directly, or choose **Open WhatsApp delivery** in the admin alert. Pending orders are oldest first. A failed alert leaves the order actionable. **Needs attention** also lists unfinished QR sends and older requests that need Operations.
2. Match the order, buyer and current number. **Edit** changes the introduction for this draft only. **Open WhatsApp draft** and **Copy message** both use the complete server-prepared message with the private link and signature. If clipboard access is blocked, copy the selected text manually.
3. Send the message from Forever Link’s WhatsApp Business account. For a card order, choose **Confirm link sent**. Orders with a downloadable card now resume at **Finish QR** in the pending queue. Link-only orders go straight to final confirmation.
4. Choose **Download QR card**. The Admin filename starts with the order reference. Use **Copy QR caption**, attach the matching PNG, paste the caption and send in the same chat.
5. Check the send confirmation and choose **Mark as sent**. This records the operator’s confirmation. Only the buyer's email channel has provider delivery receipts for new orders.

### Daily number and alert

A live capture for a purchase or initial custom order assigns one permanent number to the order, starting at 1 each midnight in Asia/Kolkata. Email-only purchases advance the number without generating a WhatsApp alert. A second alert for an existing order retains its original number and date. Test payments, authorizations, extensions, extras, free claims and zero-charge coupon settlements do not advance the number. A fully discounted paid product keeps its chosen channels and receives an unnumbered alert when applicable. New free product claims use email only.

The queue shows today's paid orders separately from WhatsApp send confirmations. History shows the latest 100 confirmations. The pending count includes partially completed requests. The queue refreshes every 30 seconds while visible and on return to the tab.

The v3 alert contains the original order day and ordinal when applicable, reference, title, ready time and authenticated Admin task link. Never include the buyer's number, private gift URL, QR attachment or send instructions. Keep email and `FL_WHATSAPP_MANUAL_DELIVERY_ENABLED=true` configured for checkout and worker dispatch, with a valid `FL_PUBLIC_SITE_URL`. Once the job exists, it is actionable at its scheduled time even if the email worker is unavailable.

### Rollout

Deploy the compatible API and website before applying [the queue migration](../../supabase/migrations/20261219120000_whatsapp_delivery_queue.sql) in an authorized release. The migration binds new paid tasks at job creation, backfills daily ordinals from existing live captures and adopts eligible unprepared work. Already prepared v1/v2 messages keep their earlier retry payloads. The v2 selector flag is only a fallback for unbound legacy work. Older task URLs under Operations still work. Check the current contact in Operations before using an earlier v1 draft.

Use [daily number fixtures](../../supabase/tests/whatsapp_daily_numbers.sql) and [QR contracts](../../supabase/tests/gift_delivery_qr_cards.sql) on a disposable database. Verify the actual hosted definitions before rollout, including optional timing wrappers. Check the alert in a mail client and the account chooser, QR scan and file handoff on a phone with controlled test data.

## Our evening

A captured standard purchase of the canonical `our-evening` product using `our-evening` template version 2 qualifies for the `evening` card. The first preparation binds the card to the order and delivery job. Retries reuse the binding and the original private link. A matching display title alone cannot qualify a different product for this card.

- The buyer email uses `/assets/store/email-covers/our-evening.jpg` and attaches `our-evening-qr.png`. The optional PIN remains separate. The email and QR open the same versioned gift.
- For manual WhatsApp delivery, use **Download QR card** and **Copy QR caption** after confirming the link send. The download checks the operator, contact revision, job and active gift again. It does not record a send. Complete both messages before choosing **Mark as sent**.
- The artwork comes from `Digital-Artifacts/Warehouse/gift-visuals/our-evening/v001/exports/`. The [recipient package](../../scripts/package-product-artifact.mjs) carries a lossless Paeth and Brotli encoding of `qr-blank.png`. The [server](../../supabase/functions/foreverlink-api/gift-qr/evening-artwork.ts) downloads only the fixed public blank, verifies its SHA-256 digest and then renders the private card. A missing or altered asset fails before dispatch. Preserve the content-addressed file when updating Pages. Use the matching `qr-layout.json` for the layout in `gift-qr/render.ts`. Keep private QR cards out of the public assets.

Before publishing, verify the recipient host and release identity for version 2, the bundled email cover and the manual delivery flags. The [Step 7 record](../history/releases/OUR-EVENING-20261218.json) identifies the hosted migration and API version. The two local Our evening migrations were combined on the host. Avoid reapplying them by filename. Keep the Store listing unpublished until the hosted recipient, real email client and phone QR scan checks have been authorized and completed.

## Recover a failed or stale send

- Inspect the current job and revision in Admin. A contact correction creates new delivery work. An old operator email or message draft may still exist, so reopen the current task before sending.
- Use the available retry for a definite pre-acceptance failure. A timeout or uncertain dispatch needs provider reconciliation before another send. The retry retains the original logical message binding.
- For an authorized resend, use the current contact and existing link. The server applies duplicate-send, expiry, and per-order limits. Pending manual WhatsApp work blocks a second manual request.
- Diagnose an internal email failure separately from an operator send or a customer email failure. Confirm the relevant provider receipt before recording a provider outcome.

## Required WhatsApp preview check for every gift launch

1. Register the HTTPS recipient root in [store-demos.json](../../app/data/store-demos.json). The [preview configuration](../../scripts/gift-link-preview.mjs) uses approved public artwork only. Our evening uses its own 1200 × 630 JPEG. Other gifts use the shared Forever Link image until a dedicated public image is approved. Keep customer names, messages, access codes and photos out of metadata.
2. Build with the [product packager](../../scripts/package-product-artifact.mjs) or [Hold Me Close packager](../../scripts/package-hold-artifact.mjs). Both validate the preview and include `_worker.js` and `_routes.json` in the upload. The manifest tracks `preview_files` separately from the bound renderer identity. The [preview packager](../../scripts/package-gift-link-preview.mjs) also supports an existing verified renderer directory. Upload the complete output, including any preview image in `delivery/`. Preserve the Pages fail-open setting.
3. Before upload, start `npx wrangler pages dev OUTPUT_DIR --port 8794` and run `node scripts/verify-gift-preview.mjs TEMPLATE_KEY http://127.0.0.1:8794`. Check the actual response with the Worker running. Static source HTML alone lacks its injected tags.
4. After deployment, **block Store publication until** `node scripts/verify-gift-preview.mjs TEMPLATE_KEY` passes on the public host. The check reads both `/` and `/v2/` with a WhatsApp user agent, validates the Open Graph values and recipient headers, and downloads the image to verify the MIME type and approved bytes. Never pass a customer link. Record the result and deployment ID.
5. Confirm the card visually in a WhatsApp draft using a disposable example, without sending a message. Record this separately from the HTTP checks. Test that the public demo, an invalid fragment, and an authorized test gift still behave correctly.

See the [local test guide](../engineering/local-gift-development.md), [email design system](../design/email-design-system.md), and [release records](../history/releases/).
