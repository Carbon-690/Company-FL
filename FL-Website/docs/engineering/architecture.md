# Forever Link architecture

The website uses React Router and publishes public client output to Cloudflare Pages. Supabase handles identity, private order data, uploads, jobs, and the Edge API. Gift renderers publish independently as versioned Pages packages. Each eligible draft keeps its registered template version, price, and hosting snapshot.

## Order and gift lifecycle

1. The website reads the published catalogue and capabilities. The server checks the chosen listing and owns the draft and final amount.
2. A verified account or eligible paid guest capability controls the draft. The customer supplies supported personalisation and private media, then locks the order. The server checks media signatures, readiness, ownership, and the template schema.
3. Captured live payment, verified full-discount fulfilment, or an eligible free claim permits preparation. Test payment remains isolated. The gift worker freezes personalisation, binds the renderer, and establishes release and expiry.
4. The purchaser receives the server-created gift link. The renderer uses that capability and any required PIN to request a short-lived, limited view of the gift. Private media reads are authorized on that recipient session. Old versioned entries and issued links continue to resolve.
5. Release, provider acceptance, delivery confirmation, manual send, and opening a gift record different events. Job recovery and contact revisions keep the gift and expiry stable. See [gift delivery](../operations/gift-delivery.md).

## Identity and data boundaries

Supabase Auth verifies the account identity. The Edge handler chooses authorized database operations, and privileged data mutations are service-only. Buyer order access, role-specific financial visibility, admin membership, and recipient access are independent. Keep those boundaries when adding a client or renderer.

Transfer codes and guest capabilities provide specific management access. A recipient link and PIN provide access to the gift. The PIN is checked against the selected gift and its access state. Preserve legacy links and version bindings when updating a loader. A short link format still resolves through the registered gift renderer.

The [API contract](api.md) links to the action allowlist and recipient handler. [Migrations](../../supabase/migrations/) own the schema and lifecycle rules. See [release and backend operations](../operations/release-and-backend.md) for scheduler, retention, and recovery.

## Catalogue and artwork

An administrator can prepare an unpublished listing from a supported registered template. Each product can have one active cover. Replacing it verifies the upload before switching the catalogue to the new image. A retired cover may still appear in public Pages output until a newer catalogue manifest excludes it. Verify that release before purging a stored cover. Check the hosted catalogue and release evidence before migrating any remaining legacy bundled covers.

Reference originals and mockups are kept under [reference](../../reference/). The client uses production assets under [public](../../public/), including its optimized variants. Gift templates and releases are in [Digital-Artifacts](../../../Digital-Artifacts/).

## Historical decisions

The [original owner concept](../history/decisions/WEBSITE-CONCEPT.md) records policy, admin V1, and outstanding decisions. The [original backend context](<../history/decisions/Backend&Database_Context.md>) preserves the early link and PIN proposal. The [first Hold integration record](../history/releases/HOLD-GIFT-INTEGRATION.md) shows how the reusable template boundary was introduced.
