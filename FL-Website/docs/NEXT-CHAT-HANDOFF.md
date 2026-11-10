# Forever Link — current handoff

Updated 10 November 2026. This records verified work from this chat; it is not a new live audit.

## Current direction and immediate next step

Workspaces:

- Working directory and Git repository root: `/home/Carbon/Local_E/Codex/Company-FL`
- Website/backend: `/home/Carbon/Local_E/Codex/Company-FL/FL-Website`
- Artifacts: `/home/Carbon/Local_E/Codex/Company-FL/Digital-Artifacts`

Use these workspaces, not the older FL-redesigning checkout. Read the user AGENTS instructions and `/home/Carbon/.codex/SUBCONSCIOUS.md` once at chat start. Keep work proportional and preserve unrelated WIP.

The user confirmed **their actual personalized Hold preview worked**. They then superseded the separate-test-project proposal: implement all four other products in the real codebase/backend/database, followed by Razorpay checkout. They explicitly chose **Razorpay Test Mode initially**, using the existing Supabase project. No separate Supabase project was created. They separately and explicitly approved publishing and activating the four new artifact adapters; that is complete.

**Next:** finish genuine interrupted-checkout/status-recovery and failed/dismissed-attempt acceptance, then develop the post-payment tracking, fulfillment and delivery journey. The user privately saved the Razorpay test settings, reported automatic capture/webhook setup complete, and confirmed test payment works. The hosted catalogue reports Test Mode enabled; a read-only database check found one captured test payment, three accepted signed webhook events and zero test orders with real release/hosting entitlements. The connected Razorpay plugin remains read-only. Do not ask for secrets in chat or put them in browser variables. Setup instructions remain in `docs/RAZORPAY-CHECKOUT.md` and `supabase/.env.example`.

The main website UI is updated locally and its build is checked, but **it has not been published**. Local preview was restarted and confirmed HTTP 200 at `http://localhost:5174/`; check the running server before relying on it. Product and checkout source is included in this Git checkpoint. A commit or push does not publish the website.

## Live versus local

| Component | Verified state |
| --- | --- |
| Supabase | Existing project `wbmymigalgpaictdhxhq`; four new additive migrations applied below |
| Edge API | `foreverlink-api` ACTIVE version **7**, gateway JWT check remains off; handler does account/provider/capability authentication |
| Hold artifact | Existing deployment retained; template 2 remains active |
| Other four artifacts | Published to their existing Pages projects/custom domains; template 2 active in the registry |
| Main website | Updated locally; frontend/backend typechecks and build pass; **not published** |
| Razorpay integration | Private Test Mode settings saved by the user; hosted API reports `payments_enabled:true` and `payments_mode:test`; live keys remain refused |
| Gateway acceptance | One genuine captured test payment and three signed webhook events recorded; user confirms payment works; genuine interrupted/failed/dismissed recovery checks remain pending |
| Notifications | Real email/WhatsApp configuration and dispatch acceptance remain pending |
| Live charges, renewals, custom payments/refunds | Remain unavailable |

Do not confuse published reusable artifact shells with a completed paid purchase, dispatch or delivery.

## Applied migrations and deployment identity

Local filenames match hosted migration history:

- `20261110064912_product_gifts.sql`
- `20261110070204_razorpay_test_pipeline.sql`
- `20261110070901_payment_attempt_reconciliation.sql`
- `20261110071019_activate_product_templates.sql`

Earlier migrations through Hold activation remain applied; do not replay them. New CLI-created local files were renamed to match the actual versions returned by hosted migration history.

API version 7 bundle digest: `f8b39d2393b5c481357b64a0c55a09aefd46f0dd1a836ef7d88f5b664d3aae4e`.

Cloudflare account: `072363d08bf8bc710b9d5f2379073f33`. Existing project names and production branch `main` were preserved:

| Product / project | Production deployment | Custom origin |
| --- | --- | --- |
| `promises-i-made` | `07e5aba6-abe5-4a9f-b7cf-0ef167999c19` | `https://promises-i-made.foreverlink.online` |
| `warm-of-kiss` | `e0532ae5-65ce-477f-8480-4f205afa4ded` | `https://warm-of-kiss.foreverlink.online` |
| `melody-secret` | `35727f09-0714-4822-bf6e-129f5dc0ee0c` | `https://melody-secret.foreverlink.online` |
| `valentine-edition` | `1cacbf73-d64a-497e-aee8-9e4c96415e85` | `https://valentine-edition.foreverlink.online` |

Each registry base URL is its origin plus `/v2/`. Release identities and safe publication evidence are in `docs/PRODUCT-RELEASES-20261110.json`. All **118** public root/v2 manifest paths matched their checked bytes on the custom domains; six security headers matched. `_headers` was supplied as a special deployment form part. Scoped upload tokens were deleted after use. The empty `fl-hold-me-close` project remains unused.

Checked deploy folders, manifests and deterministic ZIPs are under `../Digital-Artifacts/releases/KEY-v2-20261110`. The generic packager is `scripts/package-product-artifact.mjs`; Hold's existing packager was retained. Promises uses `styles.css`; Warm includes local `gsap.min.js`. Never include secrets, customer content or raw gift capabilities in public bundles or handoff documents.

## Product personalization contracts

All new drafts use version-2 schemas and their snapshotted template version. Existing schema-1 orders retain their legacy editor/content; there is no silent conversion.

- **Hold:** unchanged names, letter, optional finale, exactly three ordered photos and optional one music upload.
- **Promises:** recipient, five separate promise texts and exactly five ordered photos.
- **Warm:** exactly five ordered photos; native copy/music remain fixed template content.
- **Melody:** recipient, confession/message, optional Instagram username and up to two ordered music files. Default template tracks remain available when no custom track is selected.
- **Valentine:** both names, letter, five ordered photos, three valid calendar dates (`first_meeting`, `first_date`, `proposal_date`), promise, bucket-list text and optional finale. PIN verification is server-side, never a browser password comparison.

Forms support supported media slots, replacement/reordering/removal and unused private-upload deletion. The database rejects selected-file deletion, foreign/unready/wrong-type/duplicate media, unsupported fields, missing final fields and invalid dates. Frozen preparation preserves ordered UUID/media manifests, with safe per-template recipient projections and asynchronous startup. Text is rendered as text. Adapters preserve native scenes and clear on expiry/revocation.

`gifts.prepare`, `gifts.preview`, `gifts.link`, recipient open/session/media and the existing token/PIN/epoch/hosting boundaries now support all five version-2 templates. The user has positively confirmed Hold only; real personalized acceptance of the other four remains to be done by the user. Public deployment byte checks and live invalid-link checks do not prove positive personalized rendering.

## Razorpay behavior and remaining configuration

The active plan is `docs/superpowers/plans/2026-11-10-all-products-and-razorpay.md`. The separate-environment design is marked superseded.

- Initial signed-in standard INR purchases only. Server owns amount, purchaser, delivery/locked-content eligibility and provider binding. Free products never open payment checkout.
- Authenticated actions: `payments.begin {order_id}`, `payments.status {order_id}`, `payments.verify {order_id,razorpay_order_id,razorpay_payment_id,razorpay_signature}`. Private RPC: `public.fl_payment(text,uuid,jsonb)`; browser execute denied.
- Test config requires all of `FL_PAYMENTS_ENABLED=true`, `RAZORPAY_MODE=test`, `RAZORPAY_KEY_ID` (`rzp_test_…`), matching private key secret, `RAZORPAY_WEBHOOK_SECRET`, and `RAZORPAY_ACCOUNT_ID` (`acc_…`). Live mode/keys are refused. Legacy flags alone cannot activate collection.
- Webhook URL: `https://wbmymigalgpaictdhxhq.supabase.co/functions/v1/foreverlink-api/webhooks/razorpay`. Register in Razorpay Test Mode for authorized/captured/failed and order.paid events, with a separate webhook secret and automatic capture.
- `orders.payment_mode` defaults live for historical/unattempted drafts; first test begin explicitly marks an eligible order test. Existing live/key/account-bound payments cannot be switched. Test orders cannot later become live orders silently.
- Test captures are recorded in their test ledger but **do not** set real order paid/release/ready/delivery/expiry timestamps, queue payment notifications, start hosting, qualify real reviews or permit real release. DB constraints and worker/release guards enforce this.
- Durable provider setup claim serializes concurrent begins. Ambiguous creation timeout becomes `unknown` and requires provider-order reconciliation; do not blindly create another order. The stable provider receipt is `fl_<payment UUID>`.
- Callback signature verification uses the persisted provider order plus a provider API fetch. Raw-body webhook HMAC and signed merchant identity are verified before mutation. Captured state cannot regress. Pending authorization tracks its attempt; an unrelated late failure cannot demote it. Authoritative status polls can repair aggregate state even when their normalized facts were observed before; duplicate webhook/verify events remain idempotent and event identity conflicts are rejected, including insert races.
- The same review/payment component appears after locking and in My Account, with test labeling, safe refresh/retry and captured receipt restoration. Native personalization dialog yields immediately before external provider checkout and restores after completion/dismissal/error only if still intentionally active. A real DOM sibling-overlay regression caught this, unlike the initial immediate-callback fixture.

Before private setup, the hosted API correctly returned `payments_enabled:false` and 503 `PAYMENTS_UNAVAILABLE`. After setup it reports `payments_enabled:true` and `payments_mode:test`. A read-only database check confirmed one test payment record in captured state and three accepted signed test webhook events. Zero test orders have real paid/ready/release/delivery/expiry timestamps. No real charge, gift release, notification send or hosting start is claimed; genuine interrupted-checkout and failed/dismissed recovery are not yet independently verified.

## Verification

Final verified results, each within the affected scope:

- 62 API/backend tests pass (including product projection and Razorpay boundaries).
- 7 deterministic packaging tests pass.
- 40 desktop/mobile product/Hold form/access cases pass.
- 44 artifact desktop/mobile fixture checks pass; affected expiry/layout cases were rerun only after relevant fixes.
- Final combined checkout/Hold run: **52/52 desktop/mobile** cases, including body-level provider overlay, dismissal/error, reload/status recovery, live-mode denial and free-product exclusion.
- Frontend/backend typechecks and production build pass. Existing React Router future-flag warnings remain.
- Hosted product and payment rollback suites pass against the final schema. The fixture explicitly keeps existing published code identities intact and toggles visibility only inside rollback. **Zero synthetic fixture users remain.**
- Live catalogue has five version-2 products; all five origins pass CORS with invalid tokens denied 404. Eight actual desktop/mobile browser checks of the four new published invalid-link screens show no page errors or overflow. No private customer content/capabilities were read for these checks.
- Health advisories clear. Existing extension-in-public and leaked-password-protection warnings remain; private service-only tables intentionally have deny-all RLS/no browser policies. No unrelated overhaul was undertaken.

One automatic review initially misidentified a rollback probe as missing its transaction boundary. The file boundary was checked and the same test safely rerun with explicit `BEGIN`/`ROLLBACK`; no issue remains blocked. Do not infer authorization from that rejection or replay unbounded fixtures.

## Worktree and scope caution

The user removed the previous website Git initialization and requested a fresh repository for the entire `/home/Carbon/Local_E/Codex/Company-FL` working directory. The new repository uses `main` and the sole remote `git@github.com:Carbon-690/Company-FL.git`. Both `FL-Website/` and `Digital-Artifacts/`, including the current documentation organization and artifact release snapshots, are tracked together. Private environment files, dependencies, build output and local tool state are ignored by the root `.gitignore`.

The earlier `feat/foreverlink-backend` checkpoint was pushed to `Carbon-690/FL-frontend` as `59ff7274e439b85d15301fe43205814a0c4b45e1`; that is historical context, not the new repository's remote or history. Do not push this repository to the old destination. Repository setup does not publish the main website or activate real charges.

Useful current files: `PersonalizationEditor.tsx`, `app/lib/personalization.ts`, `OrderCheckout.tsx`, `GiftPersonalizer.tsx`, `AccountOrders.tsx`, `app/lib/payments.client.ts`, backend `gifts.ts`/`payments.ts`/`handler.ts`/`validation.ts`, the new migrations/tests and `docs/RAZORPAY-CHECKOUT.md`. `/tmp` evidence is disposable; publication evidence needed to resume is also saved in the docs JSON.
