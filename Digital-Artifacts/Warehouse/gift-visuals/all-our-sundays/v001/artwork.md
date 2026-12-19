# All Our Sundays · v001

[Six designs](exports/review/overview.jpg) · [Delivery ZIP](all-our-sundays-v001.zip) · [PNG masters](masters/) · [Export checks](exports/review/checks.json)

The closed emerald album lets a buyer recognise the gift at thumbnail size. A wider spread gives the page curl enough room to show what the recipient does. The café daisy, gold tooling and little heart on a white print tie the six views together. The cover keeps only the public title. The private ending stays inside the album.

## Source and method

The references come from [the local gift](../../../../../Artifacts%20creation/All%20Our%20Sundays/), including `README.md`, `ARTWORK.md`, `config.js`, `paper.js`, `album.js`, `preview.jpg` and the fictional sample in `All-Our-Sundays.html`. The built-in image generator created six individual PNGs and one framing revision for social. The pictures reinterpret the fictional sample. No customer material was used.

## Suggested alt text

| File | Description |
|---|---|
| [Product](exports/product.webp) | All Our Sundays, a green cloth album with a laughing couple’s portrait framed by gold daisies. |
| [Store ticket](exports/ticket.webp) | A page turns between photos of two coffees and a couple sharing a red umbrella. |
| [Favicon](exports/favicon.png) | Green album with a white daisy and gold bookmark. |
| [Blank QR card](exports/qr-blank.png) | Gold flowers and a white daisy frame an empty ivory square on green cloth. |
| [Email](exports/email.jpg) | A white-bordered snapshot of a couple laughing with their noses touching. |
| [Social](exports/social.png) | A photo of a couple walking along the shore at sunset lifts above an open album. |

Use empty alt text where a thumbnail repeats the adjacent title. For a live QR, supply an accessible alternative link for the same eligible order.

## Verification

- Walked through the fictional album offline in Chromium at 390 × 844 with touch emulation, including a swipe, photo enlargement, Favourite, sound toggle, invitation, final page and replay. No physical phone or live delivery test.
- Ran the gift-visuals export helper with ink `07362D`, paper `FCF4E7` and centre (627, 627). The [layout](exports/qr-layout.json) reserves a flat 624 px square for a 448 px symbol. Two synthetic .invalid links decoded at 1254 px and 480 px JPEG. Only the blank card and layout ship in the ZIP alongside the other exports. Keep all proofs in review.
- Inspected all outputs and checked [light and dark tabs](exports/review/tabs.png) at 16, 32 and 48 px and [small views](exports/review/small.png) with email at 80 and 96 px, product at 80 px and a square social crop. After independent review, increased the social print’s upper clearance from about 4 to 90 px at delivery size, then repeated export and crop checks. The remaining five designs were byte-identical after export.

## Generation prompts

### Product

1. preview.jpg
2. assets/photos/cafe-3.webp
3. assets/photos/trip-3.webp
4. assets/photos/home-3.webp

Create a square 1536 × 1536 high-end editorial product photograph, full bleed. Adapt the exact dark bottle-green clothbound album in reference 1, with the fictional adult couple's happy candid selfie from reference 2 in its arched window. Show this whole album large and unmistakable on the same warm oak café table. Preserve the original portrait proportions, bound ridge on left, fine linen grain, thin foiled border, twin gold botanical daisy sprigs, tiny stars, ivory page edges and a short ochre fishtail ribbon peeking out. Directly overhead, book tilted about six degrees anticlockwise, fills about 85% of height including ribbon. The ONLY words anywhere are the perfectly legible gold foil book title “All Our” on the first line and “Sundays” in large graceful italic serif on the second, with a tiny gold heart and fine rule below. Completely omit all personal inscriptions, no byline. To either side, partly cropped by image edges, just two small white-bordered loose prints as in reference 1 using reference 3 (sunset walk) and 4 (kitchen dance), a small red outline heart on each white margin. At the far upper left a few real white daisies and at top right a glimpse of fluted cappuccino saucer. Warm slanting morning light, soft moving-leaf shadows on wood, sharp details on book and luminous laughing faces. Uncluttered, tactile, candid, premium. No other text, labels, hands outside photos, UI, logos, or watermarks.

### Ticket

1. masters/product.png
2. sample page-turn capture
3. assets/photos/cafe-4.webp
4. assets/photos/cafe-1.webp

Make one wide 1.85:1 full-bleed editorial photograph. Reference 1 is the material and lighting reference, the same dark emerald cloth album now lying OPEN on its golden oak café table. Reference 2 demonstrates the real album page being turned. Use 3 and 4 as the actual two photographic inserts. Capture a turning page mid-sweep in the centre gutter, curling up gently like a sail, rising out of the book with a very natural soft shadow. A large white-edged print on the flat right cream page shows the couple under the red umbrella in the rain from image 3. On the left page glimpse a tilted white-bordered photograph of the two coffees and daisy from image 4, partly overlapped by the rising page. A tiny strip of translucent butter tape secures each photo, one subtle little hand-drawn red heart beneath the umbrella print. Emphasize the arc of turning paper and the vivid red umbrella. Camera from above and slightly in front so we clearly see the layered cream fore-edges and slim emerald cloth boards. Amber ribbon bookmark peeks out bottom right. Full book comfortably centred within 76% of image width, ample wood around it, a few real daisies entering at left and a small part of a fluted cappuccino cup upper right. Dappled Sunday sunshine and crisp paper details. No text or numbers of any kind, no hands, no UI, no signs, no outside frame.

### Favicon

1. masters/product.png

Design a single compact favicon on a genuinely transparent background, square high resolution PNG. Distill the album from reference 1 into a clear bold near-square emerald green cloth book silhouette with slightly rounded corners, left spine, a thick ivory page edge across the bottom and tiny gold fishtail bookmark hanging beneath on the right. Straight frontal view, no rotation. Centre ONE very large simple flat white daisy on the dark green cover, with eight rounded separate white petals and a rich yellow-gold circular centre. Make the flower fill most of the cover and read at 16 pixels. Strong clean graphic shapes, just a hint of gold foil light, minimal depth. Tight framing, icon fills 94% of canvas. Transparent outside contour, no drop shadow. No lettering, typography, photos, border ornaments, thin lines, other objects, table, or scenery.

### Qr

1. masters/product.png

Create a square 1536x1536 photorealistic keepsake design. Adapt the book cover in image 1 so the entire image from edge to edge is the emerald green woven linen front cover, shot perfectly perpendicular with straight sides. No surrounding scene, no tilt, no perspective. Reuse the fine double gold foil perimeter rule, corner daisies, tiny diamond glints and the two gold botanical daisy sprigs of the original. In the precise centre place a completely BLANK, smooth, very pale ivory SQUARE inset occupying 55% of canvas width and height, surrounded by a narrow green gap and fine double gold foil square rule. Every edge straight, level and parallel to the image. This open square is utterly empty and flat in tone with NO shadows or texture inside. All decoration well OUTSIDE the blank inset, confined to the outer green margins. Centre a white pressed daisy with a warm yellow heart above the inset, one symmetrical golden daisy branch on either side in the green margins, and a single small gold heart between two short rules below it. Tasteful, restrained. Real cloth texture and softly glinting hot-stamped botanical foil with warm light grazing from upper left. Omit the cover photo, all text, all letters, all numbers, all codes, patterns inside the ivory field, stamps, and logos.

### Email

1. masters/product.png
2. assets/photos/hills-4.webp

Create one high resolution square 1536x1536 intimate photographic detail for a tiny email thumbnail. Adapt the loose white-bordered print motif from image 1, using image 2 as the sole photo. A single square candid snapshot of this exact happy fictional Indian adult couple in the hills, eyes closed, laughing with noses touching, his navy jumper and her pink jumper, backlit hair. Their two faces together make one large focal point at centre. The print lies at a small clockwise angle on the same dark emerald linen book cloth seen very close up. Fill almost the entire square canvas with the one print, crisp white border visible all round and a slightly deeper white margin below with just one small simple red hand-drawn outline heart, like the side prints of image 1. A soft genuine contact shadow gives depth. Clean dark emerald background in the corners. Warm natural light. Keep it extremely simple to read at 80px. No additional photographs, no table, no other props or decorations, no text of any kind, no typography, no branding.

### Social

1. masters/product.png
2. assets/photos/trip-3.webp
3. sample lifted-print capture

Make a cinematic wide landscape 1.91:1 photograph for a social link preview. Reinterpret the moment when a favourite photo is lifted to look closer. Reference 1 sets the emerald album materials, golden oak café table and sunshine. Reference 2 is the actual photograph to feature, reference 3 shows how a print lifts in the digital album. A single large near-square white-bordered photo, rotated slightly counterclockwise, rises just above an open cream paper album and casts a soft directional shadow on its pages. It is the entire focal point, centred, almost parallel to the camera, filling roughly 80 percent of frame HEIGHT. Keep all corners of the print inside the frame. It shows exactly the tender couple from behind holding hands walking on wet sand in Goa from image 2 with her coral dress, his white shirt, their reflections and glowing orange sun over the sea. One tiny outline red heart on the white bottom margin. Exquisite luminous editorial film look. Shoot from a low oblique angle across the table, distinct layers of shallow focus, sharp foreground photograph, out-of-focus creamy book pages and dark emerald binding below, distant blurred daisies to the left and one fluted cup of coffee at right, bokeh of a leafy sunlit café in the background. The golden hour inside the photo echoes the warm light on the table. Make it feel like a treasured memory. No other prominent images, no hands holding the print, no text anywhere, no interface, no lettering, no watermark, no magical particles.

### Social framing revision

1. first social render

Edit this cinematic wide photograph to give the central print more breathing room, preserving its intimate feel. Keep the same landscape 1.91:1 frame, same café angle, open green bound book, daisies, cappuccino, lovely amber light and soft background. Scale down the entire central white-bordered beach print by about 17 percent and place it slightly lower, still clearly lifted above the pages, with its highest corner a full 10 to 12 percent of the canvas height below the top edge. Leave a similar margin below it. Keep the exact couple walking hand in hand at sunset, photo contents, tilt, soft contact shadow and small red outline heart intact. No lettering, additional objects, graphics or watermarks.

