# Hold Me Close

This standalone renderer uses ForeverLink’s `hold-me-close` v2 recipient API.

| Input | API field | Where it appears |
| --- | --- | --- |
| Recipient name | `recipient` | Greeting and browser tab title |
| Sender name | `sender` | Greeting and signature |
| Hug message | `final_message` | Message after the hug. Falls back to the template message when blank. |
| Letter body | `message` | Letter inside the envelope, with paragraph breaks preserved |
| Photos 1, 2, and 3 | `photos` | Three memory cards in upload order |
| Optional four-digit PIN | `pin` on the open request | The API verifies it before providing viewing access |

The soundtrack is the bundled `assets/music.mp3`.

## Hosting

Run the existing packager from the `FL-Website` directory. It creates the root and `/v2/` entrypoints, includes the Cloudflare Pages security headers, and writes a release manifest beside the package.

```sh
node scripts/package-hold-artifact.mjs '../Digital-Artifacts/Dynamic-Hydrated-Artifacts/Hold Me close' /tmp/fl-hold-me-close-redesign
```

Serve the package from the registered Hold Me Close origin. The storefront demo uses `/v2/` with an empty fragment. It renders bundled sample names, text, and pictures through the same gift renderer and displays a Demo gift label.

ForeverLink issues personalized links with a `#gift=` fragment. The API authorizes access and streams the three photos through session-bound URLs. The renderer keeps view sessions in memory and clears the mounted gift when access ends. Invalid or expired private links show an access error. Recipient links require a host allowed by the API.
