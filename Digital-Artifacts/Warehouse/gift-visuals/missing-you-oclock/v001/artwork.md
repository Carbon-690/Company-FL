# Missing You O’Clock · v001

The sender keeps making room for someone throughout the day. Breakfast won the cover over the hilltop scene because the pouring gesture and second cup still read at 80 px. The paper plane from the opening works as a tiny silhouette and leads the eye across the keepsake. The final letter and reunion stay private.

## Sources and method

The references below are captured illustrations from the fictional sample in `Artifacts creation/Missing You O’Clock/Missing-You-OClock.html`. See the same folder’s `ARTWORK.md`, `illustrations.js`, `config.js`, `script.js` and `README.md`. The current SVG bears guide the art. The earlier painted scenes are retired.

Six separate built-in ImageGen requests produced the full-size PNGs in [masters](masters/). The gift-visuals export helper used ImageMagick to crop, resize and encode [the delivery files](exports/). The QR panel center is (627, 601) to match the illustrated inset. Use [the blank](exports/qr-blank.png) with [its layout](exports/qr-layout.json). Only the review folder contains test codes.

## Suggested alt text

| File | Description |
| --- | --- |
| product.webp | A bear in a red scarf pours tea into a second cup beside its own. |
| ticket.webp | A little bear saves a seat on a bench as the sun sets over the rooftops. |
| favicon.png | A folded paper plane with a red heart on its wing. |
| qr-blank.png | A paper plane flies over a hill where a bear sits beside the blank square. |
| email.jpg | The bear closes its eyes and hums along in orange headphones. |
| social.png | Under a crescent moon, the bear holds a jar of four glowing fireflies. |

Use empty alt text for purely decorative repeats. Give a working gift link an accessible name describing what it opens.

## Checks

- Walked through the offline sample at 390 × 844 in Chromium touch emulation, from the opening through the letter and replay. No physical Android test.
- Inspected [the overview](exports/review/overview.jpg), individual exports and [small previews](exports/review/small.png). The strip shows 16 and 32 px icons on light and dark, 80 and 96 px email, 80 px cover, 180 px ticket and a 96 px square social crop. The plane is the primary 16 px cue. The heart is clearer at 32 px.
- [Format and QR checks](exports/review/checks.json) passed. The ICO includes 16, 32 and 48 px. The 624 px reserve is solid #FDF5E0 with space for a 448 px symbol in #482B25. Both synthetic .invalid links decoded at 1254 px and in 480 px JPEGs. No live links, eligibility changes, uploads or deployments.

## Final prompts and reference order

### product.png

1. 9:04 am pour
2. opening hill

> Use case: illustration-story. Create a finished square 1:1 full bleed 1536 × 1536 picture-book cover illustration with NO lettering. Recompose image 1, the actual breakfast scene, for a square at thumbnail size. Image 2 is character and paper style reference only. Same one ivory little bear in a short coral red scarf, enormous round slightly flattened head, two round peach inner ears and tiny two-point tuft, brown oval eyes with pinprick highlights, tiny brown nose and w mouth, peach oval cheeks with three blush strokes each. At the warm wooden breakfast table, this bear thoughtfully pours the second cup for someone absent. Make bear's face large on upper left, slight tilt and gaze toward the pouring. Its small paw grips the visible handle of a round cream teapot with orange lid, two orange stripes and three tiny coral hearts. Tilt pot right, high on right side, a continuous slender amber-brown stream falling from spout into the blue cup. Two distinct large cups on cream saucers across foreground, full steaming coral cup at left, blue cup being filled at right, one ivory heart on each. All cups and pot fully inside frame. Sunlit buttercream wall, soft blue morning window, pale sun and hint of green hills behind, small plant to right. Match exact graphic language of reference, simple geometric shapes, bold round cocoa outlines, gentle gradients and subtle paper grain. Cozy, quiet and uncluttered. No extra characters, clothing, foods, faces on objects, letters, text, logos, UI, borders, watermarks or frames.

### ticket.png

1. 6:42 pm bench before the tap
2. masters/product.png

> Use case: illustration-story. Recompose reference 1 artwork as one full-bleed panoramic 1.85:1 landscape illustration for the wide shop slot. Image 2 is the same character's face and linework reference only. A seat saved at sunset. The little cream bear with red coral scarf sits alone on the left half of a honey brown wooden slatted bench, front view, feet facing us, head tilted a touch toward the visibly EMPTY second seat to its right. Its peach pads, little two point tuft, oval eyes, peach cheeks with three small lines, tiny smile and huge head must match the references. Large single pale yellow sun low on right above quiet indigo rooftops with amber windows, a pair of tiny bird strokes, soft cream clouds, peach to dusty pink sky, one curved street lamp glowing on the left. Low row of tiny daisies. Keep the glowing tap indicator OFF the seat. Center the bench and bear well in from edges, leave 10% quiet space above lamp and below seat feet to allow trim. Bold smooth dark cocoa outlines, flat simplified cutout shapes with very gentle gradients and fine tooth of paper as in references. No text, typography, heart, icons, glow dots on bench, UI, borders, other characters, mugs, logos or watermark.

### favicon.png

1. opening hill

> Use case: logo-brand. Extract and re-illustrate ONLY the folded paper airplane with a coral heart from the upper right of the reference as a bold tiny website icon, square PNG with genuinely transparent background. One simple ivory paper dart, flying diagonally up and right, exactly the shape from the reference. Make the silhouette compact and tall to fill a square. A very thick smooth rounded dark chocolate brown outer contour, two bold chocolate folds, a golden tan inner fold. A single prominent solid coral red heart on the big ivory near wing. Simple flat fills, no shading or texture, no highlights. Should read clearly at 16 by 16. Center and enlarge it to fill 92% of square with small clear margins, fully intact nose and tail. NO dotted path, bear, scenery, sky, background, border tile, glow, white sticker edge, shadow, text, or watermark.

### qr.png

1. opening hill
2. masters/product.png

> Use case: illustration-story. Adapt the hilltop opening in reference 1 as one square 1:1 full-bleed 1536 × 1536 keepsake card illustration. Image 2 is bear style reference only. Most important: design the scene AROUND a completely blank pale warm ivory square centered on the canvas, 54 percent of total canvas width AND height. Square is straight, level, flat, single color #FFF9E9, with a fine warm cocoa keyline and subtly rounded corners. Nothing may intrude over this square, it must be entirely blank. NO code, no pattern, no writing. Use only the broad illustrated outer margins for storytelling. A single folded ivory paper airplane with a small coral heart near the upper right flies across the TOP strip of soft aqua sky. A looping dashed brown trail curls along the top to the left. A few simple cream clouds, tiny birds, yellow sun. Rolling sage green hills and toy village houses along the sides below the clouds. Along the BOTTOM edge a grassy meadow with small white daisies and orange flowers. At lower LEFT place a single small seated cream bear in a coral scarf looking up toward plane, head and ears to LEFT of blank area, peach feet fully visible. Keep its face and red scarf exactly like the reference, dark brown eyes, tiny smile, round blush. Flat storybook shapes, cocoa outlines, subtle paper grain. Simple clean and airy like original art. No words, no QR, no lettering, no buttons, no other characters, no teapot or cups, no mockup perspective or background outside the art.

### email.png

1. 10:47 pm record player
2. masters/product.png

> Use case: illustration-story. Recompose reference 1 into an extremely readable, simple square 1:1 full-bleed 1536 × 1536 portrait for a tiny email thumbnail. Image 2 for the exact facial proportions and coral scarf only. Zoom in to the ivory bear listening to its favorite song, just its oversized face and red scarf. Both eyes closed in soft arcs, tiny brown nose and tiny o-shaped mouth humming contentedly, salmon blush ovals with three little lines each, two tiny round peach inner ears and two point tuft. Gentle head tilt. Warm orange over-ear headphones with coral pads and dark cocoa outlines, as reference 1, both ear pads and whole headband safely within the frame. Quiet dark indigo paper background, a SINGLE small gold musical eighth note beside upper right of headphones. Bear fills almost entire frame, simple bold round dark cocoa outlines, subtle warm shading and fine paper tooth. Crop below scarf. No turntable, table, moon, scenery or additional elements. No text, no letters, no watermarks or border.

### social.png

1. 7:55 pm jar before release
2. masters/product.png

> Use case: illustration-story. Adapt image 1 into an intimate full bleed cinematic wide 1.9:1 landscape illustration for a message link preview. Image 2 is additional bear identity and paper treatment only. That exact small cream bear in its coral red scarf, on left, hugging the side of the big round transparent teal glass jar with one paw, gazing tenderly into the four warm little lights. Exactly FOUR simple fireflies with luminous golden bellies, tiny dark antennae and two wings each, ALL INSIDE the jar. Small coral ribbon bow on upper right of jar rim just like original. Their honey light kisses the bear’s cheek. Keep bear and jar close together forming ONE cluster in the central 55% of width so a square center crop shows the face AND jar. Same large rounded head with two point tuft, two peach ears, tiny brown oval eyes, peach cheeks with three blush marks each, tiny smiling mouth, paw pads. Starry midnight indigo hillside in muted layers with violet haze, a little yellow crescent on left, tiny warm windows in distant cottages, a few white and peach flowers in grass around the feet. Same simple geometric silhouettes, bold round cocoa outlines, gentle gradients, fine textured paper as original. Leave breathing room around ears and feet. No other characters, no letters, no type, no border, no UI or watermark, no heart or visions, no cups.

