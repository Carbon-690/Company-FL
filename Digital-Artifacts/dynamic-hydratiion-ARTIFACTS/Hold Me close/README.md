# Hold Me close · template schema 2

Upload the contents of this folder as the root of a Cloudflare Pages static
project. No build command, dependency install or customer-specific file is needed.
The checked package is published at `https://hold-me-close.foreverlink.online/`
on existing Pages project `hold-me-close`, deployment
`d50809c2-69e8-4ee7-a3ac-395074e34753`. Its versioned `/v2/` entrypoint is the
configured registry base URL; the registry is activated under explicit user
consent. The packaging script creates `/v2/` copies from this
source folder; no per-customer content is included.

`runtime-config.js` contains the public API base only. The allowed API origin and
path in `gift-loader.js` and `_headers` intentionally match that deployment. Update
all three together when moving the backend. Never add service keys, gift tokens,
customer details or storage bucket URLs to the template source.

Recipient URLs use `/#gift=<64 hex capability>`; owner previews use
`/#preview=<64 hex private owner session>`. Hashes remain in the URL for reloads,
but no token, PIN or session is written to browser storage. Open/session JSON is
fetched with `no-store`; the API must also return private/no-store media and JSON
headers. Static animation files can use normal static caching. Google Fonts is the
only external styling dependency, with the page-wide no-referrer policy.

`gift-loader.js` is the reusable access lifecycle. It loads authorized data,
handles PIN/retry states and clears the gift on expiry or failed revalidation.
`editMe.js` is a pure Hold Me close adapter; `script.js` starts the original
animation only after successful adaptation. Other standalone templates can reuse
the loader inside their own deployment folder with their own schema adapter.
A viewing session is revalidated on visibility and at most once per minute while
visible. The expiry timer is independent of interaction. Access loss removes
personalized text/photo nodes and audio URLs, and cancels animation work.

Focused browser checks live in `FL-Website/tests/hold-artifact.spec.ts`; they serve
this exact folder through Playwright routing and replace only the external API
and protected-media boundary. Their customer text and capabilities are explicit
fixtures and are never included in this deployment folder.
