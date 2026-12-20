# Gift conversion and release

> **New Store gifts** — Start with the [digital gift rollout roadmap](Gift-rollout-roadmap.md). When the owner supplies a finished gift and its editable fields, skip the raw review below. Keep the source untouched and use this guide for technical reference.

The editable standalone gifts in this checkout are in [`dump/LOCAL-ARTIFACTS/`](../dump/LOCAL-ARTIFACTS/), relative to the Company-FL repository root. Put the recipient-ready version in [`Digital-Artifacts/Dynamic-Hydrated-Artifacts/`](Dynamic-Hydrated-Artifacts/). Follow these steps for each gift.

## 1. Map the proposed personalisation fields

Inspect the local gift’s config, HTML, scripts and assets. Trace each proposed field to where it appears in the gift. Give the owner a field list with the buyer-facing label, proposed data key, gift scene or slot, field type, required or optional status, and any limits, ordering or fallback. Review fixed copy and media alongside the list so the owner can decide what buyers should be able to change.

## 2. Serve and revise the local gift

Serve the gift’s folder over HTTP and share the local URL so the owner can review the actual gift. Run this from the Company-FL repository root with Python 3 installed. Replace `<gift folder>` with the gift’s folder name.

```sh
python3 -m http.server --bind 127.0.0.1 --directory "dump/LOCAL-ARTIFACTS/<gift folder>" 8000
```

Open `http://127.0.0.1:8000/`. Apply all requested final edits in `dump/LOCAL-ARTIFACTS/<gift folder>/` and refresh the preview for review. Update the field list if the edits change what can be personalised.

## 3. Get approval, then convert

Once the owner has finished reviewing the local gift and explicitly approved the final field list, convert that revised source and save the result in `Digital-Artifacts/Dynamic-Hydrated-Artifacts/<gift folder>/`. Carry the approved local edits into the hydrated version. If a later change affects the approved fields, update the list and get approval for the changed mapping before proceeding.

Use the existing recipient loader and private API pattern. Wire the approved fields through the website form, server validation, saved payload and renderer. Keep buyer uploads and personal data in private storage. Use synthetic data to check that every approved field reaches the right scene or slot and that optional fields behave as agreed. Preserve the template versions and entrypoints already used by issued gift links. See the [local gift test flow](../FL-Website/docs/engineering/local-gift-development.md).

### Route the gift by URL fragment

Serve the demo and personalised gift from the same renderer at the public root and the registered versioned entrypoint. Select the data source before rendering.

| URL fragment | What opens |
| --- | --- |
| None | The public demo. Render the gift with its bundled, hardcoded sample data and public demo assets. Show a “Demo gift” label. This path runs without the ForeverLink gift API or a PIN. |
| `#gift=…` with a well-formed compact or historical token | The private gift flow. Use ForeverLink’s API to authorise the token and prompt for a PIN if required. Render the buyer’s personalisation only after access succeeds. |
| A bare `#`, empty or malformed `#gift=`, another fragment, or a token the API rejects or reports expired | Show an access error. |

The current Hold Me Close loader treats a bare `#` as the demo. Include that case when checking the template against this routing rule.

## 4. Publish to the gift’s Cloudflare Pages project

Confirm the gift’s Pages project, custom domain and versioned entrypoint. Package the hydrated version using the [Hold Me Close packager](../FL-Website/scripts/package-hold-artifact.mjs) or the [product packager](../FL-Website/scripts/package-product-artifact.mjs) where supported. Review the public package for template assets and headers, and keep credentials, customer data and private gift links out of it.

**A WhatsApp preview is mandatory for every launch.** Follow the [preview checks](../FL-Website/docs/operations/gift-delivery.md#required-whatsapp-preview-check-for-every-gift-launch). Run the local Pages check first and keep the generated Worker, routes and public artwork in the upload. After deployment, run `node scripts/verify-gift-preview.mjs TEMPLATE_KEY` from FL-Website. Both recipient paths and the approved image must pass before Store publication. Record the WhatsApp draft check separately. A Store product image alone does not verify the recipient link.

Upload the reviewed package to that gift’s Pages project, then verify the intended entrypoint on its custom domain. Record the deployed URL and deployment ID. Coordinate any required storefront, API or template registry release as part of the same rollout so buyers can only select fields the live gift can render.

Use the verified public root without a fragment for the storefront demo URL (`demo_url`), such as `https://hold-me-close.foreverlink.online/`. Keep the internal version and registered path. Confirm that the root and `/v2/` serve the same release before enabling clean links. Follow the [delivery rollout](../FL-Website/docs/operations/gift-delivery.md#releasing-clean-links) to preserve existing customer links and cards.

## 5. Verify the personalisation form against the approved list

Open the storefront’s personalisation form for that gift. Compare the displayed gift fields, labels, required status, limits and media slots with the approved list. Save and reopen a synthetic draft to check that values and media order persist. Check the account editor too when it exposes the same fields.

Open the demo from the storefront and check that the bundled sample gift renders without a private gift API request. Use synthetic private links to check that a valid link renders the saved values, a PIN-protected link prompts before rendering, and empty, invalid and expired tokens show an access error. Use the local gift test flow for any end-to-end checks that require simulated payment or delivery.

Record where each check ran and any mismatch or pending release. The conversion is complete once the form, saved payload and deployed gift agree with the approved field list and both link types behave as documented.
