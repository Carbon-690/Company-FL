# Long-distance gifts · 23 December 2026

Someone who misses their partner may have no photos together, no date for the next visit and little time to write. Can they find a story they can send with just names, preview it, then go back and see what the free option needs? This is a shopping scenario inferred from the [gift questions](../../app/data/gift-faqs.ts) and editor requirements. We haven’t observed shoppers using this guide.

| Approach | Wide screen | Phone | First action and return |
| --- | --- | --- | --- |
| Compare four gifts | Show the stories, prices and photo needs together | Stack the gifts with shortcuts to the names-only story, five letters and free hug | Preview any sample, then return to the same card to compare or open its details |
| Choose a moment | Show one suggested gift beside a timeline from missing them tonight to the next visit | Tap a moment to reveal a gift and its requirements | Go back to switch moments if the suggestion needs photos or more writing than expected |

Use the [birthday comparison](birthdays.md) pattern. The timeline makes a nice story, but two people who miss each other tonight might want either a ready-written letter or a place to write five of their own. Keep both choices visible in the page HTML. On phones the longer scroll makes the shortcuts important. Reconsider the order if people without a reunion date miss the names-only option.

Lead with Miles Apart for couples planning a visit. Its day counts stay fixed. Keep a small paper plane and a heart-shaped trail beside the heading and use the original gift illustrations. Keep personalisation on the product page. Check the Store links and both comparison links on Miles Apart, which also belongs to the [anniversary collection](anniversaries.md).

## Local review

Independent review found that the first card buried the day counts in its FAQ and the free hug could sound like a photos-only gift. Both [card descriptions](../../app/data/long-distance-gifts.ts) now say what to prepare. The names-only option distinguishes the supplied letter from the five letters a buyer writes for For Those Days.

At 320 × 720 the shortcuts originally wrapped, pushing the first card’s bottom edge below the screen. They now fit on one row with 44-pixel touch targets, and the card ends at 690 pixels. The Store uses two columns of guide links on small screens. The [comparison](../../app/routes/long-distance.tsx) had no horizontal overflow at 13 widths from 320 to 1536 pixels or with doubled text at 320, 412 and 1280.

The local build included the collection in its sitemap and linked to it in the HTML of the Store and all four featured gifts. The [browser checks](../../tests/seo-pages.spec.ts) covered using Back, both guides on Miles Apart, free-to-paid changes and an empty collection. Chromium used the public catalogue snapshot and simulated responses because the public API blocks localhost refreshes. Physical devices, assistive technology and the production release remain unverified.
