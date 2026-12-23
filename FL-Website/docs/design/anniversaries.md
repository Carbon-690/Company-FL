# Anniversary gifts · 23 December 2026

Local design for review, following the [birthday comparison](birthdays.md) and the [Valentine’s Day mobile review](valentines-day.md). A couple may have a year of memories, one good picture or no photos together. Can a buyer with one photo and no exact dates find a date invitation, play it, go back and open its details? Can someone spending the day apart see what they can make without uploading a picture? These are tasks inferred from the catalogue and editor rules. No shopper study has been run.

| Approach | Desktop | Phone | First action and return |
| --- | --- | --- | --- |
| Four illustrated choices | A Year Together, All Our Sundays, Miles Apart and Promises I made in a row | Jump to the one-photo album, illustrated option or free gift above the stacked choices | Open a preview in place. Return to the same gift to compare or open its details. |
| Start with the photos | A photo count selector beside a single suggested gift | Choose none, one or several, then reveal that suggestion | Back returns to the question. With five photos, all four gifts are possible and price or story may matter more. |

Use the comparison. It keeps price and preparation together in the initial HTML, uses the Store’s accessible preview controls and lets buyers change their mind without resetting a form. A longer phone page is the tradeoff. Revisit the shortcuts if a one-photo shopper overlooks the album.

Keep the existing type, paper and wine palette. Hang tiny prints from a red thread beside the anniversary rings. Use original ticket artwork and the album share image. Keep the full Store filter separate. Its ten matches include a gift with a fixed Valentine’s question. Feature four distinct stories from the published anniversary editions, including one free choice with its sign-in and expiry terms. Use a single year for the recap because its [editor](../../supabase/functions/foreverlink-api/story-gifts.ts) caps the day count at 365 or 366.

## Local review

The first 320 × 720 view cut through the first gift’s controls. Shorter copy and a single row of shortcuts brought both actions into view. Independent review found two shortcuts led to the same row on tablets. The selected gift now has a wine outline, and Miles Apart explicitly says that illustrations are included. At 609 and 768 pixels the correct card remained marked after closing a preview or using Back.

The [collection](../../app/routes/anniversary.tsx) and [gift selection](../../app/data/anniversary-gifts.ts) use the same order for visitors and search engines. All four previews opened from the Store → Anniversary Gifts path. The full Store filter retained all ten matches. The [browser tests](../../tests/seo-pages.spec.ts) exercised a failed refresh and retry, changed prices, removed listings, a free gift becoming paid and an empty collection.

Chromium checks covered 12 widths from 320 to 1536 pixels, with additional doubled-text checks at 320, 412 and 1280. No horizontal overflow appeared. Localhost cannot refresh the public API in a browser, so the interactive checks used the catalogue captured by the build and simulated responses. Physical devices, screen readers and the live release remain unverified.
