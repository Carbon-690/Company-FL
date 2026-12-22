# Local gift development

The isolated stack runs the website, local Supabase database, worker, Mailpit, and actual template loaders with fixture data. It uses the `foreverlink-gifts-local` project and its own local configuration.

## Start and stop

Use Node.js 22.18+, npm, Docker, and OpenSSL. First startup downloads the pinned Supabase services and Caddy image. From `FL-Website/` run:

```sh
npm ci
npm run gifts:local
```

Keep the terminal running. Repeating startup reports the existing session. Stop the preview and worker with Ctrl+C. Use `npm run gifts:local:down` to stop the named containers too. The database volumes and local inbox survive a normal stop/start.

| Surface | Local address |
| --- | --- |
| Website | http://127.0.0.1:5175 |
| Gift workbench / API | http://127.0.0.1:55400 |
| Mailpit | http://127.0.0.1:55324 |
| Renderer host | https://localhost |

The renderer host needs port 443 and uses a generated development certificate. Accept this certificate in your development browser for the loopback renderer. New local links use `https://localhost/templates/<key>/#gift=<token>`. Earlier links with `/v2/` before the fragment still open the same renderer. Configuration, certificates, process records, and outbox evidence are held in the ignored `local-gifts/.runtime/` directory.

## Exercise an order and its recovery

1. Sign in as `local.buyer@example.test` with the email code in Mailpit. The fixture account can access local Admin. Use synthetic names, uploads, and contact choices.
2. Choose and personalise a gift in the website, or use the Melody Secret fixture in the workbench. Lock the content. Use **Confirm simulated local payment** for a paid gift. Free gifts use the local admission controls.
3. Let the worker prepare and release the gift. Open the email in Mailpit and use its gift link to check the recipient template, media, and optional PIN.
4. For a WhatsApp-selected fixture, check the daily number and Admin link in Mailpit. The alert must omit the private URL, phone number and attachment. Open the task through Admin → WhatsApp Delivery. Record the synthetic manual completion in the local tool. The internal email receipt describes the operator email. The manual job has its own status.
5. For customer-email confirmation, the workbench can post a signed simulated receipt through the regular webhook path. To exercise failure and recovery, use **Refuse next email once**, then observe backoff or retry the eligible failed job. Ambiguous sends require reconciliation.

Payment evidence is marked `LOCAL-SIMULATED`. Production payment, real provider delivery, and a genuine WhatsApp Send action are outside this stack. Keep the local seed, capture SQL, and private runtime data in the isolated environment.

## Our evening delivery

Use [Our evening](http://127.0.0.1:5175/gifts/our-evening) with three different images. Reorder one and check its caption and back note in the unlocked gift. The ₹69 simulation makes preparation eligible on capture. The worker can claim the first messages as soon as it releases the gift. The inbox displays the local email cover and stores the PNG attachment. The workbench lists only its filename. The local manual WhatsApp template links to the protected Admin task on the development website.

Compare the QR download and the buyer attachment. A resend reuses the gift link and hosting expiry. Operator receipts, manual completion and buyer email receipts are independent. Use only synthetic contacts and keep WhatsApp closed. See [the delivery guide](../operations/gift-delivery.md#our-evening).

## Verify

Run the checks below from `FL-Website` with the stack running. The browser journey uses `/usr/bin/chromium` by default. Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` to the Chromium executable if it is installed elsewhere.

```sh
npm run test:gifts:local
npm run gifts:local:verify
docker exec -i supabase_db_foreverlink-gifts-local psql -U postgres -d postgres -v ON_ERROR_STOP=1 < local-gifts/capture.test.sql
```

The journey creates fixture orders and media, exercises email, manual status, retry, gift opening, and private-media checks. A retry can take a few minutes because it follows real backoff. Screenshots go to `/tmp/foreverlink-local-gifts/`. The browser journey retains its test gifts and the SQL assertions roll back their rows.

See the [local runner](../../local-gifts/manage.mjs), [journey verifier](../../local-gifts/verify.mjs), and [production gift-delivery runbook](../operations/gift-delivery.md).
