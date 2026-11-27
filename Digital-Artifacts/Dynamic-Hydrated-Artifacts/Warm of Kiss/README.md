# Warm of Kiss · template schema 2

Recipient and demo source adapted from the [standalone Warm of Kiss gift](../../../dump/LOCAL-ARTIFACTS/Warm%20of%20Kiss/). The package
serves the same renderer at `/` and `/v2/`. Use `/v2/` without a fragment as
the storefront demo URL.

`config.js` maps five distinct private photo objects to the five card slots in
saved order. Card captions, music and the teddy finale come from the template.
The finale links to the ForeverLink gift store. The GSAP 3.12.2 runtime is
included in both package entrypoints.

Without a fragment, `gift-loader.js` mounts the labeled demo using bundled
sample photos. A `#gift=` capability must be authorized by the API before the
private renderer mounts. The API may request an optional four-digit PIN. Any
other fragment, including a bare `#`, opens the access error. Private photos
use the current session's authorized media URLs. Session expiry or revocation
removes the gift and stops its audio and animations.

Keep `runtime-config.js`, the trusted backend boundary in `gift-loader.js`, and
`_headers` aligned. Never add service keys, customer content, storage URLs or
capabilities here. The only external presentation dependency is Google Fonts.

Focused Chromium fixture checks are in
`FL-Website/tests/promises-warm-artifacts.spec.ts`. These exercise these static
files with a substituted API/media boundary; they do not establish live success.

## Production release

The [live demo](https://warm-of-kiss.foreverlink.online/v2/) was published on
19 November 2026 to the `warm-of-kiss` Pages project. Deployment
`4db19825-7683-4237-93e0-2315991932c0` is available at the [deployment URL](https://4db19825.warm-of-kiss.pages.dev).

The reviewed package identity is `8df929d7229782c01516858aa87c5ca2ca060ab085836042aeb28095e126ef06`.
All 28 public files and the entrypoint security headers matched on the custom
domain. Chromium verified the sample photo deck, rejection of invalid links,
and the updated preview link on the [storefront](https://foreverlink.online/gifts/warm-of-kiss).
