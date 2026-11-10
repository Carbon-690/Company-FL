# Forever Link — website concept and confirmed decisions

Approved for retention by the owner on 23 October 2026. This document preserves the website concept, confirmed decisions and customer journeys from our discussion. The owner subsequently authorized expanding it into a complete paper architecture covering customer, recipient, owner/admin and designer experiences, as a foundation for frontend, backend logic and databases. Unsettled product choices remain explicitly open. This authorization does not include implementation or deployment, and does not reinstate the previously removed technical designs or research.

Updated: 25 October 2026, Asia/Kolkata. The owner explicitly adopted Forever Link — Admin Dashboard Architecture (V1) as the confirmed conceptual admin model and requested integration into this concept and the handoff. Section 17 records that model. Subsequent answers defer three waitlist questions (section 8), settle TransferCode expiry/current-owner link opening/manual revocation (section 13), and confirm paid-grace management permissions and the post-deletion cutoff (sections 6/16). Earlier confirmed customer/custom/hosting rules and explicit deferrals are preserved; optional features, illustrative displays and a recommended future implementation order retain their stated status.

Admin V1 clarification: the confirmed owner-only admin V1 has Overview, Gift Catalogue, Store Orders, Custom Orders, Customers & Support, Waitlists and Settings. It uses the existing backend, with one server-authorized immutable Auth ID through existing account authentication. Catalogue controls, broader search, recorded custom approval/release checks and minimal sensitive-action history are confirmed. The precise approval evidence method, standard-store refund policy, final hosting-extension prices and certain recovery/support procedures remain for later definition; corresponding controls wait for those rules. This is paper adoption only, without implementation or provider/cost validation. Existing order, ownership, hosting, cancellation/refund and explicit deferral rules remain in force.

Confirmed TransferCode decisions: initial guest codes have no automatic expiry; ownership-transfer codes expire seven days after generation. Opening one's own valid active link opens the authorized order without consuming its code. The current owner may explicitly Revoke TransferCode without replacement; Generate TransferCode remains on request. Expiry is checked when opening or redeeming a code, without requiring a dedicated expiry job. These are conceptual rules only (section 13).

Confirmed grace-period decision: during the seven-day paid hosting grace, gift viewing stays locked while the authenticated current owner may manage passcodes, generate/revoke TransferCodes and transfer ownership without renewing first. Renewal remains available to the current owner only. Management/transfer does not unlock access or extend hosting. Verified renewal restores the same URL/QR with the latest passcode configuration. After unrenewed content is deleted at the end of grace, passcode management, ownership transfers and normal renewal are unavailable; payment history remains preserved (sections 6/16).

Confirmed free-allowance decisions: each accepted pending request reserves one slot for its India request date (Asia/Kolkata); only its first successful delivery converts that reservation into consumed usage. Normal limits are guest 1/registered 3 total; busy-period limits are guest 1/registered 2 total, including guest reservations/usage. A reduction preserves already accepted requests and governs only subsequent acceptance. Delivery uses the existing first-provider-accepted gift-ready dispatch through at least one selected channel, even if it occurs on a later date. Section 4 records the counting/admission rules; reservation-release details remain open and retry mechanics remain deferred.

Latest custom-release notification decisions: each ticket offers Email, WhatsApp, Both or No Notification. Selected channels send automatically when admin releases the gift, with no separate Send button; access and hosting still start immediately on release. Use saved account contacts or buyer-controlled ticket-specific contacts. The ordering customer and admin may correct notification contacts before release; afterward corrections are admin/support-only. These decisions concern the initial release notice, not payment confirmation or deferred post-release update workflows (section 7).

## 1. The website

Forever Link lets customers create and share personalized digital gifts. It has three confirmed offerings for the first production launch:

- A digital gift store with an automated creation and delivery process.
- Custom orders, with personal consultation and preparation by a Forever Link designer.
- Creator and developer programme waitlists.

Remove the Handpicked/physical gifts section. Creator and developer programmes will remain waitlisted at launch; active earning and selling programmes are not part of the first release.

### Launch audience and market

- Launch customers are individuals buying personal gifts. Business/corporate gift buyers are outside the confirmed launch customer scope.
- The focus is the couples market, occasion-based digital gifts and greetings. Exact occasions and catalogue categories have not yet been specified.
- India is the primary target market.
- The owner plans to promote Forever Link through Pinterest and Instagram. Visitors may therefore arrive from foreign countries.
- Which foreign countries Forever Link will serve is undecided. Potential overseas traffic does not establish support for overseas orders.
- Website language or languages and transaction currency or currencies are undecided. No language or currency has been selected by implication from the Indian market focus.

## 2. Digital gift store: how it works

1. The customer discovers and chooses a digital gift.
2. The customer personalizes it with the content supported by that gift, such as messages, photos or music.
3. The customer completes a final review.
4. For a paid gift, the customer pays securely. For a free gift, the customer claims it within the applicable allowance.
5. The completed gift is created automatically.
6. It is made available and delivered to the purchasing customer under the applicable free/paid delivery rules. Standard paid gifts display “Expected within 15 minutes” and switch to “Your gift is ready” immediately on delivery completion (section 14). Free gifts can be generated, viewed and shared without signing in, within their allowance, and use the selected delivery channel(s).
7. The customer decides when and how to share the gift's unique URL or QR code with the intended recipient.

Standard gift content is locked after final review and checkout. The buyer cannot subsequently edit its messages, photos or music.

Delivery goes only to the purchasing customer. An alternate order email or WhatsApp number must be controlled by that same buyer; it is not the recipient's contact. The recipient receives the gift only when the buyer chooses to share the gift URL/QR. The owner explicitly discarded the friend's-email example, preserving buyer-only delivery and the existing order ownership/TransferCode rules.

For standard paid and free gifts, email and WhatsApp are individually optional, but the customer must select at least one delivery channel. When both are selected, deliver to both. This supersedes the earlier mandatory-both rule. For a guest paid order, WhatsApp carries the same applicable delivery contents described for email. Free gifts still receive no order-management link or TransferCode. Standard contact corrections follow section 16.

For custom orders, final customer approval is followed by admin release, which immediately enables access through the customer's dashboard. Each ticket offers Email, WhatsApp, Both or No Notification; selected release notices send automatically on admin release without gating access or requiring a separate Send button. This supersedes the earlier custom requirement for selected-channel dispatch before release; standard store delivery is unchanged. WhatsApp remains required for custom consultation/design discussion. Notification contacts may use saved account contacts or buyer-controlled ticket-specific contacts; the customer/admin may correct them before release, and admin/support only afterward (section 7).

The owner explicitly reconfirmed guest channel validation: email only, WhatsApp only or both are allowed; neither is rejected. At least one delivery contact is required. The earlier “Email * / WhatsApp optional” example is discarded. Use the checkout label “Your delivery email”, rather than “Recipient email”.

## 3. Guests and registered users

Both guests and registered users can purchase unlimited paid gifts. Paid purchases do not use the free-gift allowance.

Only paid orders receive a secure order-management link. Free orders do not receive an order-management link or TransferCode. Private order-management access is separate from the gift URL/QR shared with the recipient.

A paid-order management link opens the same Forever Link dashboard for guest tracking and authenticated role-based access. A valid prefilled TransferCode gives a guest limited read-only details without login; it does not grant protected actions. The first successful guest claim assigns purchaser-of-record and current ownership to that authenticated account. Original purchase financial/contact rights follow that purchaser association; each extension payment belongs to its own payer's history. Gift controls follow current ownership. If the actual buyer is different, support may correct the original purchaser association after evidence review without moving ownership (section 13). A guest link alone does not grant protected actions.

Purchases made while signed in are associated automatically with that user's Supabase Auth ID. Guest purchases are not imported by matching email: the first successful TransferCode claim links purchaser-of-record and ownership together. Subsequent normal code transfers move only gift ownership. Detailed eligibility and exceptional support procedures remain open.

Primary sign-in is Google. The secondary option is Email OTP, without a password. Registered ownership and permissions use the Supabase Auth ID, not an email address as a database key. Appropriately linked, verified Google and Email OTP identities should lead to the same stable account; actual linking behaviour must be verified before implementation is accepted. The latest generic examples of authentication verification do not add another sign-in method. Account email verification is required; detailed contact-change/recovery and verification flows remain open.

### Minimal account information

Account identity/ownership and order delivery contacts are separate. The owner supplied the following account model:

| Field | Confirmed rule | Intended use or remaining detail |
| --- | --- | --- |
| Email | Required and verified through authentication. | Sign-in, account identity/contact and recovery. Ownership still uses the stable Auth ID, not an email database key. Email-change and recovery steps remain open. |
| Display name | Optional and customer-entered. | Personalization and custom-order communication. No public profile feature or exact editing rules are implied. |
| System username | Automatically generated; customers do not choose it during signup. | A unique, public-safe reference where needed, including the existing custom-message username reference. It is not an authentication credential. Exact format and lifecycle rules remain open. |
| WhatsApp number | Optional; collected when the customer wants WhatsApp communication. | Can be saved as a convenience contact. Verification is needed to treat it as a trusted account communication contact, not merely as an order delivery destination. |
| WhatsApp verification flag | Track whether the saved WhatsApp contact is verified. | Verification method, timing and trusted-contact uses remain open. |
| Full name | Not required for the current normal flow. | A possible future requirement was mentioned without adopting one. |
| Postal address | Do not collect for normal digital orders. | Forever Link is digital-only. |

Username examples such as `abhay_7K2M` and `FL-A8K4P2` are illustrative, not an approved format or authentication mechanism. No manual username-selection, availability or rename workflow has been requested.

### Per-order delivery contacts and verification

The checkout-channel and dispatch-cutoff mechanics below apply to standard store orders. Custom final access is through the account dashboard after admin release. Its separately confirmed Email/WhatsApp/Both/No Notification choice, automatic selected-channel sending, contact sources and release-based correction cutoff are in section 7. Do not infer that every custom ticket must collect alternate contacts or enable a notification channel.

- A signed-in customer can choose delivery contacts that differ from saved account contacts. Different orders may use different email addresses and WhatsApp numbers, all controlled by the same buyer.
- Checkout can prefill saved account email/WhatsApp, and the customer can edit those order-specific values. Do not force every order to use account contacts.
- Keep an immutable original delivery snapshot for each order, conceptually containing `delivery_email`, `delivery_whatsapp`, `email_delivery_enabled` and `whatsapp_delivery_enabled`.
- Editing an account contact later must not retroactively modify earlier orders' snapshots. Before delivery, the signed-in original purchaser can correct the order's delivery contacts; after delivery, correction/redelivery requires support. A transferee cannot change the original purchaser's contacts. Original checkout snapshots and historical delivery records remain unchanged; corrections must not overwrite that history (section 16).
- Immutable snapshots do not establish permanent retention of delivery/contact data. Existing free-order expiry/deletion still applies; nonfinancial paid-order data retention is open. Payment history and receipts have the separately confirmed permanent account-access rule in section 6.
- The account email must be verified. A saved WhatsApp number is verified only when it is to be trusted as an account communication contact; saving/using a number for delivery must not become a mandatory purchase-time ownership check.
- Do not require verification of a registered customer's alternate order email/WhatsApp destination merely to deliver there. Guest delivery email/WhatsApp does not require an OTP or proof of contact control before purchase. No delivery-contact verification gate is added to the normal sending process.
- Delivery contact selection and account matching do not associate order ownership. Signed-in purchases attach by Auth ID; guest association continues through the valid TransferCode mechanism.
- Alternate destinations belong to the buyer, not the gift recipient. This is a product rule without a normal delivery-contact verification gate; no new enforcement method is selected. The recipient receives only what the buyer later shares. Delivery destination values do not replace the authenticated ownership/claim mechanism.

Accounts are unnecessary for ordinary store purchases, limited guest tracking with a valid TransferCode, receiving gifts or viewing gifts. The owner explicitly reconfirmed registration before custom-order terms/WhatsApp handoff and to access the registered-user remainder beyond the guest's one-unit allowance for a request date. These remain exceptions to the guest-first principle.

### One dashboard for tracking, claims and management

Immediately after payment is verified, send payment confirmation through the applicable selected contact channel(s). For standard paid store orders, it contains payment confirmation, order ID, product name, expected delivery time and a “Track Your Delivery” link to the same dashboard. For a guest order, the link carries the initial TransferCode. Registered-order codes remain in the owner's dashboard; registered buyers use authenticated account access. The gift URL/QR is not delivered at this point. The supplied illustrative guest URL is `https://foreverlink.online/account?transfer_code=RANDOM_SECURE_CODE`; final routing remains open. There is no additional tracking-token system. The standard store's second message is sent when the gift is ready (section 14). Custom access follows final approval and admin release, with an optional final notification; that optionality does not cancel the earlier payment-confirmation rule or settle its custom channel/content details.

When a guest opens a valid code-bearing management link, the dashboard reads the code and shows only:

- Order ID and purchased product.
- Purchase date and payment status.
- Basic preparation/delivery status.
- Estimated delivery time, when available.

Opening the link or reading these details does not consume the TransferCode. Protected access requires sign-in and appropriate rights: current ownership for gift controls; purchaser-of-record attribution for original gift-payment records and pre-delivery contact corrections; or the paying account for its own extension receipts. First guest claim establishes purchaser-of-record plus owner; verified support may correct the purchaser account alone. Guest views disclose no buyer email, account identity, private customization or sensitive payment details. Payment-confirmed status is distinct from amounts, methods or transaction identifiers. Gift-viewing URLs/QR remain a separate route.

During the sign-in/registration continuation, the code stays prefilled. Signing in through an eligible valid unused order link automatically claims an unowned guest order or transfers ownership to a different account and consumes that code; there is no separate Claim Order button in this journey. If the authenticated account is already the current owner, open its authorized order without consuming the active code or changing ownership. Future access is through My Orders without re-entering a code. Consumed, expired and revoked codes cannot associate the order, provide guest tracking or remain order-specific return routes. Their old URLs show a neutral inactive-link message directing the owner to their account.

Later account-to-account transfers are supported using fresh codes. Initial guest codes do not automatically expire; later ownership-transfer codes expire after seven days. Every currently active code provides the same limited guest preview, including later codes for already-owned orders. At most one code is active per order at a time; this does not mean one code for the order's entire lifetime. After a successful claim/transfer, expiry or revocation, do not automatically generate another code. The current owner can request Generate TransferCode or explicitly Revoke TransferCode without replacement (section 13). No extra tracking credential is introduced.

### Customer dashboard

The owner wants a simple dashboard with these capabilities:

| Area | Requested capability | Detail still open |
| --- | --- | --- |
| My Orders | Show purchases, current gifts and permitted history by role. Each account permanently retains only its own payment records/receipts, including extensions after transfer. Gift ownership does not move payment history. Guest original-payment attribution follows the first-claim/support-correction rules. | Presentation for a corrected purchaser who never owned the gift; final page grouping. |
| My Digital Gifts | Current owners can access standard gift URL/QR after Delivered; custom access is enabled immediately on admin release after final approval. Hosting/passcode rules still apply. Standard Ready/Delivery Failed gifts remain locked. Previous owners lose dashboard gift URL/QR access after transfer. | Presentation of expired/renewed gifts and final grouping with Custom Orders. Shared URLs remain governed by recipient-viewing rules. |
| Track Orders | Show pending standard orders and actual custom-order progress. Guests can see the defined limited details through any currently active code-bearing link. Initial guest codes have no automatic expiry; ownership-transfer codes expire after seven days. Grace/deletion permissions follow section 6; initial guest claim/history access is settled. | Remaining order-status definitions. |
| Custom Orders | View own custom tickets, progress, agreed price/payment action, own payments, cancellation/refund status and final artefact access immediately on approved admin release. Eligible orders offer Request Cancellation; creative discussion remains on WhatsApp. | Remaining navigation/status mapping, approval/release recording and cancellation edge cases; confirmed sequences are in section 7. |
| Manage Orders | Current-owner controls include post-readiness passcode changes, Generate TransferCode on request, explicit Revoke TransferCode without replacement and paid hosting renewal. These controls remain available during paid grace while viewing stays locked. After unrenewed content deletion, passcode management, ownership transfer and normal renewal end. A purchaser who is no longer owner has no Renew Hosting control. Standard store purchaser contact-correction rights end at first accepted gift-ready dispatch; custom notification contact self-service ends at admin release. | Other support details, post-deletion code-control presentation, custom notification defaults/message contents and renewal-payment record details. |
| Order association | An eligible unused code retained through link-based sign-in automatically claims/transfers the order; no separate Claim Order button. Initial guest codes remain usable until claimed or invalidated through authorized support, allowing later paid-order history access even after content deletion. The existing current owner opens their own order without consuming its active code. Later ownership transfers are allowed in grace but unavailable after content deletion. | Other edge cases. The earlier request for standalone manual code entry needs alignment with the final page/interaction design. |
| Account Settings | View verified account email, manage the minimal profile/optional contacts and sign out. System username is generated rather than selected during signup. | Exact editable fields, contact-change verification, trusted WhatsApp behaviour and recovery. |

The dashboard and order-management link must show the same underlying order information. They use one order system rather than separate guest and registered tracking systems. These area names describe the requested capabilities; final page grouping and navigation remain open.

## 4. Free-gift allowance

| Customer | Confirmed rule |
| --- | --- |
| Guest | One allowance unit per India request date without registration, consumed only by a successfully delivered free gift. Registration is required to access the registered-user remainder for that request date. |
| Registered user | Normally three allowance slots per India request date in total, including any guest slot already reserved or consumed for requests on that date. |
| Busy periods | Guest: one slot per India request date. Registered: two slots total for that request date, including guest reservations/usage. Already accepted requests are honored; a reduction applies only to subsequent requests. |
| Daily reset | Midnight India time, using Asia/Kolkata, for both guest and registered-user allowances. |

Example: a customer requests and receives one successfully delivered guest gift, then registers, all on the same India calendar date. On a normal day, that customer has two more allowance units for requests on that date, not three more. At midnight India time, a new allowance date begins for new requests: guests receive the one-unit allowance and registered customers receive their applicable allowance. Successful guest deliveries count toward the combined total for their request date if the customer registers or signs in; a later delivery date does not move them to another date's allowance.

### When the daily allowance is consumed

The owner confirmed successful delivery as the consumption point. Count one allowance unit when the free gift first becomes Delivered: an email or WhatsApp provider accepts its gift-ready message through at least one selected channel. The customer opening/reading the message or viewing the gift is not required.

The allowance date is the India calendar date (Asia/Kolkata) on which that free-gift request was submitted. If delivery succeeds after midnight or on a later date, consume the unit against the original request date, not the delivery date. For example, a request submitted at 11:59 pm on 25 October and delivered at 12:02 am on 26 October counts against 25 October; it does not use a 26 October allowance unit. Request-date attribution does not consume or deduct a unit before successful delivery.

- Submission, successful generation/internal Ready, pending dispatch and all-channel delivery failure do not consume an allowance unit by themselves.
- An abandoned or failed attempt that never reaches successful delivery consumes none. If it later reaches Delivered, count that gift once at its first successful delivery.
- If both channels were selected, the first accepted dispatch consumes one unit even if the other channel is pending or fails. A later success, retry or redelivery of that same gift does not consume another unit.
- This does not change the allowance amounts, India-midnight reset, combined guest/registered total, Ready-based hosting start or expiry/deletion rules. Deleting an expired free order does not erase the allowance already consumed.

A retry of the same gift does not move its allowance date to the retry date. Retry initiation/timing/attempt limits remain explicitly deferred to backend/database development.

### Pending reservations and changes to busy-period limits

- Each accepted pending free-gift request reserves one slot against its original India request date. Reservation is distinct from consumption: successful delivery converts the same reserved slot into one consumed unit, without counting it twice.
- New acceptance must account for that request date's consumed units and outstanding reserved slots under the applicable limit. If no slot remains, do not accept an additional request. This is the conceptual admission rule, not a selected locking mechanism or executable schema.
- Guest and registered usage form the existing combined request-date allowance. A guest slot already reserved or consumed counts toward that date's registered total after account association; registration does not grant three or two additional slots on top of it. The identity/abuse-prevention method remains unselected.
- When a busy-period reduction takes effect during the day, honor every request already accepted under the previous limit. Apply the lower limit only to subsequent requests; do not cancel accepted requests or reset the date's existing reservations/consumed usage. For example, three requests accepted under the normal registered limit remain accepted when the limit drops to two; the reduction does not create another available slot.
- Exact reservation-release conditions/timing for unsuccessful or abandoned requests, customer cancellation, busy-period activation/deactivation and the remaining coordination details are open. Failure or abandonment does not consume a unit without delivery, but that rule alone does not select when a reservation is released. Do not choose a timeout, retry schedule or cancellation workflow by assumption.

The website should discourage people from obtaining unlimited free gifts by switching email addresses. The specific tracking and verification approach has not been chosen. Preventing every attempt across different identities/devices cannot be guaranteed.

## 5. Recipient experience

The recipient opens the gift using its unique link. The buyer may optionally set a passcode. If a passcode is set, the recipient needs it to open the gift.

The recipient's gift link must not provide the buyer's private order-management access.

Viewing the gift does not require a Forever Link account. A QR code provides gift-viewing access through the gift link, not order ownership or management rights. The buyer controls sharing; QR presentation/download details and the remaining recipient experience are open.

After gift readiness, only the authenticated current owner can add/change/remove the paid gift's passcode. Changes take effect immediately for previously shared URLs too, without changing the gift URL/QR. During the seven-day hosting grace, passcode management remains available but viewing stays locked; verified renewal uses the latest passcode configuration. Once unrenewed gift content is deleted after grace, passcode management is unavailable. After transfer, the new owner controls the passcode and previous owners lose that control. Standard messages/photos/music stay locked. Sections 6/16 record these boundaries.

## 6. Hosting, renewal and deletion

| Gift type | Included hosting | Hosting extensions | Grace period |
| --- | --- | --- | --- |
| Paid digital gift, standard or custom | Six months. | Fixed +6 or +12 months; prices/currency unset. | Seven days of private retention for renewal. |
| Free digital gift | 24 hours. | Not available. | None; delete at expiry. |

Every paid Forever Link artefact follows this same standard hosting lifecycle, whether a normal store product or a custom order. Custom quotes negotiate the design/work price, not ordinary hosting terms. There is no normal per-ticket hosting configuration or separate hosting contract. An unusual future project could be handled as an exceptional support/business arrangement; this does not add enterprise projects or configurable hosting to launch scope.

Hosting starts at the applicable Ready event, not at payment or first recipient viewing:

| Gift flow | Ready event and hosting start | Initial final-gift access |
| --- | --- | --- |
| Standard store | The completed gift exists internally as Ready; hosting starts even if message dispatch is pending or fails. | First provider-accepted gift-ready dispatch marks Delivered and unlocks access (section 14). |
| Custom | Admin releases the completed artefact after final customer approval, marking `READY`. Hosting starts at that release. | Access and released dashboard availability start immediately at the same event; notification is optional. |

Technical completion, previews, revisions and waiting for customer approval/admin release do not start the custom hosting clock. The later standard-store Delivered event does not move its earlier Ready-based hosting start. These different Ready definitions preserve the same six-month hosting entitlement without charging custom customers for pre-release work time.

Only paid gifts are eligible for hosting extensions. At launch, offer exactly two extension blocks:

| Extension | Price | UI decision |
| --- | --- | --- |
| +6 months | Unset; the owner's “X price” is a placeholder. | One of the two confirmed choices. |
| +12 months | Unset; the owner's “X price” is a placeholder. | Intended to offer better value. Preferred/default presentation is a proposal for UI review, not an approved automatic selection. |

Do not add 1-month, 3-month, multi-year or lifetime hosting options to the initial offering. The included first six months remain unchanged. Free gifts cannot purchase hosting extensions. Prices may be adjusted before launch; no amount, currency or savings claim is inferred from the placeholders.

### Extension time calculation

Extensions always add to the existing hosting expiry, not to the payment date:

- Active hosting: `new_expiry = current_expiry + purchased_extension`.
- During the seven-day grace period: `new_expiry = expired_at + purchased_extension`.
- Early purchases stack onto the existing expiry. Six months remaining plus a 12-month extension leaves eighteen months remaining.

Owner's example: a gift expires on 10 October and is renewed for 12 months on 14 October during grace. The new expiry is 10 October of the following year, not 14 October. Waiting in grace does not add extra hosting time.

### Renewal permission

Only the authenticated current owner may purchase an extension for a paid gift during active hosting or the seven-day grace period. Rights follow gift ownership, not original purchase history. An original purchaser who transferred the gift has no Renew Hosting control unless they later become its current owner again. After a grace-period transfer, only the new current owner may renew. Normal renewal is unavailable once unrenewed gift content is deleted after grace. Historical order/payment access does not grant renewal rights.

### Extension payment history

Each account permanently retains access only to payments that account personally made. This includes original gift purchases and later hosting-extension payments/receipts. A new owner does not inherit anyone else's financial history, and an extension payer retains their own receipt/invoice after transferring the gift again.

For guest original purchases, apply the established first-claim purchaser-of-record association and evidence-based support correction. Permanent payment access does not prevent correcting a mistaken purchaser-account association; that correction is separate from gift ownership transfer and preserves actual payment facts.

### Restoration during grace

Once a hosting-extension payment during the seven-day grace period is successfully verified, restore gift access immediately. Use the existing gift URL and QR code with the latest passcode configuration, including changes made during grace. There is no second release or gift-delivery process. The new expiry still comes from adding the purchased months to the expired date, as defined above.

### Management during paid grace and after content deletion

The seven-day grace period retains the paid gift privately. Its authenticated current owner keeps the following management rights without renewing first; this applies equally to standard and custom paid gifts.

| Action | During the seven-day grace period |
| --- | --- |
| View gift through its URL/QR | Locked while hosting is expired. |
| Add, change or remove passcode | Allowed for the authenticated current owner; changing it does not unlock viewing. |
| Generate or revoke TransferCode | Allowed for the authenticated current owner under the existing code rules. |
| Transfer ownership | Allowed through the normal validated transfer flow; the new owner receives management rights. |
| Renew hosting | Allowed for the authenticated current owner only, using the existing +6/+12-month choices and expiry-based calculation. |

Passcode changes, code actions and ownership transfers do not restore access, restart hosting or move the hosting/grace deadline. After transfer, only the new current owner can renew; each payer retains their own financial history. Only a successfully verified hosting renewal restores the expired gift, using its existing URL/QR and latest passcode configuration.

When grace ends without renewal and gift content is deleted, passcode management, ownership transfers and normal hosting renewal are no longer available. An ownership-transfer code with time remaining on its seven-day lifetime cannot override that cutoff. This does not select automatic code revocation or the exact post-deletion code-control presentation. Historical payment records/receipts remain preserved under the payer-only rules. An unclaimed initial guest code retains its separately confirmed ability to associate the account with paid-order history; that first claim does not restore deleted content or enable the unavailable gift controls.

### Hosting notices and renewal confirmations

- Hosting-expiry notices follow the current owner at the time of the notice, using that owner's account contacts.
- Verified account email is the primary/default notification channel.
- A verified saved WhatsApp number may also be used if the owner has one and Forever Link supports hosting notifications through WhatsApp. That capability is conditional; no WhatsApp hosting-notification integration is confirmed here.
- Do not send hosting notices to historical original-checkout contacts merely because they were used for the gift purchase.
- Send renewal confirmation to the account that actually paid for the extension, through that account's current verified contact channels. Normally that account is the current owner because only the current owner may renew.
- Keep the payer's receipt/invoice permanently in their own payment history after any later gift transfer.
- **Owner-deferred for later:** expiry-reminder scheduling. The suggested 30-days-before, 7-days-before, on-expiry and near-end-of-grace notices remain an unconfirmed proposal. No final-warning offset or notification schedule is selected, and those timings must not be assumed.

When a paid gift's hosting expires:

1. The gift stops being accessible to recipients.
2. Its content remains private for a seven-day renewal grace period.
3. The authenticated current owner can manage its passcode, generate/revoke codes, transfer ownership and renew during that period as defined above; viewing remains locked until verified renewal.
4. If it is not renewed, the gift content is deleted after the seven-day grace period. Passcode management, ownership transfers and normal renewal then end; historical payment access remains.

When a free gift's 24-hour hosting expires, delete the free order from the database and delete its gift content directly. There is no private renewal grace period or hosting extension for free orders.

Gift content includes personal messages, photos and music. Accounts permanently retain their own payment history and receipts/invoices, separately from gift-content expiry/deletion. Retention of other paid-order, contact, delivery and support data remains open. Deleting an expired free order does not reset the customer's daily free-gift allowance; that allowance resets at midnight India time.

Extending hosting does not unlock editing of standard gift content. The same fixed durations, expiry-based stacking, current-owner renewal, grace restoration and other hosting rules apply to custom artefacts. Later custom design changes follow the agreed-work/payment rules in section 7. The owner has deferred post-release update approval/release, URL/access continuity and hosting-expiry effects for now; do not assume an answer or a new included hosting term.

## 7. Custom orders: how they work

### Division of responsibility

Custom orders are account-only. The owner wants the human creative process on Forever Link Business WhatsApp, with the website providing identity, order administration, payment and final artefact access.

| WhatsApp | Forever Link website |
| --- | --- |
| Requirements and concept discussion. | Authentication and account association. |
| Personal price negotiation. | Custom-order/ticket creation and terms-acceptance record. |
| Design discussion, previews and revision requests. | Commercial/production progress and the agreed price/payment action. |
| Final design agreement and general communication. | Verified payment, permanent own-payment records, final artefact access and order history. |

Do not build website revision rounds, revision-request forms or a duplicate preview-approval conversation. No separate state for each revision is required. Previews, revisions and final customer approval take place on WhatsApp. Scope, price and revision terms are agreed for the specific ticket before full payment, and the agreed scope/revision allowance is recorded against that ticket. There is no universal fixed revision allowance. Final approval is required before the separate admin release action. Admin V1 confirms recording that WhatsApp approval occurred and checking it before release; the exact evidence/recording method remains deferred for later definition.

### Confirmed complete sequence

Account required → Terms accepted → Ticket created → WhatsApp discussion → Scope + price + revision terms agreed → Full payment → Design / revisions on WhatsApp → Final approval → Admin releases artefact → Dashboard access immediately enabled → Optional notification.

These are confirmed business steps. `PAID` identifies verified payment before design; only an explicit admin action starts `IN_PROGRESS`. Custom `READY` is the later admin release after final customer approval, when hosting/access start. The cancellation/refund milestones below are also owner-supplied; none finalizes a physical database enum or the full production state model.

### Request creation and WhatsApp handoff

1. The customer opens the Custom Order page and signs in or creates an account.
2. The customer reads and accepts the Custom Order Terms & Conditions.
3. Forever Link creates a custom-order record and a unique ticket number, associated with the authenticated customer's stable account user ID. Record the terms-acceptance date/time.
4. The customer selects Continue on WhatsApp. Business WhatsApp opens with the ticket and username prefilled.
5. The customer presses Send and discusses the request with the owner/designer.

The ticket identifies the custom order and is the primary human/internal working reference. The stable account ID identifies the customer; username is a human convenience reference, not the relationship key. The ticket exists before payment and before the customer sends a WhatsApp message. Creating the request or opening WhatsApp does not prove a conversation started, payment succeeded or paid work was accepted. This resolves the earlier uncertainty about when the consultation request becomes a custom-order record; payment remains a separate fact.

The last explicitly fixed prefill was:

```text
Username : xxx
Order_ticket : xxxxxxx
```

The latest request offers a longer greeting/ticket/username/display-name message as an example, rather than fixing exact wording. Final replacement wording, the ticket format and optional-name handling remain open. Example values such as `FL-C-10482`, `@abhay123` and a customer's name are not fixed formats or a new required-name rule. The suggestion that usernames could change does not approve a username-change feature.

### Negotiated price and payment

- The owner/designer may discuss requirements/concepts, check feasibility and negotiate on WhatsApp before payment. Agree the scope, price and revision terms for the specific ticket, and record its agreed scope and revision allowance.
- Admin enters the agreed negotiated amount against that customer's specific custom order/ticket. The website provides the corresponding payment action in the customer's dashboard.
- Payment happens through Forever Link's secure Razorpay checkout associated with the ticket and agreed price. WhatsApp is the negotiation channel, not the payment mechanism. No automated quotation engine is selected.
- Payment confirmation must follow verified payment, and the customer retains the applicable permanent own-payment record/receipt. No client click or WhatsApp message counts as payment verification.
- The customer pays the full agreed amount through the dashboard. Verify that payment before actual design/production or included revision work begins. Prepayment discussion/concept/feasibility work is allowed as described above. No advance/balance system is included initially.

The confirmed initial work sequence is: Scope agreed → Price agreed → Full payment through dashboard → Payment verified (`PAID`) → Admin explicitly moves ticket to `IN_PROGRESS` (Design Started) → Design work begins. Revision terms are also agreed before payment. Payment verification alone does not start design. A valid cancellation request while `PAID` instead moves the ticket to `CANCELLATION_PENDING` and blocks the transition to `IN_PROGRESS`.

The example price of ₹1,499 is illustrative; it does not select custom pricing or transaction currency. Quote changes, expiry and payment failures remain open. Cancellation/refund entitlement, request intake and manual launch processing are confirmed below; unselected edge cases remain open.

### Creative work and customer progress

Requirements, concepts, previews, revision requests and final design agreement stay on WhatsApp. The designer prepares the artefact and uses the website to update commercial/production milestones. Website progress reflects actual work rather than the standard store's artificial reveal delay.

The customer can view their own custom order, ticket, status/progress, agreed price/payment status and receipt/payment history, and use Continue Discussion on WhatsApp. Revision terms are agreed per ticket before payment, and the agreed scope/revision allowance is recorded against the ticket. An illustrative two-revision allowance is an example, not a global policy. Final customer approval follows design/revisions and is required before admin release.

For requests outside the recorded agreement, including changes after final approval:

1. Discuss the additional request on WhatsApp.
2. Agree the additional scope/price. Forever Link may decide case by case that a small change is free or requires an additional charge.
3. For a paid extra, admin adds the extra payment to the existing ticket; the customer pays through the dashboard and payment is verified before extra work begins.
4. Perform the agreed extra work. A free change does not require an extra payment.

The supplied paid-extra sequence is: Additional request → Discuss on WhatsApp → Additional price agreed → Admin adds extra payment to ticket → Customer pays → Extra work begins. Payment verification follows the established trusted-payment rule. Extra payments belong to the same ticket, with their own payment records/receipts; do not replace original payment history. There is no automatic entitlement to unlimited revisions or customer self-service editing. The owner has explicitly deferred the three post-release update questions: approval/re-release, existing-version availability/URL/QR continuity, and hosting-expiry effects. Do not decide or re-ask them for now; no automatic replacement, re-locking or hosting reset is selected.

The request illustrates production labels including `DISCUSSION`, `QUOTE_PENDING`, `PAYMENT_PENDING`, `PAID`, `IN_PROGRESS`, `READY`, `COMPLETED`, `CANCELLED`. `PAID`, admin-controlled Design Started (`IN_PROGRESS`) and approved admin release (`READY`) are confirmed, together with the cancellation/refund flow below. Other production labels, the full state model and physical storage mapping remain open. Opening WhatsApp cannot establish Discussion Started or Design Started; payment verification, conversation and elapsed time cannot automatically start design. A valid pre-design cancellation request blocks the admin from starting it.

### Final artefact and release boundary

Admin associates the final artefact with its custom order and releases it only after full payment, design/revisions and final customer approval. The release action validates relevant verified payment, an existing final artefact and recorded WhatsApp customer approval; exact approval evidence capture is still deferred. Release marks custom `READY`, enables final access/URL/QR in the customer's dashboard and starts six-month hosting. Completing/attaching the design, previewing or approval alone does not mark Ready/start hosting. The custom-order area is the authoritative final-access location; My Account → Custom Orders → ticket is a conceptual journey, not finalized routing/layout.

Keep pre-release production/approval stages separate from Ready. The supplied example is `IN_PROGRESS` → Preview / Awaiting Approval → Approved → Admin releases → `READY`. Preview/Awaiting Approval/Approved are semantic internal stages; their exact labels/storage remain illustrative. Technical design completion is not commercial release. At custom `READY`, final access begins, the six-month clock starts, the dashboard shows the artefact as released, and the selected release-notification channels send automatically unless No Notification was chosen.

Owner's example: technically finishing a design on 1 November does not start hosting while revisions/approval are pending. If final approval and admin release occur on 10 November, the six months start on that 10 November release. Approval on its own without release does not start hosting.

**Confirmed custom release rule:** final approval → admin release → immediate dashboard access → optional notification. Custom access does not wait for provider acceptance, a sent notification, message reading or recipient acknowledgement. No standard-gift artificial reveal delay is added. A notification that is omitted, pending or failed does not delay or reverse custom access after release. WhatsApp may point back to Forever Link; it is not permanent artefact storage.

This expressly supersedes the earlier custom selected-channel delivery/access gate. Standard paid/free store gifts continue to use section 14's first-provider-accepted gift-ready dispatch rule. The optional custom release notification is informational and follows the confirmed choices below. No retry schedule or policy is inferred.

Buyer-controlled recipient sharing and passcodes remain separate access conditions. Custom Ready is now explicitly mapped to approved admin release, and the shared paid hosting policy in section 6 applies, including grace-period management/transfer rights, current-owner renewal and immediate restoration of existing URL/QR with the latest passcode configuration after verified grace renewal. No second design approval/release is required merely for that renewal. Custom Ready is a commercial release point; the standard store retains its separate internal Ready and provider-accepted Delivered events. Remaining UI wording and physical status layout are open; custom notification contact-correction permissions are now confirmed below.

### Custom initial-release notifications and contact correction

The owner confirmed the following per-ticket rules on 25 October:

| Area | Confirmed rule |
| --- | --- |
| Channel choices | Offer Email, WhatsApp, Both or No Notification for the ticket's final-release notice. |
| Sending | Admin release automatically sends through the selected channel(s), including both when Both is chosen. No separate Send button. No Notification means no final-release notice. |
| Contact sources | Allow saved account contacts and buyer-controlled ticket-specific contacts. These are the buyer's contacts, not recipient delivery destinations. |
| Before release | The ordering customer and authorized admin may correct notification contacts. |
| After release | Contact correction is admin/support-only, even if a selected notice is pending or failed. Release is the cutoff; provider acceptance is not. |

Notification selection or dispatch does not replace the required WhatsApp consultation/design conversation. Access and six-month hosting start immediately on approved admin release regardless of notification omission, pending dispatch or failure. Selecting No Notification applies only to this final-release notice: the existing verified-payment confirmation requirement remains, with its custom channels/content still open.

Keep ticket-specific contact records distinct from account identity. Existing purchaser/current-owner separation and immutable original-contact/history rules remain: profile edits do not rewrite prior ticket contacts/history, and a transferee does not gain the buyer's contact-correction rights. Exact storage is not selected. Defaults, exact notice contents and remaining message-record details remain open. Post-release contact correction does not select automatic resending or a retry policy. These initial-release sending rules do not answer the explicitly deferred questions about updating an already released custom artefact.

### Cancellation, refunds and correcting Forever Link errors

The owner confirmed one design-start boundary: **only an explicit admin action changing the ticket to `IN_PROGRESS` marks Design Started**. Full payment must already be verified. Requirements/concept discussion, feasibility checks, quotations and WhatsApp negotiation do not count as production. Refund eligibility follows the order's historical state at the recorded cancellation-request time, not its state when admin reviews it. Conversation, delayed review or a later state change must not remove a pre-design entitlement. A later Ready/approved/released state is not an unstarted order.

| Situation | Confirmed policy |
| --- | --- |
| Valid customer cancellation requested while `PAID`, before Design Started. | 100% refund entitlement preserved at request time; move to `CANCELLATION_PENDING` and block `IN_PROGRESS`. |
| Customer requests cancellation after Design Started. | No automatic or guaranteed cancellation refund; resolve case by case through WhatsApp/support. A partial refund may be offered where reasonable, without a fixed completion-percentage formula. |
| Customer cancels after final approval. | Normally non-refundable; changing their mind alone does not qualify. |
| Customer cancels after final artefact release. | Normally non-refundable; changing their mind alone does not qualify. |
| Forever Link made a genuine mistake, such as releasing an artefact that differs from the final approved design. | Correct the mistake without charging the customer. Do not treat this as paid out-of-scope revision work. |
| Forever Link cannot provide the agreed work. | Cancel and provide a 100% refund for that custom order unless the customer accepts an alternative. Include amounts already paid for agreed extra work that Forever Link cannot provide. |
| Customer accepts a cheaper revised solution/reduced scope. | Agree the revised terms and continue; refund the price difference. |

The inability-to-provide remedy remains applicable after work starts; it is not removed by the normal case-by-case cancellation rule. Forever Link may offer an alternative before cancellation, but the customer must accept it. If the customer declines, the full refund applies. No automatic scope substitution, proportional production deduction or design-completion percentage tracking is selected.

Record cancellation and the refund against the ticket in the customer's dashboard; do not delete the ticket as the cancellation/refund action. Preserve the original payment records and the associated refund information. This does not choose permanent retention of all nonfinancial ticket/media/support content; those retention details remain open.

**Request channels and timing:** the dashboard is the official self-service route; WhatsApp/support remains available. Eligible custom orders show Request Cancellation. A dashboard request immediately records `cancellation_requested_at` and `status_at_request`. For WhatsApp/support, admin records the request against the ticket using the time Forever Link received the cancellation message, and the order state at that time, rather than the later data-entry/review time. No automatic WhatsApp-message ingestion is selected.

**Pre-design protection:** a valid request while `PAID` moves to `CANCELLATION_PENDING` and freezes the ticket from entering `IN_PROGRESS`. Admin cannot start design afterward to remove that entitlement. A request received while `PAID` remains eligible for 100% even if reviewed later. A request received after Design Started retains the existing case-by-case policy. Whether an in-progress cancellation request pauses ongoing production is not decided by the pre-design freeze rule.

**Manual refund execution at launch:** all custom refunds are reviewed and initiated by admin. Pressing Request Cancellation does not immediately send money through Razorpay. The system determines policy entitlement and displays, for an eligible pre-design request: “Eligible for 100% refund — cancellation requested before design started.” Admin checks payment problems, duplicate requests or unusual account situations; this review does not grant discretion to deny an otherwise valid 100% entitlement.

The owner-supplied execution sequence is: Request recorded → System determines entitlement → `CANCELLATION_PENDING` → Admin reviews ticket → Admin selects Approve Refund → Refund submitted through Razorpay → `REFUND_PENDING` → Refund confirmed → `REFUNDED` / `CANCELLED`. Submission is distinct from confirmed refund; do not report a submitted/pending refund as completed. These are conceptual workflow milestones, not a selected single database enum or provider implementation. The distinction between cancellation outcome and payment-refund outcome must be preserved in the eventual model.

Automatic pre-design refund execution is a possible later change, explicitly outside the launch model. Request-withdrawal/reopening, failed/duplicate-processing safeguards, refund timing/provider details, handling of work already started before a WhatsApp request is entered late, separately cancelled later extras and post-release refund/access consequences remain open. Late entry does not change the receipt-time entitlement. Detailed visibility of Request Cancellation after Design Started also remains open; case-by-case WhatsApp/support remains available. Do not invent additional automation, processing promises or state transitions.

### Owner/admin and designer working area

At launch, the owner manages the website and prepares custom gifts personally. Admin V1 confirms a private owner-only workspace with one authorized immutable Auth ID through the existing account sign-in system (section 17). Designer is a function performed by that owner; separate designer logins, staff invitations, multiple admins and granular staff permissions are outside V1 scope.

The requested admin working area supports:

- Shared admin lookup by ticket number, order reference, username, account email and relevant payment/delivery reference, following records to their customer/order context (section 17).
- Viewing all custom orders, recording agreed scope/revision allowance, setting the negotiated amount, adding agreed extra payments, explicitly marking Design Started through `IN_PROGRESS`, updating progress, recording WhatsApp final approval, attaching/releasing approved artefacts and adding internal notes.
- Recording support cancellation receipt time/historical state, reviewing system-determined entitlement and operational issues, and selecting Approve Refund to initiate the Razorpay refund. A valid `PAID` cancellation prevents Design Started. Preserve the request/refund history against the ticket; remaining processing safeguards/layout are open.
- Viewing the associated customer, order, payment and artefact context, with links to relevant standard/custom orders, owned gifts, previous ownership records, payment history and support records. This does not define new support workflows or customer access to those records.

The supplied grouping is a conceptual starting point:

| Group | Requested information |
| --- | --- |
| Customer | Stable user ID, system username, verified account email, optional display name/saved WhatsApp and account creation date. |
| Custom order | Ticket, creation date, current progress, terms-acceptance date/time, agreed scope/revision allowance, negotiated price, payment/artefact status, final artefact reference and internal admin notes. |
| Payment | Initial and any agreed extra payments against the ticket: amount/status, Razorpay order/payment reference, payment date, own receipt/invoice and refund information if applicable. |
| Related activity | Links to the associated customer's relevant orders, gift ownership/history, payments and support context. |

The four information groups remain a conceptual detail layout; precise fields, search matching, internal-note editing/retention and visual layout are open. Owner/admin access and search categories are now confirmed by V1 (section 17). Request Cancellation, request-time information, the entitlement message and manual Approve Refund workflow remain confirmed. Customers see only their authorized orders/payments; internal notes and the admin's broader operational view are not customer permissions.

### Conceptual relationships and remaining decisions

A unique ticket identifies one custom order, which refers to its authenticated customer by stable account ID. Admin follows that account relationship to relevant Forever Link activity; do not copy the whole profile into each ticket. Custom information needs include identity/ticket/account association, status, terms acceptance, recorded agreed scope/revision allowance, negotiated price, original and any additional payment references, final artefact reference, creation/completion times and internal notes. One ticket can have the initial payment plus separately agreed extra payments. This is not an executable schema or finalized table design; detailed physical relationships to general orders, payments and artefacts remain open.

Payment/revision/extra-work, initial approval/release, Design Started, cancellation/refund intake/manual execution and shared paid hosting are confirmed. Custom initial `READY` is approved admin release and starts hosting/access together. Post-release update approval/release, URL/access continuity and hosting-expiry effects are owner-deferred for now, rather than the next interview questions. Other open areas remain in section 10. No delivery-retry policy or hosting-reminder schedule is reopened.

## 8. Creator and developer programmes

Keep both programmes on the website as waitlists for the first production launch. Visitors can express interest; the programmes must not appear to offer active participation or earnings yet.

Programme launch dates, participation terms and future earning arrangements remain undecided.

Admin V1 includes a Waitlists area for received submissions, programme type, submission date and contact information where collected. Exact customer submission fields/account requirements remain open. Export is optional. This administration does not introduce active creator/developer participation, payouts, scoring or onboarding (section 17).

**Owner-deferred for later — 25 October 2026:** the owner left the three waitlist questions open: whether joining requires an account; which fields each programme collects and which are required/optional; and whether submission receives an on-page confirmation, an email/WhatsApp acknowledgement or both. Do not decide or re-ask these questions for now. Both launch waitlists and the confirmed admin inspection capability remain in scope; no submission or acknowledgement rule is selected.

## 9. Budget constraint

The confirmed monthly hosting/backend operating budget is up to INR 1,000, excluding payment transaction fees. This is a budget requirement, not a verified running-cost estimate. The owner has now supplied the technical selections in section 12; their feasibility within this budget has not been assessed or verified.

## 10. Decisions still open

These have not been decided and must not be presented as approved features or policies:

- Supported service countries beyond the primary Indian market, website languages and transaction currencies.
- Remaining admin field/search/transition details, bootstrap/recovery procedure, activity-record coverage/retention and precise visual layouts. Owner-only access through one server-authorized immutable Auth ID, seven-section navigation, catalogue/operational controls and shared search are confirmed in section 17; do not re-ask those scope choices.
- Exact generated username format/lifecycle and account-setting edit rules. Minimal account fields and automatic username generation are confirmed.
- **Owner-deferred for later:** creator/developer waitlist account requirements, collected fields and required/optional status, and submission confirmation/acknowledgement channels. Do not decide or re-ask these three questions for now; the launch waitlists and admin inspection scope remain confirmed.
- **Left for later by the adopted admin V1:** final hosting-extension prices. Currency and preferred/default UI treatment remain unselected. Admin price-entry capability for the two established blocks is confirmed; provisional amounts are not launch prices. Durations, expiry stacking and current-owner renewal stay settled.
- **Owner-deferred for later:** hosting-expiry reminder timing, including the proposed 30-day/7-day/on-expiry schedule and final grace warning. Notice recipients/channels and payer confirmations are confirmed in section 6; WhatsApp hosting notifications remain conditional on support for that capability.
- Account-email change/recovery, trusted WhatsApp verification method/uses and safe linking of Google and Email OTP identities. Verified account email and no normal delivery-contact verification gate are confirmed.
- Exceptional support-invalidation procedures, exact post-deletion TransferCode controls/status treatment, and own-transfer entry fields/counterparty visibility. Grace-period passcode/code management, ownership transfers and current-owner renewal are confirmed; after unrenewed content deletion, passcode management, later ownership transfers and normal renewal end (sections 6/16). Initial guest claim/history access remains available until claim or authorized support invalidation; seven-day ownership-transfer codes, current-owner link opening without consumption and explicit owner revocation without replacement stay settled (section 13). Post-transfer dashboard visibility is defined in section 16.
- Busy-period activation/deactivation, reservation-release/cancellation conditions and remaining in-flight coordination/processing details. Normal guest/registered limits are 1/3, busy limits are 1/2 total including guest reservations/usage. Accepted pending requests reserve one request-date slot; first delivery converts it into consumed usage. Midday reductions honor accepted requests and govern only subsequent acceptance (section 4). No release timer, cancellation flow or retry mechanics is selected.
- The method and limits of abuse prevention across different email addresses.
- Supported personalization fields, upload limits and overall demand.
- Operational handling of delivery-contact corrections and retries. Gift ownership transfer does not authorize the new owner to change the original purchaser's contacts.
- **Owner-deferred to backend/database development:** retry initiation, intervals/attempt limits and the failed-channel policy after partial delivery. Do not select these parameters or re-ask them during conceptual discovery. The first accepted gift-ready dispatch defines Delivered, and hosting starts at Ready; both rules remain confirmed.
- Custom final-release notification defaults, exact contents and remaining message-record details. Email/WhatsApp/Both/No Notification choices, automatic sending on admin release without a separate Send button, saved-account or buyer-controlled ticket-specific contacts, and customer/admin correction before release versus admin/support-only afterward are confirmed in section 7. Custom payment-confirmation channels/content remain open; No Notification does not cancel that separate requirement. Retry/resending and deferred custom-update policies are not selected by these answers.
- Remaining custom cancellation/refund edge cases: request withdrawal/reopening, failure/duplicate safeguards, processing timing/provider details, separately cancelled later extra work, in-progress cancellation/production interaction, post-start dashboard button visibility and post-release refund/access consequences. Section 7 settles both channels, request-time entitlement, the `PAID` cancellation freeze and manual admin execution; do not reopen them.
- **Owner-deferred for now:** approval/re-release of updates to an already released custom artefact (including free corrections), existing-version availability and URL/QR continuity during updates, and effects on existing hosting expiry. Do not decide or re-ask these three questions for now. Ordinary hosting and agreed-work/payment rules remain settled; no approval requirement, URL behaviour, availability change or hosting reset is inferred.
- Complete status storage mapping and remaining transitions. Admin recording of final WhatsApp approval and validation before custom release are confirmed; the exact evidence/recording method is left for later by V1. `PAID`, explicit admin `IN_PROGRESS`, custom-release `READY`, cancellation/refund milestones and initial Ready/hosting/access mapping stay settled. Preview/approval labels and physical status storage remain open.
- Final custom WhatsApp prefill, ticket-number format, quote-change/expiry handling, internal admin-note editing/retention and exact working-area layout. The longer prefill and sample amounts/names are examples, not fixed formats or a required-name rule.
- **Left for later by the adopted admin V1:** certain account-recovery/support procedures and standard-store refund rules; corresponding controls await settled policy. Detailed evidence/decision procedure, correction notifications, evidence retention and disputes remain undefined. WhatsApp support and restricted evidence-based purchaser-account correction are confirmed; correction preserves ownership/original payment facts.
- Purchase-record presentation for a support-corrected actual buyer who never owned the gift. Do not invent an ownership event or own-transfer history from the purchaser-account correction itself.
- Custom refund edge cases not settled in section 7 and nonfinancial order/contact/delivery/support/activity retention. Standard-store refund policy is left for later, not chosen by admin V1. Custom cancellation/refund retains its ticket; personally made payments/receipts remain permanently available to their account.
- Conceptual fields/cardinalities and physical structures not supplied by the owner, including catalogue/order versioning details, custom/general orders/payments/artefacts, allowance records versus free-order deletion, delivery/correction history and secure owner-dashboard TransferCode display alongside hash-only storage. Section 17 confirms admin information domains and minimal sensitive-action history, not final tables.
- Razorpay integration details, identity-linking validation and feasibility of the selected services within the operating budget.
- Final customer-facing page layouts/navigation and visual identity/motion. Admin V1's seven conceptual navigation groups are confirmed; precise layouts, visual treatment and final metric selection remain open. Waitlist export is optional, not a mandatory V1 feature.
- Which existing prices, testimonials, ratings and customer counts should carry forward.

## 11. Paper architecture: scope and discovery status

The owner requested a complete conceptual model before building the website, with explicit questions wherever information is missing. This paper architecture must cover customer and recipient experiences plus the owner/admin and designer working areas. Its purpose is to provide a foundation for frontend, backend logic and databases.

The blueprint will progressively define page relationships, user journeys, roles and permissions, business rules, order/gift states, exception handling, and the information and relationships those confirmed behaviours require. These are areas to define, not approval of any as-yet-unspecified feature, page, workflow or database structure.

### People and access: current knowledge

| Person or role | Confirmed behaviour or scope | Still to define |
| --- | --- | --- |
| Guest customer | Unlimited paid purchases; one free gift per India calendar day; buyer-controlled delivery without purchase-time verification. Active links show limited tracking; first successful claim establishes purchaser-of-record plus ownership. Unlinked guests use support for corrections. | Retry operations and remaining lifecycle/support details. |
| Registered customer | Google/Email OTP, verified account email, optional display name/WhatsApp and generated username. Purchaser, current owner and previous owner have separate rights. First guest claim establishes both purchaser and owner; later transfers change owner only. Paid grace retains passcode/code/transfer management while viewing is locked; content deletion ends passcode management, later transfers and normal renewal. | Account-change/recovery, trusted WhatsApp, identity linking and other support procedures. |
| Gift recipient | Opens shared URL/QR without an account; supplies the buyer's optional passcode when set; gains no buyer order-management access. | Remaining recipient journey and viewing behaviour around expiry or transfers. |
| Creator/developer programme applicant | Can express interest in a launch waitlist. | Account requirements, collected fields/required status and submission confirmation/acknowledgement are owner-deferred for later. Other follow-up experience remains undefined. |
| Owner/admin | Uses the owner-only seven-section V1 workspace through existing sign-in and server authorization by immutable Auth ID. Manages catalogue, order/customer context, custom terms/payments/progress/approval/release, support corrections and manual refunds. Pre-design cancellation blocks Design Started; sensitive changes have minimal activity records. | Remaining safeguards/fields, bootstrap/recovery, transitions/layouts and retention; deferred policies remain unresolved. |
| Designer | The same owner discusses designs/revisions on WhatsApp, starts after verified payment/explicit Design Started, records final WhatsApp approval and releases only after validated payment/approval/artefact. Paid extras precede extra work; Forever Link errors are corrected free. | Exact approval-evidence method is deferred. Post-release update approval/access/hosting effects remain owner-deferred. |

This table identifies functions and people. The owner-only admin workspace in section 17 is confirmed; no separate designer/staff accounts or granular staff permission hierarchy are introduced.

### Discovery method

- Preserve settled decisions and use focused question rounds to resolve open areas. The owner requires at least three related questions or question groups per round, grouped by the same domain; avoid one-question-at-a-time discovery.
- Record the owner's answers in this document, including any explicit changes to earlier decisions.
- Keep suggestions separate from confirmed rules. Do not fill missing requirements by assumption.
- Check answers against the existing journeys and rules; ask about conflicts before treating them as resolved.
- Use the confirmed model to develop the page map, journeys, business logic and conceptual information model. Leave unresolved details marked open.
- Respect explicit deferrals to later development phases. Retry policy details are currently deferred to backend/database development; no automatic/manual retry mechanism or schedule is selected.
- Hosting-reminder timing is also explicitly deferred for later. Do not silently turn the suggested reminder dates into a confirmed schedule.

Current progress: admin conceptual V1 is explicitly confirmed on 25 October 2026 and integrated in section 17, including seven-section navigation, owner authorization, catalogue/operational controls, shared search, recorded custom approval/release validation and minimal activity history. Custom workflow/refunds, hosting and standard-store release distinctions stay settled. Optional/export and illustrative metrics remain labelled. Existing three post-release update deferrals, reminder timing and backend/database retry deferral remain; adopted V1 also leaves named incomplete policies/evidence/prices/support procedures for later. Other open decisions are in section 10. No implementation has started.

## 12. Owner-supplied technical selections

These are explicit owner selections from the 24 October answers and the admin V1 adopted on 25 October, not claims of current integration feasibility. No project has been configured or tested as part of this paper work.

| Area | Owner's selected approach | Intended responsibility |
| --- | --- | --- |
| Primary database | Supabase PostgreSQL | Durable users, orders, gifts and ownership records. |
| Authentication | Supabase Auth | Identity and account sessions; registered permissions use the stable Auth ID. |
| Primary/secondary sign-in | Google / Email OTP | Passwordless customer account access. |
| Media/files | Supabase Storage | Gift assets and uploads as applicable. |
| Authorization | Supabase Row Level Security (RLS) | Enforce access to signed-in users' records. Exact policies depend on the final permissions model. |
| Admin V1 access | Existing authentication plus server-controlled authorization of one immutable Supabase Auth user ID. | Owner-only private admin workspace on the same backend; no client/profile-field or URL-based privilege decision. Exact authorization storage/bootstrap is not selected. |
| Trusted backend logic | Server-side functions/services | Payment verification, TransferCode redemption and timed fulfilment. Specific hosting/runtime is not selected. |
| Payments | Razorpay integration planned | Paid checkout; final integration details remain pending. |

Current documentation, behaviour, integration constraints and costs must be checked when evaluating or implementing these selections. This document does not assert that Google/Email OTP identities link safely without configuration and verification.

## 13. Paid-order ownership, claims and transfers

### Owner-resolved lifecycle

The owner explicitly resolved the contradictory attachment in follow-up answers:

- Paid orders can transfer between registered accounts using fresh codes.
- Consumed links show a neutral inactive-link message; the owner returns through My Orders. They do not remain permanent order-specific entry points.
- Registered-order TransferCodes remain only in the current owner's dashboard, not routine gift-ready messages.
- After a successful claim/transfer, a fresh active code is generated only on the current owner's request, not automatically.
- If a guest claims before gift readiness, the gift-ready message omits the code and uses account-based management access. The consumed original link stays inactive.

These choices supersede the attachment's one-lifetime-code/no-later-transfer model, persistent consumed-link description and the earlier automatic-successor rule. At most one active code is permitted at a time, with multiple codes possible over the order's lifetime. After redemption there is no active code until the current owner requests a new one; account access remains available through My Orders.

On 25 October the owner also settled code lifetime, opening one's own active link and manual revocation. These decisions below replace the earlier open questions; they do not change purchaser attribution, paid hosting, gift-release gates or the existing privacy rules.

### Original purchaser and current owner

Preserve the original purchaser/payment record separately from the current account that can manage the paid order. Transferring ownership must not overwrite who paid. A guest paid order initially has no current registered owner; a signed-in paid order is associated with the purchasing user's Supabase Auth ID from the outset.

Actual payment/payer facts and original delivery records remain historical facts. The purchaser-account association determines authenticated purchaser-only access, while current ownership controls the gift/passcode/future transfers. For a guest order, the first successful code claimant becomes both purchaser-of-record and current owner. Later normal ownership transfers do not alter purchaser-of-record. A non-purchaser current owner does not inherit purchaser financial records or personal delivery contacts.

### Guest purchaser-of-record and exceptional support correction

1. On the first successful guest-order claim, associate both purchaser-of-record and current gift ownership with the authenticated redeemer. Keep the normal claim flow simple, with no separate purchaser verification step.
2. If someone else claimed the order, the actual buyer contacts Forever Link support to request purchaser rights.
3. Support checks the Razorpay payment reference or receipt together with the original checkout contact or other suitable evidence. Matching an email alone is insufficient.
4. After verifying the claim, support corrects the purchaser-account association to the actual buyer's account.
5. Current gift ownership remains unchanged. Purchaser correction is not an ownership transfer and does not itself consume, generate or revive a TransferCode. Any future ownership change follows the normal transfer rules.

Until a support correction, the first claimant has purchaser-of-record rights under the existing permissions model. After correction, those purchaser rights follow the corrected account; the former purchaser-account holder keeps only the gift-ownership/history rights they separately possess. No provisional account status or extra purchase-time verification gate is introduced.

Preserve original payment facts, checkout snapshots and ownership history when correcting the purchaser account. Do not fabricate an ownership event for a buyer who never held the gift. Exact support evidence criteria, decision records, notifications and display of that buyer's purchase record remain open.

### TransferCode contract

| Rule | Owner-confirmed behaviour |
| --- | --- |
| Scope | Every paid order has a TransferCode; free gifts do not require one. |
| Active count | At most one active code per paid order. |
| Usage | Single-use; a successful guest claim or transfer to a different current owner consumes the code. Opening the current owner's own active link does not. |
| Redeemer | Must be signed in through a Forever Link account. |
| Initial guest-code lifetime | No automatic expiry. Usable until successful claim or invalidation through an authorized support action, allowing later account association and access to paid-order history. |
| Ownership-transfer-code lifetime | Seven days after generation. A code past that deadline is expired and cannot provide guest preview or transfer ownership. |
| Guest tracking | Any currently active code provides the same limited read-only details without login, including later codes on already-owned orders. Reading does not consume it. |
| Effect | Claims an unowned guest order or transfers a currently owned paid order to the redeeming account. Later transfers remain available during paid hosting grace but are unavailable after unrenewed gift-content deletion. Initial guest claim/history association remains separately available. |
| Current owner opens own link | After validating the active code, open the authenticated owner's authorized order without consuming the code or changing ownership. |
| Rotation | No automatic successor after claim, transfer, expiry or revocation. The current owner requests Generate TransferCode when needed; generating a replacement revokes any previous active code. |
| Manual revocation | The authenticated current owner may select Revoke TransferCode to invalidate the active code immediately, without generating a replacement. |
| Initial guest visibility | Immediate confirmation contains the code-prefilled tracking link. An unclaimed guest's gift-ready message includes gift URL/QR, management link and separately visible initial code. If already claimed, omit the code and use account-based management access. |
| After redemption/expiry/revocation | No guest tracking, no further claim and no permanent order-specific return via the inactive code. Show a neutral inactive-link message directing the owner to account access/My Orders. |
| Registered-order visibility | Active code available only in the current owner's dashboard; not routine delivery messages. |
| Normal transfer approval | Possessing the valid code plus signing in is sufficient; no additional approval from the previous owner in the normal journey. |
| Notifications | Notify the previous owner on an actual ownership transfer through available registered contact channels: email, and WhatsApp where available and enabled. Opening one's own active link is not a transfer. Initial guest claims and previous-owner contact availability need detailed treatment. |
| Exceptional recovery | Direct support under “Recover My Order”, rather than a complex self-service ownership-dispute workflow. |

A TransferCode is a sensitive bearer credential: someone who obtains a valid code can claim/transfer the order while signed in. This is an explicitly accepted simplicity tradeoff in the owner's answer. The gift-viewing URL/QR never grants these ownership rights.

| Code state | Logged-out behaviour | Claim/transfer behaviour |
| --- | --- | --- |
| ACTIVE / unused | Defined limited read-only order preview. | Eligible guest claim/transfer consumes it once; the current owner opens their own order without consuming it. |
| CONSUMED | Neutral inactive-link message; no order preview. | Cannot associate or transfer again. Owner uses My Orders. |
| EXPIRED | Neutral inactive-link message; no order preview. | Cannot associate or transfer. Applies when an ownership-transfer code's seven-day deadline has passed. |
| REVOKED | Neutral inactive-link message; no order preview. | Cannot associate or transfer. |

### Code lifetime, owner link opening and revocation

- Initial guest codes have no automatic expiration, allowing later account creation and access to paid-order history without requiring support solely because time passed. The code remains usable until successful first claim or authorized support invalidation; gift-content expiry/deletion does not itself invalidate it. The first claim still associates purchaser-of-record and current ownership as already defined. It does not extend hosting, restore deleted content or enable passcode management, later ownership transfers or normal renewal after content deletion.
- An ownership-transfer code expires seven days after generation. The trusted backend checks its expiry timestamp when the link is opened or the code is redeemed, including after authentication. No dedicated scheduled expiration job is required. These are conceptual validation requirements, not a chosen implementation or physical status-storage model.
- A valid active link opened while logged out shows only the existing limited preview and continues through authentication. After validating the code, if the signed-in account is already the current owner, open its authorized order and leave the code active with its existing deadline. Otherwise perform the normal eligible guest claim or validated ownership transfer and consume the code. Opening one's own link creates no ownership change and does not bypass gift-release, hosting or role restrictions.
- Revoke TransferCode is an explicit current-owner dashboard action. Revocation takes effect immediately; it does not transfer ownership or generate a replacement. The owner may later request Generate TransferCode, subject to the established permissions. Generating a replacement still revokes any previous active code.

Confirmed conceptual lifecycle: Generate → Active → Consumed / Expired / Revoked. At most one code is active per order; no terminal outcome automatically creates a successor. Initial guest codes do not enter Expired merely with time. During paid grace, the current owner may generate/revoke codes and transfer ownership without renewing first; no code action or transfer unlocks the gift or changes hosting dates. Once unrenewed content is deleted after grace, later ownership transfers are unavailable even if a transfer code has time remaining. Support-invalidation procedures and exact post-deletion code controls/status treatment remain open; no automatic revocation is selected by the transfer ban.

### Guest purchase claim

1. The guest purchases the paid gift without registering.
2. Immediately after verified payment, the confirmation message contains a tracking link carrying the initial TransferCode. With that valid unconsumed code, the guest can read only the specified details; opening it does not consume it. The completed gift is not included yet.
3. The management link carries the prefilled code through Google/Email OTP sign-in. In this journey, sign-in through an eligible unused code automatically performs account association; there is no separate Claim Order button.
4. The trusted backend validates and consumes the code once and associates both purchaser-of-record and current ownership with the first redeemer's Supabase Auth ID. No successor is generated automatically; the current owner can request one for a later transfer.
5. The current owner can manage the order through the authenticated dashboard and return via My Orders without the consumed code. The old link shows a neutral inactive message; it supplies no preview, claim or permanent order-specific return route.

Registration alone and matching the purchase email do not import a guest order.

Claiming management ownership and gift-viewing availability are separate conditions. A successful claim does not make an unfinished gift ready or override its release gate. Standard store gift viewing begins only after the first provider-accepted gift-ready dispatch; custom access follows admin release after final approval (section 7). Hosting/passcode rules still apply.

### Account-to-account transfer

1. The current owner obtains the active code from the paid order in their dashboard and shares it privately with the intended new owner.
2. The intended new owner signs in and enters the code or opens a transfer link with it prefilled. Logged-out visitors receive only the established limited preview while the code remains active.
3. The trusted backend validates the code, including its seven-day deadline. If the authenticated account already owns the order, open its authorized order without consuming the code or changing ownership. Otherwise, check transfer eligibility: paid grace permits transfer without prior renewal; after unrenewed content deletion, later ownership transfers are unavailable even if the code has not expired. For an eligible different account, atomically consume the valid code and move current ownership to the redeemer's Auth ID. Do not automatically generate a successor; the new owner can request a fresh code later within the permitted gift lifecycle.
4. After an actual ownership transfer, notify the previous owner through available registered channels. Opening the current owner's own link does not trigger this transfer notification. The original purchase/payment history remains intact.

Notification does not add a second approval step. After transfer, previous accounts retain only the role-appropriate history in section 16 and lose dashboard gift access/management. The new owner can request a transfer code under the already-confirmed on-request rule; a successor is not generated automatically.

### Recovery and supplied protection requirements

Reports of compromised codes, unauthorized transfers, missing delivery or lost access go to Forever Link WhatsApp support through Recover My Order. The owner personally handles support at launch. Support assesses purchase evidence, account records and transfer history and decides whether to restore access or issue a replacement credential within the applicable rules. Exact WhatsApp destination, detailed evidence/decision procedure and any prefilled support text remain unspecified.

For the specific guest-purchaser mismatch above, the confirmed remedy changes only the purchaser-account association after evidence review. It does not move current gift ownership. Other compromise/ownership-dispute remedies are not further specified by that rule.

The owner supplied these backend requirements: unpredictable cryptographically generated codes; hash-only code storage; trusted-server redemption; atomic consumption and ownership change; rate limits for failed attempts; and no credential leakage to analytics or routine logs. Management/transfer links containing a code are also sensitive. How the current code will be displayed securely in the dashboard while meeting the hash-only storage requirement needs later technical resolution; no solution is assumed here.

## 14. Paid reveal, fulfilment and delivery

The first-provider-accepted gift-ready dispatch gate below applies to standard store gifts. Their Ready is internal preparation before release, while custom `READY` is admin release after final approval, starting access and six-month hosting together (sections 6–7). Custom access is independent of optional notification acceptance, reading or failure; selected release notices send automatically under section 7's confirmed channel/contact rules. Both use the same paid hosting/renewal/grace lifecycle; complete physical status mapping and remaining notification defaults/contents stay open.

### Confirmed customer behaviour

- After verified payment, immediately show payment confirmation, an order reference and reveal/delivery status.
- Show “Expected within 15 minutes” while waiting for a standard paid gift. Actual planned delivery remains randomly within 5-10 minutes; once delivery completes, immediately switch to “Your gift is ready” and provide the gift. Do not continue a fixed 15-minute lock after it is ready.
- Standard paid gift access is delayed; do not show the completed gift or a working View Your Gift action immediately after payment.
- Begin gift-ready message dispatch when the gift is Ready. On the first provider-accepted dispatch through a selected channel, mark Delivered and immediately unlock the gift URL, subject to existing hosting/passcode rules.
- Standard paid store orders have two messages: confirmation immediately after verified payment, then gift delivery when the purchased gift is ready. Contents depend on whether the order is unclaimed or already account-owned, as detailed below. The custom post-release notification is optional; the latest sequence does not change the prior payment-confirmation rule.
- Standard paid and free gifts use at least one selected delivery channel, email and/or WhatsApp. Deliver to both when both are selected. WhatsApp receives the same applicable contents as email. Free deliveries contain no management link/code. Custom final access is through the dashboard immediately on admin release; the designer conversation still requires WhatsApp.
- The dashboard and order-management link show the same underlying order information. Custom-order progress reflects actual fulfilment rather than an artificial standard-gift timer.
- If fulfilment is delayed or fails, show its true status and allow WhatsApp support/retry. The owner explicitly deferred retry mechanisms and policies to backend/database development.
- This is digital fulfilment. Do not represent the reveal as physical shipping, courier activity or dispatch.

### Two standard paid-order message moments

| Message | Trigger | Confirmed contents and remaining boundary |
| --- | --- | --- |
| Payment confirmed | Immediately after Forever Link verifies payment. | Payment confirmation, order ID, purchased product name, expected delivery time and Track Your Delivery link to the shared dashboard. Guest link carries the initial TransferCode; registered-order codes remain in the dashboard. No completed gift URL/QR yet. |
| Gift-ready delivery | Begin dispatch when the purchased gift is Ready, normally after the intended delay for standard store gifts. Mark Delivered only after a provider accepts this message through at least one selected channel. | Gift URL, QR code, Order Management link and order ID/reference. An unclaimed guest order also includes its separately visible initial code and code-bearing link. For a registered purchase or guest order already claimed before readiness, omit the code and use account-based management access. Active registered-order codes remain dashboard-only. |

“Track Your Delivery” and “Manage Your Order” are labels for the same dashboard journey, not separate systems or tracking credentials. A consumed guest code URL is inactive; ongoing authorized access is through My Orders. If a guest claims before the second message, that message uses account-based management access and omits the code. Exact authenticated URL routing is not finalized.

### Estimate and readiness

Fifteen minutes is the standard paid store's displayed expectation, not a fixed reveal duration. Its interface switches to “Your gift is ready” and releases the gift on the first provider-accepted gift-ready dispatch, including earlier completion in the planned 5-10-minute interval. Standard Ready is internal preparation before public release. No fixed 15-minute lock continues after successful delivery. Custom preparation reflects actual work without that artificial delay; custom `READY` itself is approved admin release with immediate access and hosting start.

### Standard store: Ready, Delivered and channel outcomes

- **Preparing:** the gift is being prepared; its URL is inaccessible. The standard paid-gift preparation/reveal estimate remains as already defined.
- **Ready:** the gift has been generated and exists internally, but its URL remains locked while dispatch is pending. Readiness alone does not count as delivery. Before any successful gift-ready dispatch, eligible authenticated original purchasers retain self-service contact correction.
- **Delivered:** the email or WhatsApp provider has accepted the gift-ready message for sending through at least one selected channel. The earlier payment-confirmation message does not trigger this state.
- Buyer opening an email, reading WhatsApp, viewing the gift or otherwise acknowledging receipt is not required. No recipient acknowledgement/delivery-verification system is added.
- If both channels are selected, one successful dispatch is sufficient. A failure or retry of the other channel never reverses the Delivered status.
- If all selected channels fail, the gift remains internally Ready with Delivery Failed outcome and its URL stays locked. Eligible signed-in purchasers may correct contacts, and dispatch can be retried or handled through support.
- At the first successful dispatch, immediately unlock the gift URL. Partial-channel success is sufficient; the failed channel can be retried independently.
- After Delivered, disable self-service contact corrections. Correction and redelivery requests go through WhatsApp support. A failed channel may still be retried without changing Delivered; the retry policy is explicitly deferred to backend/database development.
- For guest orders without a linked account, contact correction requires support even while Ready or Delivery Failed. Code-based guest tracking remains read-only.
- Hosting continues to start when the completed gift is Ready, independently of the dispatch outcome.
- For a free gift, the first Delivered event also consumes one daily allowance unit against its original India request date, even if delivery occurs on a later date (section 4). Partial-channel success counts once; pending/all-channel failure does not consume a unit, and later dispatches of the same gift do not consume another or change its allowance date. This does not move its Ready-based hosting start.

For standard store gifts, Delivered is the initial gift-release gate. Custom release is the separate admin action after final approval in section 7. Viewing in either case still requires satisfied passcode requirements when one is set and compliance with existing hosting/expiry rules. Neither release flow adds recipient login/acknowledgement or removes expiry/deletion behaviour.

These are conceptual readiness, dispatch outcomes and permission rules, not a selected database status layout. “Delivered (partial)” is still Delivered with a failed other channel; “Ready / Delivery Failed” retains gift readiness without a successful dispatch.

The owner deferred whether retries are automatic or support-initiated, their timing/attempt limits, and whether the same policy applies after partial success. Retrying is an allowed capability; no retry engine, schedule or initiation policy is approved here.

| Email | WhatsApp | Order status/outcome | Contact correction |
| --- | --- | --- | --- |
| Success | Not selected | Delivered. | Support only. |
| Not selected | Success | Delivered. | Support only. |
| Success | Success | Delivered. | Support only. |
| Success | Failed | Delivered (partial). | Support only. |
| Failed | Success | Delivered (partial). | Support only. |
| Failed | Failed | Ready / Delivery Failed. | Eligible authenticated original purchaser; otherwise support. |
| Pending | Pending | Ready. | Eligible authenticated original purchaser; otherwise support. |

## 15. Owner-supplied conceptual information model

This is a conceptual starting model supplied by the owner, not a final SQL schema or a complete database design. Field requirements, relationship cardinalities, free-versus-paid coverage and retention are open unless explicitly stated below.

| Entity | Supplied responsibility | Supplied relationship or constraint |
| --- | --- | --- |
| `auth.users` | Supabase-managed registered identities. | The unique Auth ID identifies a registered owner. |
| `profiles` | Optional display name/WhatsApp, WhatsApp-verification status and generated system username, as conceptually defined in section 3. | One-to-one with `auth.users`. Verified account email is required; its exact physical placement and any profile visibility are not specified. |
| `digital_artifacts` | Generated gift content, shareable URL/QR and media references. | Associated with gifts/orders as needed; exact cardinality is open. |
| `orders` | Reference, original buyer/payment facts, purchaser-account association, payment/reveal/delivery state and current owner. | Guest current ownership starts null. First guest claim associates purchaser-of-record and owner; later transfer changes only owner. Verified support correction changes purchaser account only, preserving original facts. |
| Payment transaction / receipt — conceptual | Original gift/custom creation payment, agreed custom extra payment or later hosting-extension payment, its paying account and receipt/invoice; associated refund outcomes where applicable. | Permanent payer-only financial access; gift transfers do not change it. Guest original-payment attribution follows first claim and verified support correction. No physical table/schema selected. |
| `order_transfer_codes` | Hashed code, conceptual active/consumed/expired/revoked state, issuance/redemption information, applicable expiry timestamp and order association. | At most one active code per paid order. Initial guest codes have no automatic expiry; ownership-transfer codes expire after seven days, checked on open/redemption without requiring an expiry job. Actual claims/transfers consume once; same-owner opening does not; explicit owner revocation needs no replacement. Physical state storage remains unselected. |
| `order_ownership_events` | Minimal immutable history of guest claims and account transfers. | Records the order, previous owner, new owner and event time. Retention policy is open. |
| `delivery_events` — possible storage structure | Email/WhatsApp attempts/outcomes and historical delivery information. | Delivery history must not be overwritten by corrections. Exact coverage, physical storage choice and retention are undecided. |
| `OrderDelivery` — conceptual snapshot | Original delivery email/WhatsApp and per-channel enabled flags where order delivery contacts are collected. | Original snapshot is unchanged by account edits or corrections. For standard store orders, eligible purchasers correct operational contacts until first accepted gift-ready dispatch; history is preserved. Custom release notices use saved-account or buyer-controlled ticket-specific contacts, with customer/admin correction before release and admin/support-only afterward (section 7). Exact storage remains open. |
| Custom order / ticket — conceptual | Identity/account/terms, scope/revision allowance, production/Design Started, recorded WhatsApp final approval and admin release/Ready, price/initial-extra payments, release-notification choice/contact references, cancellation/refund, final artefact and internal notes. Request information includes `cancellation_requested_at` and `status_at_request`; creation/completion times are also supplied. | Created before WhatsApp/payment after authenticated terms. Request-time state fixes entitlement; valid `PAID` cancellation blocks Design Started. Admin initiates refunds and release validates payment/artefact/recorded approval. Approved release begins access/standard paid hosting and automatically sends selected release notices; No Notification sends none. Preserve payment/request/refund history and retain the ticket on cancellation/refund. Exact approval evidence/physical structures remain deferred/unselected. |
| Catalogue — conceptual domain | Product presentation/pricing, paid/free type, supported template/input configuration, publication/archive status and ordering/featured placement. | Admin controls future catalogue availability; preserve completed artefacts, original paid prices and submitted content. No new rendering engine/form builder or physical table is selected. |
| Waitlists — conceptual domain | Received interest submissions, programme, submission date and associated contact information where collected. | No marketplace/onboarding/earnings workflow. Required fields/account requirements remain open; export is optional. |
| Admin activity — conceptual domain | Minimal history of sensitive actions: actor, time, affected record/change and a concise reason where appropriate. | Covers actions such as purchaser correction, price change, custom release and refund initiation. Confirmed conceptual responsibility, not a finalized table, logging service or retention policy. No raw credentials in activity/search/logging. |

Original purchaser/payment history and current management ownership are separate concepts. Google and Email OTP should resolve to one stable identity when appropriately verified/linked; this must be tested rather than inferred from matching email strings.

Account identity/contact, generated username and per-order delivery snapshot are distinct concepts. The username is not an authentication credential, and delivery destination values do not determine management ownership.

This starting model does not resolve free-claim abuse tracking, daily allowance retention after free-order deletion, detailed custom/general-order/payment/artefact relationships, product/personalization models or the other undecided information requirements. Custom ticket-to-account association and creation timing are now supplied in section 7. Do not invent remaining fields or tables before the relevant business rules are answered.

## 16. Paid-order permissions and historical visibility

This section describes customer purchaser/current-owner/previous-owner rights. The owner-only operational admin view in section 17 provides restricted support context without granting customers anyone else's financial or personal data. Administrative support access does not rewrite payer facts or gift ownership and does not expose passwords, authentication tokens or raw protected TransferCodes.

### Three separate relationships

- **Original purchaser:** remains associated with payment records and original delivery, even if gift ownership transfers.
- **Current owner:** controls the gift, its passcode and future ownership transfers. Financial/personal details of a different purchaser do not follow the gift.
- **Previous owner:** retains only role-appropriate historical information after transferring out.

One account may be both purchaser-of-record and current owner; both sets of rights then apply. This is the normal first-claim result for a guest order. Purchaser-only account rights follow the recorded association, unchanged by normal gift transfers but correctable by support after purchase-evidence verification. Actual payer/payment facts are not rewritten. Permanent access to each account's personally made payments and receipts is now explicitly confirmed. Retention of nonfinancial gift/order/contact/history data remains separate.

### Passcode control

- Only the authenticated current owner can add, change or remove the gift's passcode after the gift is ready.
- Changes take effect immediately, including for previously shared gift URLs, without changing the gift URL or QR code.
- No arbitrary time limit or change-count restriction is imposed while the gift remains within its active-hosting or private-grace lifecycle.
- On ownership transfer, the new owner gains this control and previous owners lose it.
- Standard gift messages, photos and music remain permanently locked.
- Initial optional passcode selection remains part of the gift flow. During the seven-day paid grace, the authenticated current owner may still add/change/remove it without renewing first. Viewing remains locked; the latest configuration applies when verified renewal restores the same URL/QR. After unrenewed gift content is deleted at the end of grace, passcode management is unavailable.

### Grace-period ownership and deletion cutoff

The authenticated current owner can generate/revoke TransferCodes, transfer ownership and renew during the seven-day paid grace without first restoring hosting. Transfer preserves the existing hosting/grace dates and the viewing lock; afterward only the new current owner may renew. Once unrenewed content is deleted after grace, ownership transfers and normal renewal are unavailable, alongside the passcode-management cutoff above. Initial guest claims for paid-order history remain distinct from later ownership transfers and do not restore deleted gift controls. Payment/receipt access stays with each payer. Section 6 contains the full grace-permission table; free gifts have no grace or these paid management rights.

### Delivery-contact correction

The dispatch-based cutoff below describes the established standard-store delivery model. Custom artefact access follows admin release, with automatic selected-channel notices or No Notification. For custom notification contacts, customer/admin correction is allowed before release and admin/support-only afterward; the cutoff is release even if notification dispatch has not succeeded (section 7). Purchaser/current-owner separation and the immutable-history rule remain confirmed.

- Before the first provider-accepted gift-ready dispatch, only the signed-in original purchaser can correct order delivery email/WhatsApp. This includes Ready and all-channel Delivery Failed states. The right follows the purchaser relationship, not current gift ownership.
- The first successful dispatch through any selected channel marks Delivered and closes self-service corrections. After that, correction and redelivery go through support. A failed other channel does not reopen corrections.
- Unlinked guest orders require support for contact correction, including before delivery; a read-only tracking code alone grants no correction permission.
- A transferee cannot change the original purchaser's delivery contacts. Transferring the gift does not transfer those contacts or purchaser-only permissions.
- Keep the original checkout snapshot and delivery history unchanged for audit purposes. The operational correction must not rewrite those historical records; exact storage is not selected.
- First guest claim establishes the purchaser-of-record account; verified support correction can change that association without changing gift ownership. Purchaser-only corrections follow that recorded association, subject to the dispatch cutoff in section 14.

### After an account transfers out

This table applies when the person is no longer the current owner. A current owner's active gift controls are described separately above.

| Information/action | Original purchaser after transfer | Other previous owner |
| --- | --- | --- |
| Purchase/payment summary | Yes. | No. |
| Receipt or invoice | Yes. | No. |
| Own hosting-extension payments/receipts | Permanently, for payments this account made. | Permanently, for payments this account made. |
| Transfer history | Own transfer only. | Own transfer only. |
| Order status | Paid, delivered, transferred. | Transferred out. |
| Gift-management link | No. | No. |
| TransferCode | No. | No. |
| Gift URL/QR in dashboard | No. | No. |
| Passcode management | No. | No. |
| Renew Hosting | No, unless they become current owner again. | No, unless they become current owner again. |

The original purchaser's purchase remains in My Orders under a Transferred section, preserving financial records and basic purchase information. Other previous owners retain a minimal gift transfer-out record/date and, separately, permanent access to any hosting-extension payments/receipts they personally made. They do not gain another account's financial history. Exact receipt/invoice content and any counterparty information in own-transfer entries remain open.

The current owner sees the active gift and its authorized management controls, can request Generate TransferCode or explicitly Revoke TransferCode without replacement, and is the only role permitted to renew paid hosting. Their own valid active code link opens the authorized order without consuming the code. They do not see another purchaser's payment records or personal delivery contacts. The first two financial rows above refer to the original gift purchase; own renewal-payment access is separately permanent for each payer, even after transfer. “Newly generated TransferCode” does not change the no-automatic-successor rule.

Previously shared gift URLs remain subject to the gift's viewing, passcode and hosting rules independently of dashboard ownership. Removing dashboard access does not by itself change or rotate that shareable URL/QR.

## 17. Confirmed admin dashboard architecture — conceptual V1

On 25 October 2026 the owner explicitly adopted the supplied Forever Link — Admin Dashboard Architecture (V1) as the confirmed conceptual admin model and requested updating this concept and the handoff. The content below retains its operational architecture; optional features/examples remain labelled. This adoption authorizes documentation, not implementing its suggested development sequence.

### Purpose, navigation and shared records

The admin dashboard is the owner-only operational control centre. Normal automated operations remain backend responsibilities; the dashboard provides supervision and policy-constrained manual intervention. It uses the same identities, catalogue, orders, gifts, payments and backend as the customer website, without another database or parallel order system.

| V1 section | Confirmed purpose/capabilities |
| --- | --- |
| Overview | Operational summary and attention items, with links to filtered order/ticket lists. |
| Gift Catalogue | Standard products, prices, supported personalization/template configuration, publication/archive and placement. |
| Store Orders | Paid/free order inspection, delivery troubleshooting, ownership/purchaser context and hosting/payment history. |
| Custom Orders | Agreement/price/extra payments, design/progress, recorded WhatsApp approval, artefact attachment/release and cancellation/refund handling. |
| Customers & Support | Shared cross-record search, customer context and restricted support actions. Support conversation remains on WhatsApp. |
| Waitlists | Received creator/developer interest submissions and associated information. |
| Settings | Limited free-allowance and hosting-extension price controls, plus read-only core hosting terms. |

These are seven navigation groups within one platform. Payments stay in related customer/order records; hosting stays in gift/order details. No standalone payment, analytics, designer, ticketing, shipping or inventory module is introduced. Precise screen layouts and visual styling remain open.

### Overview

The first admin screen shows operational conditions and items needing attention; selecting a metric/item opens its relevant filtered list. Illustrative examples include paid orders, revenue today, delivery failures, open custom tickets, failed gift-ready dispatches and pending cancellations/refunds. These examples are neither live metrics nor a finalized KPI list. Advanced forecasting, customer analytics and reporting engines are outside V1.

### Gift Catalogue

Confirmed controls are:

- Add a standard gift product; edit its name, description, price, thumbnail and preview.
- Set paid/free product type.
- Configure supported existing personalization inputs, such as messages/photos/music, and associate an existing supported gift template.
- Publish/unpublish to control customer selection; archive retired products while preserving purchase history.
- Control catalogue ordering or featured placement.

Catalogue configuration affects future orders. It must not overwrite completed artefacts, original prices paid or previously submitted customization. This is product management, not an editor for customers' purchased gifts. The editor uses inputs/templates actually supported by the store. New interactive gift renderers may still need future code development; no rendering-engine editor or universal form builder is approved. Exact product fields, limits and treatment of already-started unpaid checkouts remain open where not previously defined.

### Store Orders

The order view brings together product/reference/date, trusted payment state, gift preparation, delivery outcome, original purchaser versus current owner, hosting state and related histories. Related context includes payment references, original and current operational delivery contacts, dispatch attempts, ownership events and extension payments. The supplied detail layout is illustrative, not a final status schema.

Confirmed support capabilities include inspecting verified payment/generation/delivery history; correcting operational delivery contacts without overwriting original snapshots/history; investigating failures; evidence-based purchaser-account correction; and inspecting hosting/renewal records and related customer/gift information.

Operational restrictions remain mandatory:

- No manual Mark Paid override: success follows trusted Razorpay verification.
- No manual Mark Delivered bypass: a standard gift initially unlocks only after a selected gift-ready provider accepts a dispatch.
- Purchaser-account correction preserves actual payment/checkout facts and current gift ownership.
- Standard messages/photos/music stay locked after checkout; admin V1 is not a general content-edit route.
- Free gifts have no TransferCode, paid hosting extension or purchase financial transaction. Existing free expiry/deletion and allowance rules stay intact.

A generated standard gift whose selected dispatches all fail shows Ready / Delivery Failed / Gift Locked, not Delivered. Failed delivery is visible in V1. A retry/redelivery control is implemented only after its deferred initiation/timing/limits are specified; this confirms the eventual capability without selecting the retry machinery or doing implementation now. Standard-store refund controls await their deferred policy.

### Custom Orders

Use a searchable ticket list and detail view with customer identity, WhatsApp discussion link, terms acceptance, recorded scope/revision allowance, negotiated price, initial/extra payments, progress, recorded final approval, final artefact and private internal notes.

Admin can record the agreement, set the dashboard payment amount, add separately agreed extra payments, explicitly start Design Started (`IN_PROGRESS`) after verified full payment, update meaningful progress, record that WhatsApp final approval occurred, attach the artefact, release it, record cancellation receipt/historical state, initiate entitled/discretionary refunds within the established policy, and add notes. Agreement, design and final approval remain on WhatsApp; the admin records their relevant outcomes on the ticket.

Release validates the relevant verified payment, an existing final artefact and recorded customer approval. It marks custom `READY`, enables access immediately and starts six-month hosting together. Selected Email/WhatsApp/Both release notices send automatically; No Notification sends none, with no separate Send button. No artificial 15-minute wait or accepted notification is required. Customer/admin notification-contact correction is allowed before release; afterward it is admin/support-only. Exact approval evidence/capture method is left for later; confirmation of the required fact does not create a customer approval portal.

All existing custom cancellation/refund rules remain enforced: a valid request received while `PAID` preserves 100% entitlement and blocks Design Started; delayed review cannot change it. System determines entitlement while admin initiates money movement. Refund submission is pending until verified provider confirmation. V1 does not change later case-by-case remedies, free correction of Forever Link mistakes, inability-to-provide refunds, ticket retention or the three deferred post-release update questions.

### Customers & Support

Shared search can locate records using ticket number, order reference, username, account email and relevant payment/delivery references. Follow account/order relationships rather than duplicating whole customer profiles into tickets.

A customer view provides stable Auth ID/username, verified email, optional WhatsApp, account creation date, standard purchases, custom tickets, currently owned gifts, ownership history, payment context and support notes/actions. It is an admin support view; ordinary customer permissions remain as defined in section 16.

Correct Purchaser Association is a restricted support action: review original payment/contact evidence, associate the verified actual buyer's account as purchaser-of-record, and preserve original payment facts/current owner. No automatic ownership transfer or customer identity-dispute portal is added. Support conversation remains on WhatsApp. Admin views/search/logging must not expose passwords, authentication tokens or raw protected TransferCodes; code status/history is distinct from secret-code disclosure. Existing current-owner code rights in the customer dashboard remain separate.

### Waitlists and Settings

Waitlists displays received submissions, associated contact information where collected, programme type and submission date. Export is explicitly optional. No creator/developer onboarding, earnings, commissions, APIs, payouts or scoring system is approved. Customer account requirements, submission fields/required status and confirmation/acknowledgement channels are explicitly owner-deferred for later (section 8).

Settings supports free-gift allowance controls, including temporary busy-period reductions, and price entry for the established +6/+12-month hosting extensions. Confirmed normal guest/registered limits are 1/3 and busy-period limits are 1/2 total, with accepted requests protected from later reductions (section 4). Busy-period activation/deactivation details remain open. Core six-month paid hosting, seven-day grace and 24-hour free expiry are read-only terms. The backend continues to enforce ordinary business rules; no unrestricted toggle system, billing engine or configurable workflow builder is selected. Final extension prices remain unselected. References in the supplied draft to other provisional price notes do not approve/import any amount or currency.

### Owner access and backend responsibilities

V1 uses a private `/admin` workspace and the existing authentication system. One admin identity is explicitly authorized by its immutable Supabase Auth user ID, with authorization stored/enforced server-side. A browser flag, editable profile field or knowledge of the admin URL does not grant access. This records the conceptual route/access choice, not a deployed route or selected bootstrap/storage implementation.

Customer data keeps its established RLS/access protections. Privileged purchaser corrections, custom releases, refunds and similar actions use trusted backend permission checks and record outcomes. Privileged Supabase secrets stay server-only. No specific server runtime, exact RLS policy, physical authorization table or provider API implementation is chosen here.

| Responsibility | Confirmed system/function |
| --- | --- |
| Payment verification and refund confirmation | Trusted backend with verified Razorpay results. |
| Standard generation and selected-channel release | Automated backend fulfilment plus message-provider acceptance for initial release. |
| TransferCode redemption and normal ownership transfer | Customer-authorized action enforced by the trusted backend. |
| Hosting expiry/deletion/renewal lifecycle | Backend applying the shared paid/free rules. |
| Catalogue edits, custom agreement/price/design-start | Admin actions constrained by business rules. |
| Custom release | Admin action with backend validation of payment, artefact and recorded approval. |
| Support purchaser/contact corrections | Restricted admin actions preserving original facts/history. |
| Refund submission | Admin initiation through Razorpay; pending until verified confirmation. |

Admin powers must not arbitrarily rewrite payments, delivered standard content, permanent financial history or gift ownership. Hosting does not reset merely because ownership changes; financial history remains attributed to its payer.

### Information domains and minimal activity history

Reuse the catalogue, accounts, store orders, gifts, delivery, ownership, custom tickets, financial and waitlist domains. Standard and custom orders may share payment/artefact information without sharing fulfilment workflows; exact cardinalities/table choices stay open.

Admin Activity is now a confirmed conceptual need: for sensitive changes such as purchaser correction, catalogue price change, custom release and refund initiation, preserve who acted, when, the affected record/change and a concise reason where appropriate. This is minimal operational history, not a full audit-analysis application or finalized table. Exact coverage/storage/retention remains open, with no credential leakage in logs.

### Optional items, exclusions, deferrals and future sequence

Waitlist export remains optional; Overview metric examples/layout are illustrative. The admin-approval recording fact is confirmed, while its exact evidence method is left for later. By adopting V1, the owner also leaves standard-store refund rules, final hosting-extension prices and certain account-recovery/support procedures for later definition; their controls must await the relevant decisions. These deferrals do not choose a policy or reopen known rules. Preserve earlier explicit deferrals: delivery retry policy to backend/database development, hosting-reminder timing for later, and the three post-release custom update questions for now.

Outside V1: multi-admin teams, staff invitations, separate designer accounts, granular staff permissions, advanced analytics, bulk marketing, coupon engines, universal builders, integrated chat, complex support ticketing, active marketplaces/payout systems and unrestricted state/history overrides.

The supplied future implementation order remains a recommendation: (1) admin authentication/navigation/shared search; (2) catalogue and store-order inspection; (3) custom-order controls; (4) authorized customer-support actions; (5) Overview, Waitlists and minimal Settings. It is not a newly authorized task list, implementation start, executable schema or release plan. Budget/provider feasibility and technical acceptance still require later evaluation within an explicitly authorized phase.

## Review boundary

The current scope includes the complete paper architecture, conceptual business logic and information relationships, together with technical selections and requirements explicitly supplied by the owner. Earlier deleted technical designs and research are not reinstated as approved decisions. Newly supplied selections are recorded without claiming implementation or feasibility validation. Executable database schemas, application code, live configuration, publication and deployment remain outside this documentation work.
