# Valentine Edition

This is the recipient renderer for `valentine-edition` version 2. Edit the original gift in [LOCAL-ARTIFACTS/Valentine Edition](../../LOCAL-ARTIFACTS/Valentine%20Edition/).

The fragmentless entrypoint renders the bundled sample story with a **Demo gift** label. A `#gift=` link uses the ForeverLink recipient API and prompts for a four-digit PIN if the buyer set one. Access errors keep the gift hidden. Session expiry and revocation remove the rendered scenes and stop audio and animations.

| Data key | Recipient scene |
| --- | --- |
| `sender`, `recipient` | Names in the prologue. The recipient name also appears in the browser title. |
| `first_meeting`, `first_date`, `proposal_date` | Three timeline dates in that order. The live counter starts at UTC midnight on the first meeting date. |
| `photos` | Five distinct private photos in the buyer's selected order. |
| `bucket_list` | One tappable checklist entry, initially unchecked. |
| `promise` | Scratch-card message. |
| `message` | One letter card in the envelope. |
| `final_message` | Optional celebration message after **Yes**. Omission uses the existing version 2 default. |
| `pin` | Optional server-validated access control, stored separately from the recipient payload. |

The milestone titles and descriptions, coupon title, finale question, background music and sound effects come from the template. The demo uses its five bundled illustrations and sample copy.

From `FL-Website`, stage the public files with `node scripts/package-product-artifact.mjs valentine-edition <output-dir> --zip`. The packager includes both the legacy root URL and `/v2/`. Use the [local gift guide](../../../FL-Website/docs/LOCAL-GIFT-DEVELOPMENT.md) for synthetic orders and private media tests.

## Verification

On 20 November 2026, desktop and mobile Chromium verified the local storefront fields, account editor, and recipient behavior. The isolated local storefront saved and reopened the approved values and all five photos in the selected order. A synthetic local order used the real local recipient API, four-digit PIN and private Storage uploads. Its saved values reached the intended scenes and all five authorized photo responses matched the uploaded bytes.

Recipient browser fixtures also covered the marked fragmentless demo, malformed and rejected links, omitted finale copy, session expiry and revocation. The final layout was checked at 320, 390 and 1,440 pixels. The packaged ZIP passed integrity verification.

## Production release

On 20 November 2026, the reviewed package was published to the `valentine-edition` Cloudflare Pages production project. Deployment `60d26393-2ab1-4870-a2f6-f6bb8741d316` runs at the [versioned demo entrypoint](https://valentine-edition.foreverlink.online/v2/).

The package identity is `88b9cb61755027cea2f4c66ef4df84a4705327b8ceefc9b8397d2398b72287a2`. All 38 served files matched the package manifest. The security headers matched on both entrypoints. Live Chromium checks verified the labeled public demo, the absence of a demo API request, and rejection of malformed links and a synthetic invalid token.

The hosted catalog points to `/v2/`. Chromium followed the [storefront preview](https://foreverlink.online/gifts/valentine-edition) to the versioned demo and checked the fields and five slots on the live personalisation form. The storefront's initial HTML still contains the legacy URL, which serves the same public demo. Valid PIN-protected gift rendering was checked with an isolated local order.
