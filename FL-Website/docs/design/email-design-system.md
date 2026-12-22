# Forever Link email design system

The email layout uses the storefront’s warm paper, dark ink, wine buttons and four scarf diamonds. Headings use DM Serif Display and supporting text uses DM Sans. Georgia and Arial are the email-safe fallbacks.

**21 December 2026 · Local implementation.** The [desktop](../../reference/messaging/gift-delivery-qr-desktop.png) and [mobile](../../reference/messaging/gift-delivery-qr-mobile.png) examples use synthetic orders. The shared heading and action styles also apply to sign-in codes and payment confirmations. Keep the order reference, gift details, action and support contact readable with images blocked.

The 584px layout uses presentation tables, inline styles and solid background colors. Responsive and dark-mode styles progressively enhance that baseline. Statuses have text labels, product titles are rendered independently of their artwork, and primary actions stay available with images blocked.

## Templates

| Email | Template source |
| --- | --- |
| Gift delivery, with or without a QR card | `renderGiftEmail` |
| Payment confirmation and custom gift release | `renderAccountEmail` |
| WhatsApp delivery notification with daily order number and protected Admin link | `renderWhatsAppAlert` (`manual-whatsapp-v3`) |
| Earlier WhatsApp request with a protected Admin task and optional QR | `renderWhatsAppTaskEmail` (`manual-whatsapp-v2`) |
| Earlier internal WhatsApp request with a draft in the email | `renderManualWhatsAppEmail` (`manual-whatsapp-v1`) |
| Auth sign-up confirmation | `supabase/templates/email-confirmation.html` |
| Auth sign-in code | `supabase/templates/email-otp.html` |
| Auth invitation | `supabase/templates/email-invite.html` |
| Auth email address change | `supabase/templates/email-change.html` |
| Auth password reset | `supabase/templates/email-recovery.html` |
| Auth reauthentication | `supabase/templates/email-reauthentication.html` |

The shared components and Resend templates live under `supabase/functions/foreverlink-api/email/`. Product thumbnails live under `public/assets/store/email-covers/`. Update a cover and its title mapping together when a catalog title changes. Unrecognized titles use a text-only card.

Gift emails and WhatsApp drafts hand the finished gift to the purchaser, who chooses when to share the link or QR card. The gallery generator uses the earlier WhatsApp template and shows its draft alongside the operator email. The protected Admin handoff is covered by the [delivery worker tests](../../tests/gift-delivery-worker.test.ts).

**Buyer delivery email · 19 December 2026.** The owner requested clearer order information while retaining Forever Link’s existing visual design. Keep the order number in the subject and above the headline. The sender and recipient are gift details, so neither name should be assumed to identify the buyer. Check both previews and mention a QR card only when one is attached.

The Resend request includes HTML and plain text together. Auth sources produce both formats. The built-in Supabase Auth template setting takes the HTML body and renders its Go placeholders. The matching text files are available for review or an Auth transport that accepts both MIME parts. Keep Auth sign-up and sign-in on the one-time code templates. [Supabase Auth email templates](https://supabase.com/docs/guides/auth/auth-email-templates)

**Buyer gift page · 19 December 2026.** The owner requested **View your gift** in the email and a dedicated page for opening, copying and downloading. Keep those actions visible together so a buyer can share without viewing the gift first. The illustrated layout is an implementation choice. Check [mobile](../../reference/messaging/view-gift-mobile.png) and [desktop](../../reference/messaging/view-gift-desktop.png) with long titles, link-only gifts and blocked clipboard access.

## Updating and previewing

Run these commands from `FL-Website`.

1. Edit the shared components or the relevant template source. Run `node scripts/render-auth-email-templates.ts` to regenerate the hosted and isolated local Auth copies.
2. Run `node scripts/render-auth-email-templates.ts --check` to verify that the generated files match their source.
3. Run `node scripts/preview-emails.ts /path/to/preview-output` and open the generated `index.html`. Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` to use a system Chromium. The generator uses synthetic data, a mocked Resend request, and locally bundled public artwork and fonts.

The preview checks cover 780px desktop and 390px mobile, contrast in light and dark modes, and a 320px narrow layout with only inline styles and images blocked. Check the delivered messages in native mail clients during release acceptance.

For a hosted release, publish the storefront JPEGs before deploying the complete Edge Function module. In Supabase Auth, apply the corresponding HTML in each template slot. The subjects and Go placeholders are defined in `scripts/render-auth-email-templates.ts`. Keep the existing transport configuration and security notification toggles.
