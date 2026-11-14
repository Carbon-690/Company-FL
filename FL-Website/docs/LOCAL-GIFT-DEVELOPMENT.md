# Local gift preparation and delivery

This runs the existing website, database lifecycle, worker and reusable gift templates locally. It is a separate Supabase project named `foreverlink-gifts-local`; no hosted project is linked, migrated or deployed.

## Start and stop

Requirements: Node 22.18+ with native TypeScript support, npm, Docker, and OpenSSL. The repository pins Supabase CLI 2.121.0. Initial startup downloads its service images plus Caddy 2.10.2.

```sh
npm install
npm run gifts:local
```

Keep that terminal running. Repeating the command reports the existing session without replacing its process record.

| Surface | Address |
| --- | --- |
| Website | http://127.0.0.1:5175 |
| Gift workbench / local API | http://127.0.0.1:55400 |
| Mailpit inbox | http://127.0.0.1:55324 |
| Recipient templates | https://localhost/templates/PRODUCT-KEY/v2/ |

Gift URLs retain the registered template path and exact `#gift=` token. Caddy binds HTTPS localhost on port 443 using a generated development certificate. Accept that certificate once in your development browser; never share these localhost links as externally reachable gifts. Port 443 must be free. Certificate, credentials, outbox and process records are private ignored files in `local-gifts/.runtime/`.

Stop the app/worker with Ctrl+C. Stop its containers as well with:

```sh
npm run gifts:local:down
```

Database volumes, private uploads, Mailpit messages, stable Vault tokens and outbox evidence survive restart. The runner stops only its own named containers and validated process IDs. It leaves the ordinary website configuration and other Docker containers alone. `npm run dev` retains its existing environment; the local runner passes its own local browser settings to the separate preview process.

## Make and deliver a gift

1. On the local website, sign in with `local.buyer@example.test` using an email code. Read the code in Mailpit. The fixture account has local admin access. Google sign-in is not configured for this local stack.
2. Choose a gift, enter delivery contacts, save personalization, upload any required media and lock the reviewed content. Alternatively, create a Melody Secret from the workbench form.
3. For a paid gift, choose **Confirm simulated local payment** in the website checkout or workbench. This creates explicitly labelled `LOCAL-SIMULATED` payment evidence only in the marked local database. No Razorpay request or charge occurs. Free gifts keep their existing admission rules.
4. The worker polls every four seconds. It freezes the artifact, verifies private media, recovers the stable Vault token, releases the gift and queues one message per selected channel. The workbench can pause/run it manually.
5. Read the HTML/plain-text gift email in Mailpit. Its recipient link opens the actual personalized product template through the real recipient API. The receiving address may differ from the purchaser; purchaser payment notices go to the verified buyer.
6. The workbench shows provider **acceptance** separately from delivery. **Record signed simulated receipt** sends a locally signed fixture event through the unchanged webhook handler and updates that channel's delivery status.

WhatsApp never contacts Meta here. It uses a clearly labelled simulated outbox and remains blocked until simulated local recipient permission is explicitly recorded. That fixture permission is not permission to contact a real person. External WhatsApp delivery still requires approved provider templates and real recipient opt-in.

For recovery, **Refuse next email once** makes a definite pre-acceptance failure. Retry the original job from the recovery tools or local admin workspace. Email idempotency and immutable message binding persist across restart. An ambiguous submission stays fenced and needs reconciliation; automatic retries never blindly send it again. Owner resends and contact corrections use the existing authenticated account controls and retain the gift token/hosting deadline.

## Isolation and production boundary

- The runner refuses any backend URL other than its exact local address and refuses a linked project directory. It never loads hosted provider credentials.
- Production migrations are copied into an ignored local directory; the generated operations migration replaces its hardcoded hosted cron URL with a loopback sink before application. Local seeding disables cron; the local Node process invokes the worker.
- The local-only seed and capture RPC live outside `supabase/migrations`. Installation requires an explicit local session guard, a fresh database on first seed and a persisted local marker. Later starts validate template identities without rewriting bound releases or revocation state.
- Synthetic capture uses the existing paid-entitlement branch inside this physically separate database. Its provider references and receipt are visibly `LOCAL-SIMULATED`. Existing Test Mode orders are rejected; their immutable production isolation remains in force. Synthetic capture is never Razorpay verification.
- Local checkout appears only in a development build with `VITE_FL_LOCAL_GIFTS=1` and the exact local API origin. The gateway verifies the caller's local Auth session and the database checks order ownership. Normal production checkout behavior is unchanged.
- Resend requests are captured into Mailpit; Meta requests are simulated. The injected server transport denies all other network destinations. Browser templates may still load their existing public fonts/assets.
- The Supabase CLI publishes its development ports on the host. Use this stack on a trusted development machine/network; it contains fixture credentials and local-only data. No SMTP relay or external provider transport is configured.

Never copy `local-gifts/seed.sql`, `capture.sql`, its marker or its private runtime state into a hosted database. Actual external email/WhatsApp receipt, production payment eligibility and website deployment remain separate work.

## Reproduce verification

With the local stack running:

```sh
npm run test:gifts:local
npm run gifts:local:verify
docker exec -i supabase_db_foreverlink-gifts-local psql -U postgres -d postgres -v ON_ERROR_STOP=1 < local-gifts/capture.test.sql
```

The journey command uses real local Auth/RPC/Storage/Vault/worker/Mailpit services and Chromium, without route mocks. It creates local fixture orders and media, exercises the website checkout, retries a refused message, opens a released gift, checks PIN/template/token/media access, and records signed simulated receipts independently for email and WhatsApp. It also verifies existing inbox links after service restart and repeated-startup idempotency. Use `PLAYWRIGHT_CHROMIUM_EXECUTABLE` if Chromium is not at `/usr/bin/chromium`.

The retry check observes the application's real backoff, so allow approximately two to three minutes. A failed attempt can remain **queued** while waiting for its automatic retry; terminal failed jobs use the existing administrator retry action.

Screenshots go to `/tmp/foreverlink-local-gifts/`; a small private result record goes to `.runtime/verification.json`. The SQL suite rolls back all its synthetic rows. The browser journey deliberately leaves its local gifts available for inspection and uses normal creation/rate budgets.

## Verified on 11 November 2026

- All current production migrations applied to the real local Supabase stack, including actual Vault and Storage services.
- Ten local gateway/transport tests and all ten critical live journey checks pass. A rollback SQL suite passes against the local database, including purchaser-only capture, idempotency, Test Mode rejection and missing-marker rejection.
- Local email-code sign-in succeeds through the website and Mailpit. The website's development checkout confirms a synthetic payment through an authenticated request; a completed order displays independent email/WhatsApp delivery facts.
- Paid Melody Secret and Valentine Edition complete the flow; the photo gift uses five actual signed private uploads and recipient-authorized media streaming. Hold Me Close, Warm of Kiss and Promises I Made also release through the existing free admission rules, with their real private photos and no payment records.
- Actual Chromium checks cover desktop and mobile recipient rendering, interactions and customer/workbench views. Screenshots wait for the recipient reveal animation. Chromium may issue the existing template's haptic warning before a user gesture; this does not prevent gift access.
- A full local service stop/start preserves an existing delivered gift link and inbox. Repeating startup preserves the active process IDs. A focused integration review found the duplicate-start issue; its failing reproduction and passing regression are verified.
- Existing backend tests: 91 pass. Frontend/backend typechecks and the production build pass. The local checkout action is absent from the production build.

No commit, push, website deployment, hosted gift migration, live charge or actual external email/WhatsApp receipt is claimed. Local inbox delivery is real local capture; WhatsApp transport and signed provider receipts are simulations.
