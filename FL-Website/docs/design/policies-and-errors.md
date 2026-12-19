# Policies and error recovery

**15 December 2026 · Local draft for review.** The owner asked for the legal and error pages to follow the rest of the website. The shared paper, headings, index highlights and actions come from [Help](help-and-support.md). Keep the existing policy text, dates, section IDs and account, support and contact destinations.

## Studies

| Task | Wide screen | Phone | After the first action |
| --- | --- | --- | --- |
| Find refund instructions in an accordion | Centre the document title above eight closed rows | Start with the list of questions | Opening section 6 moves later rows. Comparing it with section 4 takes a second disclosure. |
| Find refund instructions in a continuous document | Title and journal, then a fixed-width index beside readable text | The journal shrinks, with a section menu above the text | A section link moves to the heading and updates the address. The reader can return to another clause without losing the rest of the document. |
| Recover from a missing link using a directory | Large 404 above a row of site destinations | Stack destinations below the message | The visitor must pick which area is working, even during a catalogue outage. |
| Recover from a missing link with a suggested action | Picture and explanation side by side, primary action first | Place a small drawing above the message and action | A broken link leads to the store. Temporary failures offer a retry and a separate way to reach Help. |

The continuous document keeps in-page search, print and direct links simple. The extra work is keeping the current section in view at short heights and the phone index easy to find. Reconsider the menu if a reader misses the link from a missing gift to a refund request. The suggested action gives less space to site navigation. Check that a guest can still reach Help when both the homepage and store fail. Keep illustrations secondary to the recovery controls.

## Interaction and review

The [policy reader](../../app/routes/legal.tsx) uses the same policy URLs as the footer. Every clause stays in the HTML. The sticky index follows the reader and shows the document title when the masthead scrolls away. The mobile menu uses native disclosure, supports Escape and closes after a selection. When scripting is disabled, the list opens in the document flow. The print view leaves out website navigation.

At 390px the longer Terms heading originally shifted the controls. All three headings now have room for two lines. At 320px the journal drops away. An early version of the index updated the address but left Back at the wrong paragraph. Router links now save each position. [Browser tests](../../tests/policies-and-errors.spec.ts) check the phone and desktop, 200% text, Back, Forward, direct links, keyboard focus and error recovery.

The [shared error screen](../../app/components/PageError.tsx) has ordinary links so recovery can work independently of app navigation. Both unknown pages and missing gifts can reach the store. During a catalogue outage Help can still open. Preserve readable product details when a refresh fails. The [build](../../scripts/build-pages.mjs) renders the same component to a standalone, script-free 404. Direct requests for unknown URLs on Pages share the generic page message. The router can distinguish a missing product from an unrelated bad link.

## Artwork

The built-in ImageGen tool used the existing [Help drawings](../../public/assets/help/help-desk.webp) as its reference. The [journal and parrot sheet](../../public/assets/help/journal-and-parrot.webp) is a 941 × 1672 WebP encoded from `exec-000c7bc5-a4f1-4f27-b609-fdfcdb8268f0.png`. CSS frames the journal for reading, the signpost for missing destinations and the ribbon for a problem that may be resolved by retrying. All content and actions remain usable without the illustration.

<details>
<summary>Generation prompt</summary>

```text
Illustration-story. Make a NEW companion sheet for these Forever Link website drawings. My reference is for style and the parrot's distinctive appearance. Use exactly the same crayon and ink artist, simple bold silhouettes, toothy dry uneven wax strokes with streaks of white paper showing through, broken black outlines, a few fine pencil ground hatches. Three isolated small horizontal storybook vignettes vertically stacked on one TALL portrait white sheet, 9:16 ratio. Each row MUST occupy exactly ONE THIRD of the canvas height. Each drawing should fit in a horizontal 1.8:1 space, with slim margins all around it and a completely blank white gap between rows for cropping. Pure white #ffffff background. No text, letters, numbers, logos, borders, people, captions or dividing lines.
TOP THIRD: a charming little still life for the policies page. An open, slightly angled jade-green hardcover journal with ivory paper, a cherry-red ribbon bookmark dangling below, a few faint grey horizontal pen strokes suggesting lines on the page, a diagonally laid golden-yellow pencil with pink eraser. A blush pink envelope with tiny red heart seal resting against the book on the left and a sprig of pink cosmos flowers peeking out of the top. Simple, clean silhouette.
MIDDLE THIRD: the same emerald and lime Indian ringneck parrot with its long tail sweeping left, stopped to find directions with a puzzled head tilt, holding a little cream envelope with a red heart seal in its coral beak. Perched on a short rustic wooden signpost with two empty arrow boards in opposite directions, one golden and one rose red, a few tiny flowers in the grass at the base. Amusingly confused but sweet. Three small ink dashes of surprise. No lettering or symbols on signs!
BOTTOM THIRD: a very different scene. The same parrot standing on the ground, body leaning down to help untangle a looping red ribbon with its beak, beside a golden yellow wrapped present that has come partially untied. Its long green tail extends left, the box on the right. A little loop of loose red ribbon on the ground. Tender and playful.
Keep each illustration fully contained, all the margins clear. No shading gradients, no watercolor, no digital gloss.
```

</details>
