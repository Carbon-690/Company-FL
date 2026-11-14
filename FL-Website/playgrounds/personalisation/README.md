# Forever Link personalisation playground

A local, interactive prototype of the approved Personalisation → Delivery → Payment → Success journey. Free gifts use **Confirm gift**. This is an independent copy for review; the live website and Digital Artifacts repositories remain untouched.

Open **http://127.0.0.1:4317/** while the local server is running.

## Review it

- Start with the filled Hold Me Close sample and follow the three checkpoints without an account.
- The journey now includes short step entrances, responsive press/focus feedback, animated delivery selections, photo updates, save checks, native accordion/dialog reveals, processing feedback and a brief success flourish. Motion follows your device’s reduced-motion preference; it adds no waits to navigation or checkout.
- The selected product’s artwork, name and illustrative price (or Free) remain visible. On mobile, the summary sits above the form. There is no expandable content preview.
- Edit template-aware fields, replace/reorder local photos and select a local song. Files never leave the browser.
- **Add delivery address** accepts the buyer’s own email, WhatsApp number or both, with validation. This is digital delivery, not postal shipping or direct recipient dispatch.
- Pay or confirm a free gift once the required details are complete. No final-review checkbox is required; personalisation becomes final when placing the sample order.
- The sample checkout offers success, failed and pending outcomes. Checking a pending payment resolves it successfully; failed payments can be retried.
- **Review controls** in the top strip switch five templates, paid/free orders, filled/blank drafts and preparation/readiness/sent states. These controls stay outside the customer journey; changing template or order type starts a fresh sample.
- Optional login after completion previews an account; it does not authenticate or create one.
- **Save & exit** opens the local draft landing screen. Refresh keeps the draft on this browser/device. The optional PIN clears on refresh; local music must be chosen again for playback.

## Run again

From this folder:

```sh
npm run dev
```

The `node_modules` symlink reuses the website’s installed dependencies as read-only. Vite uses its native config loader and this copy’s `.vite-cache` directory. Product artwork is copied into `public/assets/store`; there are no production image or price API calls. In another location, replace the dependency symlink with a separate installation if needed.

```sh
npm run build
npm run preview
```

Build runs TypeScript checking and generates a static `dist` site. Preview uses the same port as development, so stop the dev server first. Hash routes support refresh without an application-server rewrite.

## Scope

All prices, orders, receipts, payments, tracking, account claims, delivery states and sample photographs are illustrative. There are no Supabase, Razorpay, email or WhatsApp integrations. Content Security Policy blocks external service connections. Browser-local storage is a review convenience, not the proposed production guest-session security model.

Paid guest tracking and account linking illustrate the existing TransferCode concept without issuing or redeeming credentials. Free completion creates no paid order-management link or TransferCode. This playground does not render the completed gift’s animations.

## Files for refinement

- `src/App.tsx`: journey, navigation, simulation and completion screens.
- `src/PersonalisationStep.tsx`: template-aware fields and local media selection.
- `src/JourneySteps.tsx`: delivery, payment summaries and sample receipt.
- `src/ProductSummary.tsx` and CSS: selected product artwork, name and price.
- `src/MemoryImage.tsx`: sample/local images used by photo controls.
- `src/ReviewTools.tsx`: reviewer-only controls.
- `src/samples.ts`: illustrative prices, fictional content and validation.
- `src/styles.css`: shared styling and responsive layout.
- `src/motion.css`: event-driven microinteractions and reduced-motion support.
- `docs/design.md`: current scope and design decisions.

Typography and product covers are copied from existing public website assets. Fictional sample memories were generated with Image Gen; no user photographs were used as sample content. `docs/concept.png` records the initial concept and predates these targeted refinements.

## Receipt design reference

`docs/receipt-minimal-concept.png` is the selected minimal purchase-receipt concept. It contains illustrative sample data. Receipt implementation is deferred; the existing sample-receipt behaviour is unchanged.

## Repository copy

This folder preserves the standalone playground in the Company-FL repository. Run its commands from this folder; it is separate from the website build. For local development with the website dependencies already installed, create the ignored dependency link with `ln -s ../../node_modules node_modules`. Alternatively, install the standalone dependencies here.
