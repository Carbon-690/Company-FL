# Gift product page comparison

The owner chose B on 15 December 2026. The website now uses the approved layout in [GiftDetail](../../app/components/GiftDetail.tsx). This playground keeps the proposals available for reference.

From `FL-Website`, run the local server with the installed project dependencies.

```sh
node_modules/.bin/vite --config playgrounds/product-page/vite.config.mjs
```

[Open the comparison](http://127.0.0.1:4336/?design=b) and use the toolbar to switch designs without changing the gift. **Phone view** gives a 390px preview on wider displays. The arrow opens the product page on its own.

- **Current** renders the shared website component with the local example catalogue. It follows B.
- [**A · Cover tabs**](http://127.0.0.1:4336/?design=a) shows the artwork first. The illustrated tabs replace the cover with a note or delivery information. The demo stays accessible from each tab.
- [**B · Inline details**](http://127.0.0.1:4336/?design=b) puts the price beside the name and groups both actions. Buyers open the personalization and delivery details below the summary without replacing the cover.

## What to compare

Try Melody Secret, Warm of Kiss and Constellation Love. Find the price, open the demo, check what can be personalized and start the form. Return to the gift. Check the hosting period and who gets the link. The main tradeoff is how quickly a phone user notices the demo over the artwork in A versus the grouped actions in B.

In local Chromium at 390 × 844, the bottom of the Melody Secret personalization button moved from 1009px on the original page to 775px in A and 619px in B. The demo link ends at 439px in A and 670px in B. These measurements are for the page without the comparison toolbar. They describe visibility only.

## Boundaries

The six products are a local public catalogue snapshot. Covers come from the existing Store assets and [saved card artwork](../../storehouse/product-cards/README.md). Reviews use the [historical review file](../../data/legacy-reviews.json). The comparison keeps personal drafts local and disables backend writes. Live preview links open the catalogue's public demos in a new tab. Use sample inputs only. Accounts, checkout and sending gifts are outside the comparison.

Run `node_modules/.bin/tsc -p playgrounds/product-page/tsconfig.json` for a standalone type check. The website build does not include the comparison.
