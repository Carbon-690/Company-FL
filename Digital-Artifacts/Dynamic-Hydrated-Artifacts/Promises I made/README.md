# Promises I Made

This standalone renderer uses ForeverLink’s `promises-i-made` v2 recipient API.

| Buyer-facing field | API key | Rules | Where it appears |
| --- | --- | --- | --- |
| Their name | `recipient` | Required text, up to 120 characters | Cat-game greeting, envelope and browser tab |
| Promise 1–5 | `promises` | Five required texts, up to 1,000 characters each | Card backs and the keepsake gallery |
| Photo 1–5 | `photos` | Five distinct JPG, PNG or WebP files, up to 10 MB each | Each numbered photo goes with the promise in the same slot |
| Gift PIN | `pin` | Optional, exactly four digits when set | The recipient API verifies it before opening a protected gift |

The cat-game copy and sound, card headings and “Made with love ♡” sign-off are fixed. The demo uses bundled sample text and images. A private gift uses the buyer’s five photos.

The fragmentless entry opens a labeled public demo with bundled sample promises and illustrations. A personalized link opens the gift using a `#gift=` fragment. Private photos use session-bound media URLs. The renderer clears private content and stops its effects when access ends.

Run the product packager from `FL-Website` to prepare the root and `/v2/` entrypoints and their security headers.

```sh
node scripts/package-product-artifact.mjs promises-i-made /tmp/fl-promises-i-made-pages
```

The storefront opens the [production demo](https://promises-i-made.foreverlink.online/v2/). Cloudflare Pages deployment `ab2b8894-e8f0-4d74-9c94-9bb267f72a09` went live on 19 November 2026. The live storefront link and demo were checked in Chromium. A synthetic gift on the isolated local stack verified draft recovery, the account editor, PIN access and the five ordered promise and photo pairs.
