# Valentine’s Day gifts · 23 December 2026

Local design decision for review. The [birthday comparison](birthdays.md) is the reference for brand, previews and shopping controls. A search visitor may want to ask the question or choose a smaller gesture. Can someone with no photos find a confession, check its price, preview it, return to the same choice and reach its product details? A second test is spotting when a free gift will expire. These are hypotheses based on the catalogue and editor fields, without a shopper study.

| Approach | Wide screen | Phone | First action and return |
| --- | --- | --- | --- |
| Compare four illustrated gifts | Heading above four choices with prices, preparation and story together | One column with Valentine Edition and the photo-free song first | Open any sample in place. Back returns to that gift. |
| Start with a question | “What do you want to say?” beside one large selected gift | Pick Ask, Confess, Invite or Kiss above a single preview | Selecting a verb replaces the featured gift. To compare prices, cycle through the choices. |

Keep the comparison for its immediately visible differences, simple keyboard navigation, existing failure recovery and readable HTML before scripts run. The question-led approach feels more conversational, but hides costs and adds an interaction before comparison.

Use the approved paper and wine palette, original ticket illustrations and a red thread with paper hearts. Keep the full question on Valentine Edition. Use the collection for comparing digital Valentine’s Day gifts, including the free option’s sign-in and expiry. The Love filter also contains birthdays and apologies, so select by published edition. Leave the Store filters and legacy Valentine redirect in place.

## Local review

On phones, the first screen originally showed only a paid gift needing five photos. Independent review prompted two shortcuts above the [comparison](../../app/routes/valentines-day.tsx). “No photos needed” takes shoppers to Melody Secret. “Free with 5 photos” takes them to Warm of Kiss, which states that claiming requires sign-in and the link lasts 24 hours from release. Hide a shortcut if the corresponding offer is unavailable. Use the [published editions](../../app/data/valentine-gifts.ts) for both the visible order and the structured list.

Chromium checks covered 12 widths from 320 to 1536 pixels, plus doubled text at 320, 412 and 1280 pixels. The shortcuts cleared the header and no horizontal overflow appeared. All four samples opened with keyboard and emulated touch. Back returned to the same gift. The [browser checks](../../tests/seo-pages.spec.ts) also covered a failed refresh, successful retry, a disabled free claim and an empty collection. The local browser used a public catalogue snapshot because the API blocked cross-origin refresh from localhost. Physical phones, checkout, deployment and indexing were outside this review.
