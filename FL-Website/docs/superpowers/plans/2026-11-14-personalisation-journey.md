# Production personalisation journey

Port the existing approved playground experience into the website: Personalisation → Delivery → Payment/Confirm gift → Success. Keep its visual design, motion, template fields, editable summaries and save/resume behavior. Prices, artwork, hosting and channel availability come from the live catalog.

The user confirmed that paid gifts support guests while free gifts retain account verification for allowance enforcement. Use the current React Router/Supabase/Razorpay stack. Preserve existing account order management and payment verification. Production publication is part of the requested outcome, after validation.

1. Port the existing form, delivery and review presentation into scoped production components. Remove sample products, simulated outcomes, review controls and sample receipt behavior.
2. Add a route reached from product personalisation actions. Save unsubmitted words and media privately in this browser using IndexedDB; exclude PINs. At confirmation, create/reuse the order, upload private media, save and lock content, then call the existing authoritative payment/free fulfillment pipeline. Provide reload recovery and explicit storage/network errors.
3. Extend backend authorization for paid guest capabilities scoped to one order: draft, personalization, private uploads, locked checkout, status, delivery, gift access and authenticated account attachment. Keep registered free allowance checks and provider signature/capture verification. Do not create payment or message side effects during public validation.
4. Show real preparation/delivery status, paid receipt data, private guest management access and optional account linking after success. Do not claim payment, release or delivery before the server confirms it.
5. Verify focused frontend journeys at desktop/mobile, guest authorization/claim/payment tests and isolated database rollback checks; run typechecks and production build. Inspect the final diff/package before publishing; distinguish publication from a real purchase or message test.

Review focus: reload during failed/pending payment; cross-order guest access; free-account eligibility; concurrent/double confirmation; uploaded-media ownership; local save failure; revoked guest access after linking; scoped CSS and reduced motion.
