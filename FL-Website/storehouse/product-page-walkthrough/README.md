# Product page walkthrough

Archived on 15 December 2026. “A small link. A big feeling.” sat between the product summary and customer reviews. It paired a shared headline with steps and icons for each gift.

- [Melody Secret on desktop](screenshots/melody-secret-desktop.png) and [on a phone](screenshots/melody-secret-mobile.png)
- [Walkthrough copy for all six gifts](step-copy.json), saved from the local catalogue snapshot
- [Restore patch](restore.patch) for the shared Design B product page
- [Original patch](restore-before-design-b.patch) for the earlier page with preview tabs

## Restore in the website

Run these commands from the Company-FL repository root. Apply the patch after the check passes.

```sh
git apply --check FL-Website/storehouse/product-page-walkthrough/restore.patch
git apply FL-Website/storehouse/product-page-walkthrough/restore.patch
```

The restored walkthrough reads the current `detail_steps` for each gift and uses its feature icons. The saved copy is available for reference if those steps change later. The patch was applied in a temporary copy and checked against all six prerendered products on 15 December 2026. The website tests expect the section to stay archived.
