# A Year Together chapter archive

Archived 16 December 2026. These two chapters originally sat between Our Song and Pinky Promises.

- [Our 2026 Awards](Preview.html#awards) lets the recipient vote on four awards and reveal the sender’s picks.
- [Month by Month](Preview.html#months) opens twelve illustrated memories. Months with a matching sample photo show it in the detail view.

The offline preview includes the fictional sample copy, artwork, responsive styles and interaction sounds. The [restore patch](restore.patch) contains the original chapter source, styles, sample data, personalisation fields and navigation.

## Restore both chapters

From the Company-FL repository root, check the patch, apply it and rebuild the two portable HTML files.

```sh
git apply --check Digital-Artifacts/Warehouse/gift-sections/a-year-together/restore.patch
git apply Digital-Artifacts/Warehouse/gift-sections/a-year-together/restore.patch
node "Artifacts creation/A Year Together/build-portable.mjs"
```

The patch applies to the gift as it stood after the removal. If later edits touch the same source, use the patch as the reference for reinserting those sections.
