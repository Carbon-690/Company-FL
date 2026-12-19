# Custom orders · 15 December 2026

## Desktop layout · 15 December 2026

The owner chose [A, side by side](../../playgrounds/custom-presentations/README.md) for desktop. The local `/custom` page places the introduction, order button and price to the left of the phone. The handwritten invitation and the phone control the same chat. The layout stacks below 861 px wide or 610 px tall, and when enlarged text needs more room.

The owner prefers the proportions of the zoomed-out desktop phone. Scale from the 390 × 766 frame when either height or width is limited. Check the frame and the illustrated opening exchange at 80% and 100% browser zoom, then at 150% when the layout stacks.

The frameless mobile panel from the 14:52 reference remains in the [mobile preview](http://127.0.0.1:4326/?show=a&device=phone). It keeps the WhatsApp contact header, wallpaper, ticket, illustrated exchange and playback controls together. The desktop change leaves the existing mobile handset in place on `/custom`.

## Current page

The owner requested the earlier phone style after reviewing the pencil version on `/custom`. The [page](../../app/components/CustomOrder.tsx) and [standalone preview](../../playgrounds/custom-chat/README.md) share the same [sample chat](../../app/components/custom-chat/CustomChat.tsx). The restored design pairs the dark phone frame and cream doodle wallpaper with green and white message bubbles, a segmented progress bar and a burgundy play button. Keep the illustrated gifts inside the chat. Check the opening ticket and photo together in both languages at 320 × 568.

The phone opens on a free request. Tap the Forever Link contact to change the occasion or switch between English and Hinglish. Seven chapters show the conversation through quote, payment, reference photos, creation, approval and delivery. The gift opens over the conversation. Back or Escape returns to the same message.

The [sample stories](../../app/components/custom-chat/stories.ts) are fictional. Language selection applies only to the example. The two order buttons still open the real sign-in, consent and ticket flow. No sample details carry into an order.

## Earlier studies · 14 December 2026

The owner rejected reusing the homepage layout and an unrelated tea story. Carry across the paper, ink, type, drawing technique, legible controls and motion conventions of homepage sections 1–3. The [earlier book layout](../../playgrounds/custom-chat/CustomSketchbook.tsx) is preserved in the playground.

### Two ways to begin

A visitor can arrive after finding no suitable gift in the store. They may only know that their sister misses home. Both studies start with that birthday and keep the free request, agreed price and recovery path in reach.

| Study | Wide screen | Phone | First action |
| --- | --- | --- | --- |
| Write to a designer | Open letter with prompts beside a live draft and quote details | Short prompts above a folded letter | Type the memory and see a message to copy |
| Try a sample gift | A sketchbook pairs a sender’s thought with a working miniature gift | A single leaf with compact reference art above the gift | Open the front door and find a personal birthday memory |

The letter helps with wording and needs fewer images. It adds typing, extra focus stops and ambiguity about what survives sign-in or goes to WhatsApp. The sketchbook shows the value of a custom interaction, keeps private details out of the public page and lets visitors skip the examples. It costs more in art and layout work. Reconsider it if people mistake the tabs for mandatory order choices or lose the request button on a small screen.

## What to check

A guest can open a free request immediately or after exploring examples with touch or keyboard. Switching examples resets the small gift. No example text goes into the order. Signing in returns to the terms. A failed save should offer retry without opening WhatsApp. A saved request should resume with the same reference after closing. The quote, revisions and deadline are agreed with the designer. The page makes no delivery promise.

## Earlier sketchbook review

The desktop spread becomes a top-bound page below 761 CSS pixels. The first review found the sample label disappeared on phones and an arrow pointed to the corner of the paper. The sample label now stays on the page and the desktop cue points to the examples. The controls wrap at enlarged text sizes. The friendship photograph has its own crop so the other drawings stay out of the frame.

The door lights up, a ticket rises from the suitcase and a slip lifts from the jar. Switching examples interrupts the reveal. Reduced motion shows the result immediately. The first failed-save render showed a blank ticket alongside the error. That state now has a distinct paused-ticket icon, one message and the retry action.

Checked the local build with 48 Chromium cases covering the page, store entry and return, sign-in, consent, slow and failed saves, retry, recovery, keyboard interaction and the WhatsApp link. Local test fixtures intercepted authentication, ticket creation and WhatsApp. The shared server on port 5173 had sign-in disabled, so checks used a separate configured preview. No real request or message was sent.

Reviewed both sides of the 760/761 px breakpoint, 320 px to 1536 px layouts, landscape, reduced motion and text up to 200%. On a 390 px emulated phone the book kept the same position and dimensions when delayed artwork loaded. Mobile checks used Chromium emulation. Physical devices, screen readers and live services remain unverified.

## Artwork

The built-in ImageGen tool used the [owner’s original illustration](../../public/images/forever-link-couple.jpeg) and [four homepage drawings](../../public/assets/story/gift-steps.webp) as style references. The stories and messages are fictional samples. No customer material was used. Original generated PNGs were kept in the local generation history and encoded into square 1254 px WebP sheets for the site. [CustomSketchbook.tsx](../../app/components/CustomSketchbook.tsx) frames each drawing independently. All type, controls, page edges, binding and motions are live interface elements.

| Sheet | Top row | Bottom row | Generated source |
| --- | --- | --- | --- |
| [Gift objects](../../public/assets/custom/sketchbook-gifts.webp) | House, suitcase | Note jar, designer | `exec-0f119e49-58c1-4066-bf17-ca7ac944d2dd.png` |
| [Personal memories](../../public/assets/custom/sketchbook-memories.webp) | Sisters, first trip | Best friends, drawing tools | `exec-5c926a30-f058-4eff-98d3-7dd6e030da24.png` |
| [Opened gifts](../../public/assets/custom/sketchbook-surprises.webp) | Storybook, train | Odd socks, bicycle | `exec-9bcb1f7b-dcd1-4227-b4ca-e73446836c98.png` |

### Gift objects prompt

> Create the next four brand drawings to pair with the two reference images. Reinterpret the second reference sheet with FOUR ENTIRELY NEW SCENES for an Indian digital gift designer's sketchbook. Keep exactly the illustration medium of both references, on pure solid white #ffffff, square canvas divided invisibly into 2 by 2 equal quadrants. No grid lines, no printed letters or numbers anywhere. Each artwork individually centered, isolated entirely inside its own quadrant with clean empty white margins on every side including the external edges and midline, use 85 percent of each quadrant, clearly visible and strong in small sizes. Each features one cohesive subject, a slightly wider than tall vignette.
> Top left: Enchanting childhood family house somewhere in South India in a straight-on front view. A modest cosy two-storey mango yellow house with terracotta pink tiled sloping roofs, central arched dark green door, two green shuttered upper windows, a small iron balcony, potted plants and rich pink bougainvillea growing along the left wall, little steps out front, loose pencil hatching as grounding. Distinct inviting silhouette like a house you remember. No fences or other scenery.
> Top right: a charming closed honey brown vintage travel suitcase slightly tilted in three-quarter view, handle, two leather straps and brass clasps, colourful holiday souvenir stickers of mountains and setting sun and a small red heart, ticket stubs peeking out.
> Bottom left: a big clear squat round glass jar with a cork top and raspberry pink bow tied around the neck, full of individually folded colourful scraps of pink, yellow, lavender and green paper to pick out, little hearts on two of them.
> Bottom right: smiling young Indian woman designer with black wavy shoulder length hair in a loose bun, round black glasses, small golden earrings, sage blouse, leaning over her drawing desk. In three quarter profile drawing a little red heart on her tablet with a white stylus in right hand. Pen pot of coloured pencils on the side, a few paper sketches. No drinks.
> Apply the references' actual handmade Indian storybook character: lively imperfect fine black ink contours, flat vibrant fills with vigorous coloured pencil and wax crayon streaks, white tooth showing through scratched pigment. Mostly warm rose, mango, sage, cream, vermilion, black. Avoid 3D, digital shading, watercolour washes, vector art, shadows, borders and background scenes. No extra characters.

### Personal memories prompt

> Reinterpret the second reference sheet as FOUR NEW DRAWINGS OF MEMORIES. Exactly its warm Indian storybook personality and visual language, and the first image's coloured pencil artwork for style. Use only pure solid WHITE ground #FFFFFF edge to edge, no visible grid, plain square canvas in two rows two columns with four separate vignettes. Each vignette floats centered in its own equal quadrant, with at least 8 percent completely blank white margins on all sides including edges and central gutters. No letters, words, graphic frames, captions, photographs, panels or background pattern. Vivid intimate cropped waist-up compositions, each vignette a little wider than tall, isolated silhouettes. Each has just enough context to tell a story.
> TOP LEFT: childhood memory of two young Indian sisters with black hair as little girls, wearing comfy pyjamas in matching stripes, giggling, peeking out from under a makeshift tent made from a pink blanket draped over both of them like a secret fort, reading a colourful open storybook on pillows together, one holding a small lit yellow flashlight pointing down on the book, a few little gold star doodles.
> TOP RIGHT: The same curly haired Indian man and young woman with a low black bun as the reference but this time wearing travel clothes, sitting in an old Indian train, as seen from outside through the wide open window of a teal blue train carriage. Couple is leaning out a bit together resting folded arms on the train window sill, a breeze blows her pink scarf to the right, his off-white kurta, their faces turned to each other smiling. Draw only the open window and short rough pencil strokes around it suggesting blue train sides. Romantic.
> BOTTOM LEFT: Two Indian young adult women lifelong best friends hugging each other tightly and laughing, one has short wavy black hair and wears a golden yellow top with small white daisies, the other wears a soft green kurta and has a long thick black braid over her shoulder. Little pink emphasis hearts.
> BOTTOM RIGHT: Still life of the artist's tools, a few long coloured pencils on a diagonal in rose, mango and dark green, a small pencil sharpener, a roll of patterned pink washi tape, a couple of curled pencil shavings. No characters here.
> Exactly the references' imperfect ink with visible toothy coloured pencil and crayon texture, off-register strokes, bold flat warm peach skin, loose confident thin black contours, black wax hair with white scratches in it, tiny simple closed-eye expressions, lush rose pink, sage green, sunset gold, slightly vintage. No watercolour, no pastel haze, no digital gradients, no photorealism, no anime, no tea/drink, no other objects.

### Opened gifts prompt

> Replace the second reference sheet's four drawings with FOUR brand new small objects and scenes. These are story surprises inside a digital gift. Keep the exact illustration media, charm, and palette of the references. White #ffffff background. Square canvas, clean 2x2 invisible grid, each drawing separately centered and fully isolated inside its quadrant with wide completely blank white margins. Each vignette should be WIDE horizontal (roughly 1.6 times wider than tall). No frames, no foreground people, no words, no letters, no numbers. Draw with authentic crayon or coloured pencil, visible texture, loose thin slightly uneven black ink contours, confident flat areas of warm colour with bits of white paper showing through. Bright rose, leafy green, gold, touches of mauve. No watercolors, gradients, digital gloss, sticker outlines or cast shadows.
> TOP LEFT: A magical open childhood picture book lying flat on striped bed covers with a single old yellow flashlight shining across it. A fairytale pink palace, a little blue elephant, crescent moon and several golden stars rise up from the spread like a pop-up story. Whimsical and nostalgic.
> TOP RIGHT: A little blue old Indian mountain passenger train on a beautiful curving arched stone bridge passing through lush green hills. Coral sun rising in the valley, a few warm rays. A vignette with pencil strokes fading to white at the ragged edges.
> BOTTOM LEFT: A hand-drawn pair of silly mismatched embroidered cream socks, one has a tiny red heart at the heel and tiny pink hearts pattern, the other sunflower yellow with white daisies. Laid out as a playful pair, a couple of tiny hearts around. Empty socks, no feet.
> BOTTOM RIGHT: A bright red bicycle with a small woven basket overflowing with pink flowers and a tiny baguette, two tiny golden emphasis strokes by the bell, no one riding. Draw every object from scratch in the same flat ink and wax crayon medium as the uploaded Indian brand art.
