# Gift preparation and link delivery — conceptual architecture

Date: 11 November 2026  
Status: Approved by the user on 11 November 2026. Local implementation and setup are tracked in [Gift link delivery](../GIFT-LINK-DELIVERY.md); approval does not assert deployment or provider delivery.

## 1. Scope and confirmed intent

Turn a completed personalization into an available gift, then deliver its gift link inside a predefined email or WhatsApp message. The purchaser can enter any delivery contact, including the gift recipient's. A delivery contact does not need a Forever Link account and does not become the gift's account owner.

Phase one delivers links. QR generation, QR attachments, scheduled gifting, custom-design fulfillment and live-payment activation are outside this proposal's implementation scope. A future QR code will encode the same gift link.

Recommended defaults, offered as design decisions: deliver immediately after release; send through each channel explicitly selected on the order; keep the same gift link across channels and retries; never silently switch destinations or channels. Message artwork and final wording can be chosen separately.

## 2. What “preparing” and “delivering” mean

**Preparation** validates and freezes the personalization, binds it to the correct published product template, creates or recovers its stable share token, and releases the gift when payment and other eligibility checks pass.

**Message preparation** fills a versioned communication template with the gift link and approved display fields. It creates a specific, repeatable message for a specific destination.

**Delivery** submits that message to the selected provider and tracks its outcome. Provider acceptance, confirmed message delivery and opening the gift are separate facts.

The product template and the communication template are different things. One renders the interactive gift; the other carries its link.

## 3. Overall flow

```mermaid
flowchart TD
    A[Locked personalization and delivery choices] --> C{Release eligibility}
    B[Server-verified live payment capture] --> C
    C -->|Eligible| D[Gift preparation worker]
    D --> E[Freeze content and private media manifest]
    E --> F[Bind published template and stable share token]
    F --> G[Release gift and start hosting]
    G --> H[Durably queue selected delivery jobs]
    H --> I[Recover gift link and fill message template]
    I --> J{Selected channel}
    J --> K[Email provider]
    J --> L[WhatsApp provider]
    K --> M[Store provider acceptance and message ID]
    L --> M
    M --> N[Signed delivery receipt]
    N --> O[Update channel delivery status]
    K --> P[Recipient opens gift link]
    L --> P
    P --> Q[Template requests authorized personalization]
```

Use the existing Supabase database, private storage, Vault, job queue and Edge Function worker. Keep external sending out of the browser checkout callback and the payment webhook transaction. The payment handler records an authoritative capture and queues or wakes fulfillment atomically; the worker performs the work later.

Existing preview preparation may happen before payment. It must not authorize release, start hosting or send a gift. Production fulfillment should be queued or made eligible again when payment is captured, so an earlier unpaid preparation attempt cannot exhaust the paid order's opportunity to fulfill.

## 4. Constructing and opening the gift link

```text
gift_url = registered_template_base_url + "#gift=" + share_token

Example only:
https://gift-address.example/#gift=<share-token>
```

Use the base URL bound to the order's template version and verified release. Keep any required path, such as `/v2/`; do not assume every product uses its domain root. Neither the purchaser nor the message template supplies an arbitrary gift origin.

The URL contains an opaque token, not the personalization itself. Opening it loads the reusable product shell. Its client reads the fragment and submits the token to the recipient API. The API validates the token hash, template binding, release, expiry, revocation and optional PIN, then returns the permitted personalization and temporary media access.

There is no need to build or publish a separate website for every purchaser. Customer text and media remain private and are hydrated into the existing product template.

The current implementation already stores a validation hash in the artifact row and a recoverable token in Vault. Reuse this design: the delivery worker recovers the token only after checking the specific job and released artifact, verifies its hash, and assembles the link in memory. Queue payloads and ordinary logs contain identifiers rather than raw tokens or full messages containing tokens. Cleanup destroys the recoverable secret under the gift's existing lifecycle rules.

The fragment keeps the token out of the initial request to the template host, but email/WhatsApp providers necessarily receive the full link inside the message. Treat the link as a bearer credential. Do not send a PIN alongside it by default, add third-party tracking to it, or include private personalization in link previews.

## 5. Responsibilities and records

| Part | Responsibility | Existing foundation / proposed addition |
| --- | --- | --- |
| Order | Payment eligibility, selected channels, delivery contacts, template and hosting snapshots | Reuse orders; revise the current buyer-controlled-contact assumption to support the chosen recipient |
| Personalization | Locked, validated text and owned, ready media | Reuse versioned personalization and upload validation |
| Artifact | Immutable prepared payload, media manifest, template release binding, token hash and Vault reference | Reuse existing artifact preparation |
| Release | Makes the gift available; records release time and hosting expiry | Reuse release transaction and eligibility checks |
| Delivery job | One logical message to one channel/destination revision | Extend existing jobs with stable artifact, destination and communication-template binding |
| Message template | Approved structure and allowed variables | Version email subject/HTML/plain text; bind WhatsApp template name, language and variable mapping |
| Delivery attempt | Individual dispatch, provider ID, acceptance and delivered/failed facts | Extend existing attempt history; preserve dispatch fencing |
| Receipt processor | Verify, correlate and deduplicate provider events | Reuse existing signed provider webhook handlers |

Keep payment receipts separate from gift messages. Purchase amounts, account-management links and financial details go to the purchaser's authorized account/contact, rather than automatically to a gift recipient.

Preserve the original delivery selection as history. A later address correction creates an auditable delivery revision; it must not silently rewrite an accepted send. Possession of a delivery email or phone number grants no order-management, payment-history or ownership-transfer rights.

## 6. Preparation and release transaction

The worker:

1. Claims the existing fulfillment job under a lease and checks the order again.
2. Requires locked, valid personalization; authorized ready media; and a compatible, enabled product release.
3. Creates the frozen artifact and stable token once, or verifies and reuses the existing artifact on retry.
4. Requires a matching server-verified live capture for a paid order. Existing free-gift rules remain separate.
5. Atomically records ready/released facts, calculates hosting expiry and inserts one deduplicated gift-message job per selected channel.

Either the release and delivery jobs commit together, or neither commits. A crash after commit leaves durable jobs for the next worker; duplicate capture events cannot create another release or initial message.

**Proposed availability rule:** after authorized release, the gift is available subject to its token, template, PIN, hosting and revocation checks. Delivery-provider acceptance must not be required to assemble or open the gift link. This removes the current circular dependency, where `gifts.link` waits for an accepted gift-ready message that would itself need the link. It also avoids a recipient seeing an unavailable gift when a provider delivers before its API response is recorded locally. Payment and private-access checks remain mandatory.

Hosting starts at release under the existing product policy. A delayed receipt or resend does not restart hosting. A messaging outage therefore consumes some hosting time; changing that commercial policy would be a separate decision.

## 7. Message preparation and channel adapters

Bind each logical delivery to the artifact/release, destination revision, communication-template version and exact variable values before its first external submission. Retries reconstruct that same message, even if the default template or account profile changes later. Do not persist an unencrypted rendered message containing the token as a convenient snapshot.

Example variable contract:

```text
gift_url          Required; recovered by the server
recipient_name    Optional display text
sender_name       Optional display text
gift_title        Optional product display title
```

**Email:** fill the predefined subject, HTML and plain-text versions. Use the same full URL in the “Open your gift” button and plain-text fallback. Escape display text and validate the URL before substitution. Keep click tracking disabled for these credential-bearing links; Resend's click tracking routes clicks through a redirect service. [Resend tracking behavior](https://resend.com/blog/open-and-click-tracking)

**WhatsApp:** use the configured, approved business-message template and put the full gift link into its declared variable. A body URL is the simplest initial proposal; a URL button can be evaluated against the approved template format. Preserve `#gift=` and the complete token. The sender should clearly identify Forever Link and the gift's sender.

For direct recipient delivery, the purchaser entering a number does not establish the recipient's opt-in to business messages. WhatsApp dispatch needs a supported way to record recipient opt-in, plus an approved template for business-initiated messages. A job without that prerequisite stays visibly blocked; do not silently send elsewhere. The method for obtaining opt-in from a surprise recipient remains an explicit product decision before WhatsApp launch. [WhatsApp Business Messaging Policy](https://whatsappbusiness.com/policy/)

Recommended providers remain the existing adapters: Resend for email and Meta WhatsApp Cloud API for WhatsApp. This is a proposal based on the current source, not evidence that either service is configured or delivering.

## 8. Sending, receipts and failure recovery

```text
queued → prepared → sending → accepted → delivered
                      │          └────→ failed
                      ├───────────────→ failed
                      └───────────────→ uncertain → reconciliation

Before sending: expired / revoked / cancelled → cancelled delivery job
```

These are conceptual delivery states; the gift's payment, preparation and hosting states remain separate.

- **Queued/prepared:** a durable job exists and its message inputs are fixed. No external send is claimed.
- **Sending:** persist the dispatch fence before the provider request. An expired worker lease after this point requires reconciliation, rather than an automatic duplicate send.
- **Accepted:** store the provider message ID and acceptance time. This confirms submission, not delivery.
- **Delivered:** a verified matching provider receipt confirms delivery. For email this means the receiving mail server accepted it, not that a person read it.
- **Failed:** record the known failure and classify whether retry is appropriate. Invalid destinations and rejected templates need correction; temporary, definitively unaccepted failures can use bounded backoff.
- **Uncertain:** a timeout, ambiguous provider failure, or crash after submission may mean a message was sent. Reconcile with provider evidence before another send.

Use one stable provider idempotency key for retries of the same logical email. Resend retains such keys for 24 hours, so application history and reconciliation must also prevent duplicates outside that window. Do not assume the WhatsApp adapter has equivalent request deduplication. [Resend idempotency keys](https://resend.com/docs/dashboard/emails/idempotency-keys)

Verify signed webhook bodies, correlate using provider IDs, and deduplicate event identities. Retain valid early/unmatched receipts for later correlation rather than losing them if they arrive before the local acceptance record. Handle repeated and out-of-order callbacks without erasing a known delivery; preserve later failures as history. A receipt after expiry records a historical fact and never reopens the gift. [Resend webhooks](https://resend.com/docs/webhooks/introduction)

Recheck release, expiry, cancellation and revocation immediately before dispatch. An explicit resend creates a new logical delivery, using the same still-valid gift link; an automatic retry belongs to the original delivery. Reconciliation and resend must not regenerate the gift token. Revoking a gift invalidates existing links; sending an email cannot recall a message already accepted by its provider.

## 9. Customer and admin view

Customer order progress can show **Preparing gift → Gift ready → Sending gift → Delivered**, with a clear retry/attention state when needed. With several selected channels, show each channel separately: for example, “Email delivered; WhatsApp needs attention.” Do not let the first successful channel hide another selected channel's failure. Existing aggregate `delivered_at` can remain the first confirmed delivery fact, but the interface must not label all selected deliveries complete from that field alone.

The purchaser can manage the order through authenticated account controls. The recipient can open the gift using its link and optional PIN without logging into the purchaser's account. Delivery does not transfer account ownership. A later gift-open event, if added, is separate from message delivery and should not be presented as proof that the intended human read it.

Admins need masked destinations, preparation/release status, per-channel attempts, safe failure reasons, provider references and explicit reconciliation/resend controls. Ordinary operational screens should not reveal the token, private media or full message body.

## 10. Approaches considered

| Approach | Tradeoff | Assessment |
| --- | --- | --- |
| Send within checkout/payment callback | Small initial code path, but couples payment acknowledgement to provider delays and duplicate-send recovery | Do not recommend |
| Extend the existing durable worker and provider adapters | Reuses leases, Vault, release checks and signed receipts; requires gift-link variables and stable delivery snapshots | Recommended |
| Introduce a separate workflow/messaging platform | Can help at larger scale, but adds another service, sensitive-data path and operational model | Defer until a demonstrated need |

The user approved the recommended existing-worker approach on 11 November 2026.

## 11. Current gaps and acceptance criteria

Current source has preparation, stable gift links, release, worker leases, provider adapters and signed receipt handling. The email and WhatsApp adapters currently send `/account`, not the personalized gift link. The delivery-contact language currently assumes buyer-controlled contact. Recipient availability currently depends on gift-message acceptance. Those are concrete integration changes required by this proposal.

The Razorpay integration is currently Test Mode only. Test captures deliberately create no real release, hosting or delivery entitlement. Develop this journey using simulated providers or an explicit isolated test harness; do not remove those safeguards to make a test purchase appear fulfilled. Production live-payment eligibility requires its own implementation and verification before automated paid gift delivery can launch.

Before implementation is called complete, demonstrate:

1. An eligible order creates one immutable gift and the correct stable `#gift=` link; its real personalization opens through that link.
2. Each selected channel receives its bound template with that exact link and destination, including a contact different from the purchaser's.
3. Duplicate payment events, worker restarts and safe retries do not duplicate release or the initial logical message.
4. Provider acceptance alone never displays confirmed delivery; signed receipts update the matching channel only.
5. An early webhook, an ambiguous send, an invalid destination and a mixed email/WhatsApp outcome produce recoverable, honest states.
6. Expired/revoked/unpaid/test-mode gifts cannot be sent through production delivery, and recipient delivery grants no purchaser privileges.

## 12. QR delivery later

Add a QR renderer between link recovery and message composition. It encodes the existing full gift URL and becomes another message asset, delivered through the same jobs, providers and receipt tracking. It creates no second gift, token, release or hosting entitlement. Any stored QR image is sensitive because it exposes the same bearer credential.

## Existing source anchors

- `supabase/functions/foreverlink-api/handler.ts`: fulfillment worker and notification dispatch.
- `supabase/functions/foreverlink-api/notifications.ts`: current account-link email/WhatsApp messages.
- `supabase/functions/foreverlink-api/notification-webhooks.ts`: signed provider receipt normalization.
- `supabase/functions/foreverlink-api/gifts.ts`: recipient token, PIN, session and media boundary.
- `supabase/migrations/20261109181322_hold_gift.sql`: stable token/Vault recovery, release, template binding and current availability rule.
- `supabase/migrations/20261110064912_product_gifts.sql`: extension of gift preparation to the other version-2 products.
- `supabase/migrations/20261109065452_delivery_receipts.sql`: delivery snapshots, dispatch fence, attempts and receipt lifecycle.
- `supabase/migrations/20261110070204_razorpay_test_pipeline.sql`: Test Mode isolation.

This document records the approved conceptual architecture. It does not assert current hosted configuration, live delivery, a commit or a deployment.
