# Digital gift rollout

> Roll out **[gift name or folder]** using this roadmap. Buyers can personalise **[fields, required or optional, limits and media counts]**. Keep everything else fixed.

Reuse approved [artwork](Warehouse/gift-visuals/), listing details and the existing website, storage, checkout and delivery systems. Run 1–4 together unless asked to pause. Ask only for missing decisions. Production changes and publication require explicit approval.

## Checkpoints

- [ ] **1. Gift mapped.** Keep `Artifacts creation/` untouched. The [rollout copy](Dynamic-Hydrated-Artifacts/) has a gift key, slug and a scene, default and limit for each supplied field.
- [ ] **2. Editor ready.** `/personalise/<slug>` follows the [Our Evening editor](Dynamic-Hydrated-Artifacts/Our%20evening/editor/) and [website integration](../FL-Website/app/components/personalisation/OurEveningEditor.tsx). Desktop and mobile previews match. Drafts restore text and media order.
- [ ] **3. Private gift verified.** Two test orders each display only their own saved content. The public demo uses samples. Invalid or expired links reveal nothing.
- [ ] **4. Local Store verified.** Artwork, price, hosting period and requirements match the brief. [Simulated purchases](../FL-Website/docs/engineering/local-gift-development.md) reach the correct gift with and without a PIN. The local [WhatsApp preview check](../FL-Website/docs/operations/gift-delivery.md#required-whatsapp-preview-check-for-every-gift-launch) passes.
- [ ] **5. Hosted, still unpublished.** The [approved release](../FL-Website/docs/operations/release-and-backend.md) connects the website, API and registered gift version. Existing links work. The public recipient preview verifier passes on `/` and `/v2/`.

  **Owner sign-off** ☐ Hosted gift on phone · real inbox · QR scan · WhatsApp draft preview

- [ ] **6. Live in Store.** After approval, verify Store search → product → demo → personalisation. The [release record](../FL-Website/docs/history/releases/) includes the public URL, deployment IDs and rollback point.

## Our Evening form standard

**Names → Messages → Photos → Letter → Secure → Delivery.** Adapt sections and styling to the gift. Music stays under Names when enabled. Advanced stays optional through Letter. Secure offers a skippable PIN keypad.

Keep the top Preview, separate live view, mobile collapse and keyboard behaviour, faded placeholders, samples that fill blanks only, and warnings beside missing fields. Use the gift’s photo limit. Captions and notes move with photos.

**Resume** at the first unfinished checkpoint. Keep one line in `Dynamic-Hydrated-Artifacts/<gift>/README.md` updated as you go.

`Gift · Last verified checkpoint · Evidence or local URL · Next checkpoint or blocker`
