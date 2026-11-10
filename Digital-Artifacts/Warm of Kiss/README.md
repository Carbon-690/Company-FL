# Warm of Kiss · template schema 2

Static private-recipient source. This folder contains template assets only;
publishing and registry activation are separate release steps.

`config.js` validates exactly five distinct private photo objects in natural
order. Fixed card wording, music and the finale remain template content.
The existing GSAP 3.12.2 runtime is bundled as `gsap.min.js`; it loads before the
module and must be included in root and `/v2/` packages. Reset disposes the scene
and starts it again within the current viewing session, without reloading.

`gift-loader.js` follows the Hold lifecycle: `#gift=<64 hex capability>` for
recipients, `#preview=<64 hex session>` for owner previews, server-side PIN,
bounded requests, expiry and visibility revalidation. No personal defaults,
injected global, browser storage or reload polling is used. All media URLs must
match the configured private media endpoint and current session. Access loss
removes private DOM/media and cancels tweens, timers, particles and audio.

Keep `runtime-config.js`, the trusted backend boundary in `gift-loader.js`, and
`_headers` aligned. Never add service keys, customer content, storage URLs or
capabilities here. The only external presentation dependency is Google Fonts.

Focused Chromium fixture checks are in
`FL-Website/tests/promises-warm-artifacts.spec.ts`. These exercise these static
files with a substituted API/media boundary; they do not establish live success.
