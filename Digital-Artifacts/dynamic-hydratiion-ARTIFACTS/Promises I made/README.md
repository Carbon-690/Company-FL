# Promises I made · template schema 2

Static private-recipient source. This folder contains template assets only;
publishing and registry activation are separate release steps.

`config.js` validates recipient (up to 120 characters), exactly five plain-text
promises (up to 1000 characters each), and five distinct private photo objects.
Photos and promises use matching natural order; card insertion is reversed so
Promise #1 and photo #1 appear first in the native stack.

`gift-loader.js` follows the Hold lifecycle: `#gift=<64 hex capability>` for
recipients, `#preview=<64 hex session>` for owner previews, server-side PIN,
bounded requests, expiry and visibility revalidation. No personal defaults,
injected global, browser storage or reload polling is used. All media URLs must
match the configured private media endpoint and current session. Access loss
removes private DOM/media and cancels pending animation, particles and audio.

Keep `runtime-config.js`, the trusted backend boundary in `gift-loader.js`, and
`_headers` aligned. Include these files when packaging root and `/v2/` entries.
Never add service keys, customer content, storage URLs or capabilities here.

Focused Chromium fixture checks are in
`FL-Website/tests/promises-warm-artifacts.spec.ts`. These exercise these static
files with a substituted API/media boundary; they do not establish live success.
