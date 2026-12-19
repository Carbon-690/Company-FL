# Girlfriend Board Exam · v001

17 December 2026 · Local launch artwork for Forever Link

[Review all six](exports/review/overview.jpg) · [Small displays and centre crop](exports/review/small.png) · [Light and dark tabs](exports/review/tabs.png) · [Export checks](exports/review/checks.json)

## Creative direction

She has one tap to pick an answer. He is trying to look serious. A yellow pencil over empty choices tells that story on a small cover. The sealed letter works best in the social preview, where their sideways glances invite the recipient in. The high-five shows what a right answer feels like. All six pieces keep the quiz questions, personal notes and certificate private.

The [local gift](../../../../../Artifacts%20creation/Girlfriend%20Board%20Exam/index.html) supplied the fictional journey, pink grid, ruled notebook and plush characters. See `Readme.md`, `config.js`, `script.js`, `illustrations.js` and `style.css` in that folder. The prompts below list art inputs in order, relative to its `assets/` folder unless marked as a generated image.

## Delivery and suggested alt text

| File | Size | Suggested description |
| --- | --- | --- |
| [Product](exports/product.webp) | 960 × 960 WebP | A kitten in a pink bow pauses over her answer sheet while a tabby in glasses watches. |
| [Store ticket](exports/ticket.webp) | 686 × 373 WebP | Two plush kittens high-five on a spiral notebook. |
| [Favicon](exports/favicon.png) · [ICO](exports/favicon.ico) | 512 PNG and 16, 32, 48 PNG and ICO | Cream kitten with a pink gingham bow. |
| [Blank QR card](exports/qr-blank.png) · [Layout](exports/qr-layout.json) | 1254 × 1254 PNG | Two kittens peek over a blank page on a pink gingham notebook. |
| [Email](exports/email.jpg) | 288 × 288 JPEG | A tabby examiner holds a pencil and a tiny notepad. |
| [Social](exports/social.png) | 1200 × 630 PNG | Two kittens exchange a sly glance over a heart-sealed exam envelope. |

Use empty alt text when the adjacent title already describes a purely decorative image. For an issued card, give the scan action an accessible link to the same gift.

## Production and checks

- Generated with the built-in OpenAI image tool using local illustration references. Original selected PNGs are in [masters](masters/). Square sources are 1254 px. Ticket and social sources are 1711 × 919 and 1728 × 910. The social revision keeps both ears, the bow and heart seal inside a square crop.
- Played the bundled eight-question sample in Chromium touch emulation at 390 × 844, including both outcomes, resume, download and retest. Also inspected the opening at 320, 412 and 1536 px widths. No physical phone or hosted preview was tested.
- Checked the exported images individually and together, including the 72 px product thumbnail, 80 and 96 px email views, a 144 px square social crop and transparent 16, 32 and 48 px icons on light and dark backgrounds.
- Exported via `node ~/.codex/skills/gift-visuals/scripts/export.mjs PACK --center 625,666 --paper FDFAF6 --ink 432330`. The centre follows the stitched panel below the paws. The 624 px reserved square is a single flat colour. The symbol allowance is 448 px.
- **Use the blank card and layout together.** The two disposable `.invalid` proofs in `exports/review/` decoded exactly at 1254 px and as 480 px JPEGs. The overview also contains a test code. Keep the entire review folder out of delivery. Actual codes belong to the delivery service.

## Generation prompts

<details>
<summary>Product</summary>

Inputs in order — `exam/1-question.webp`, `cover.webp`, `exam/7-question.webp`. Opaque background.

```text
Use case: illustration-story. One full-bleed SQUARE 1:1 high-resolution 1536 × 1536 product cover illustration. No typography.
Art direction: Recreate the precise handmade plush kittens in the supplied local artwork as a new, exquisitely tactile miniature still life. Image 1 is the action and exact character design, image 2 shows their fur, soft round proportions and pink fabric, image 3 shows her small pencil grip. Preserve their identities. The instant before she picks her answer. The ivory kitten on the right in her oversized pink-and-white gingham bow on her rightmost ear is concentrating, tilting her head into her sweetheart, smiling with a tiny embroidered mouth, holding ONE sunny yellow wooden pencil in her inner round paw. The sharpened lead hovers just above a little ivory exam paper with three neat empty pink answer circles down one side, each next to a short stitched horizontal line. The ginger tabby on the left in thin dark round eyeglasses leans close, giving her a fond sideways glance beneath gently mock-serious stitched brows. Their heads touch. Light pink blush, black bead eyes with catchlights, tiny brown embroidered whiskers, round short paws and rosy toe beans, just like reference 1. A single small puffy red felt heart hovers in the gap above their heads.
Frame both kittens large and close as a compact triangle with the pencil tip and paper clearly visible in the lower centre. Both heads at the same height, full ears, bow, feet and paper inside the frame with small breathing room. They sit together on an open ivory ruled spiral notebook with a pink cover edge and a few rose-gold wire loops along the left. Beyond it a soft strawberry-pink desktop with faint cream square grid like the actual gift. Warm diffuse daylight from the upper left, short contact shadows, visible fine short velour fibres, crisp gingham weave and needlework. Rich pink and cream, apricot tabby stripes. So simple the action reads even at thumbnail size. No humans, fingers, clothing, extra objects, lettering, numbers, scores, writing, marks in circles, UI, frames, collage, logos or watermark.
```

</details>

<details>
<summary>Store ticket</summary>

Inputs in order — `exam/1-hug.webp`, `generated product master`. Opaque background.

```text
Use case: illustration-story. One wide 1.86:1 landscape illustration, full-bleed for a gift shop illustration slot, 1728 × 928. The quick high-five when she gets a question right! Use reference 1 for the exact gesture and expressions and reference 2 for tactile style, world, proportions and light. Two small, very round plush kittens sitting with their feet out on the ruled cream pages of a little pink notebook. Ginger tabby on left in dark round glasses, ivory kitten with a large pink gingham bow over her outer ear on right. Turned inward with eyes joyfully squeezed closed, tiny embroidered whiskers and open laughing mouths. Their two inner front paws just meet high in the centre between them, a clearly readable high-five, three small golden felt accent dashes above where they touch just as in reference 1. Rosy embroidered pink paw pads facing us on the hind feet. A short yellow pencil with pink eraser rests on the page off to the left, pointing toward the pair. Background is a clean warm blush pink graph-paper desktop, softly out of focus. Low front camera angle, warm cream light, visible plush nap, soft contact shadows, lightly tilted notebook. Horizontal staging with the kittens close together centred within the middle 65 percent of the width, real space either side, keep whole ears, feet and dashes comfortably inside the inner 82 percent of the height. The notebook can bleed off the sides. No extra accessories, no floating hearts, no other props, no people, no fingers, no writing, no words, no letters, no numbers, no confetti, no frame, no ticket design, no UI, no watermark.
```

</details>

<details>
<summary>Favicon</summary>

Inputs in order — `exam/2-question.webp`, `generated product master`. Transparent background.

```text
Use case: logo-brand. Create a single isolated app favicon on true transparent background in a 1:1 square at high resolution. Only the FACE of the ivory plush kitten, the one with a pink gingham bow in both references. Match her exact wide rounded cheeks, tiny triangular ears with rose pink centres and big dark chocolate bead eyes. One vivid deep-rose and pale pink gingham fabric bow perched over the ear on the viewer's right. Face straight toward us, friendly smile. Simplify the embroidered brown nose and W smile and two rosy cheeks into bold shapes for readability at 16 pixels. Two short thick stitched whiskers per cheek. Front-facing, no tilt, no body. Like a puffy felt appliqué: fine soft felt texture and a distinct smooth dark cocoa stitched piping around the outside of her entire head and bow silhouette to contrast on white. Large simple checks in bow. Balance the icon to almost fill the square, 4 percent transparent margin on all sides. No edge cropping. No other objects at all. No paper, notebook, heart, pencil, question mark, second kitten, body, paws, words, letters, drop shadow, enclosing badge, backdrop, square tile or checkerboard. Real transparent alpha outside the shaped silhouette.
```

</details>

<details>
<summary>Blank QR card</summary>

Inputs in order — `generated product master`, `cover.webp`, `pencil.webp`. Opaque background.

```text
Use case: illustration-story. A single premium SQUARE 1:1 keepsake stationery illustration, full bleed, 1536 x 1536, strict straight-on flat lay with no rotation or perspective. Inspired by the plush board exam kittens and notebook in reference 1. Reference 2 supplies the pink heart-sealed envelope, reference 3 the pink pencil.
Critical layout: the main object is one perfectly straight, completely blank, smooth, unlined warm white square of paper in the exact centre, with thin pink stitchwork around its far outer edge. It spans 58 percent of both canvas dimensions. Keep the central 54 percent of the entire canvas absolutely empty, uniform near-white, no shadows, no objects, clean all the way to the corners of the square. Leave that space for later printing. No writing, symbols, patterns or graphics in the white space.
Surrounding design: a square pink gingham fabric-covered exam notebook seen from directly overhead. Rose-gold wire binding loops down the far left edge. The central plain white paper is mounted square to this pink cloth notebook. Two small plush kitten heads huddled cheek to cheek peek over the TOP edge of the paper with their tiny front paws resting along its very top seam. Both faces completely in the TOP FIFTH of the canvas, each head only one fifth of the canvas wide. On left the orange tabby with round dark glasses, on right the ivory plush kitten with a pink gingham ear bow. Friendly embroidered smiles and black bead eyes. At the very bottom, tucked in the pink margin below the paper, a miniature closed stitched pink envelope with a red heart seal sitting slightly askew to the left and a short slim pink pencil with gold ferrule lying near horizontally to the right. Keep both objects wholly inside the lower margin. Just these elements. Gentle natural daylight, soft shadows on pink gingham only, realistic stitching, exquisite miniature textiles. Soft blush pink, berry, apricot and cream. Simple, balanced and tactile. Keep all extremities fully in frame. No text, no watermarks, no numbers, no marks, no placeholder symbols, no codes, no logos, no other decorations.
```

</details>

<details>
<summary>Email</summary>

Inputs in order — `examiner.webp`, `generated product master`. Opaque background.

```text
Use case: illustration-story. One square 1:1 full-bleed email thumbnail image at high resolution. A portrait of the mock-serious ginger kitten who wrote the exam, alone, looking straight into camera. Match image 1 closely including the expression, glasses, and props, with image 2 as the plush material, colour and lighting reference. Tight head-and-paws bust shot, face taking most of the frame. A tiny apricot tabby soft toy with three dark caramel forehead stripes, little pink ear centres, shiny black bead eyes behind bold round dark wire glasses, a little mischievous embroidered smile, rosy cheek blush and determined arched eyebrows. He is holding a short upright sharpened yellow pencil beside his cheek in his paw on the left and a tiny blank ivory top-bound spiral pad in his paw on the right. Keep the two props simple, held low, the focal point is the expression behind the glasses. Leave a little space around the full head and both ears, crop the body at the lower edge. Plain soft strawberry pink background. Fluffy short velour pile and clean stitched details with soft daylight from upper left. Very clear at 80 pixels. No clothing, no bow, no other kitten, no additional objects, no writing of any kind, no border, no logo, no watermark.
```

</details>

<details>
<summary>Social · original scene</summary>

Inputs in order — `exam/3-question.webp`, `cover.webp`, `generated product master`. Opaque background.

```text
Use case: illustration-story. Create one full bleed 1.9:1 WIDE cinematic 1792 x 944 social sharing picture. A whispered joke between two handmade plush kittens. Reference 1 is the precise sly interaction and sideways eye expressions to re-stage, reference 2 is the closed envelope and kitten proportions, reference 3 defines the same physical world and textile detail. Close low three-quarter camera, an intimate horizontal still. The tiny orange tabby examiner with round dark glasses on the left hugs a CLOSED pink felt envelope with a brilliant red heart seal to his chest. He turns his shoulder slightly away but looks right, catching his sweetheart trying to peek at his secret. The ivory kitten on the right, pink gingham bow over the viewer-right ear, leans close over his shoulder to sneak a sideways glance at the envelope, with both paws together under her chin. Give them playfully narrowed eyes looking sideways at one another, sly little smiles, the air of sharing a secret. Apricot plush fur, tiny chocolate stitched whiskers, pink blush and bead eyes, soft little paws. Keep both faces nestled close to the very middle, envelope just below them, the two noses and red seal forming a tight triangle. Both faces and the seal should read in a central square crop. A pink gingham desk in a warm shaft of late afternoon light, creamy highlights around their fur, soft rose shadow on the right. Hint of a cream page and rose-gold spiral loops in the out-of-focus lower left foreground, one short yellow exam pencil lying nearby. Backdrop soft unfocused pink, subtle square grid. Let the characters be the story. Frame both ears, bow and envelope comfortably with headroom. More intimate than the full-body exam picture. No hearts floating, no confetti, no extra decorations, no text, letters, numbers, UI, frame, logos, watermark or visible contents of the envelope.
```

</details>

<details>
<summary>Social · wider crop</summary>

Inputs in order — `generated original social scene`. Opaque background.

```text
Use case: precise-object-edit. Edit this exact social picture to widen the framing. Output one WIDE 1.90:1 horizontal landscape image, about 1728 x 912. Pull the camera BACK 25 percent and extend the existing soft pink backdrop and gingham desk in every direction. Scale the ENTIRE arrangement of kittens, notebook and pencil down together to 78 percent of the current size and centre it. Leave a generous strip of empty softly lit pink background above both sets of ears (at least 11 percent of image height), with clear negative space to the left, right and below. Entire heads, including orange ear tip and pink bow, must be inside the image. Make sure both faces, the bold round glasses, gingham bow and full red heart seal are within the central square of this wide image, for a square messaging crop. Keep the left and right edges atmospheric and quiet. Retain the slightly out-of-focus notebook corner and pencil in the lower left. Keep the characters, their precise playful sidelong glances and pose, the pink envelope, material detail, apricot and ivory fur textures and warm directional light exactly as they are. No other changes, no additional objects or decorations, no writing, no letters, no numbers, no UI, no borders or watermark.
```

</details>

<details>
<summary>Social · final foreground</summary>

Inputs in order — `generated wider social scene`. Opaque background.

```text
Use case: precise-object-edit. Correct only the foreground spiral notebook in the lower left corner of this wide scene. It should be a real, continuous, large cream lined paper notebook which extends out of frame to the lower left edge of the image, with the metal loops going all the way to the left edge, a thin pink cover and clearly defined paper edges and shadow. It should not dissolve into the tabletop. The small yellow pencil rests on the paper. Keep the subtle shallow depth of field. Match all other details precisely. Preserve the exact same framing, clear margin above their ears, characters, pose, envelope, textile detail, pink gingham table and warm sunlight. Keep both kitten heads completely in the central square, centered in the wide picture. Full-bleed wide 1.90:1 horizontal landscape, high-resolution. No new objects, no text, no lettering, no numbers or logo.
```

</details>
