# About Forever Link · 14 December 2026

[Page](../../app/routes/about.tsx) · [Styles](../../app/routes/about.module.css) · [Browser tests](../../tests/about-page.spec.ts)

## Direction

| Date | Scope | Status | Evidence | Decision | Check |
| --- | --- | --- | --- | --- | --- |
| 14 Dec 2026 | About Us | Local draft for review | The owner asked for the same visual and interaction language as the first three homepage sections, a distinct layout and meaningful original scenes. | Open on two terraces framing the headline. Tell one illustrated story, name the operator, explain sharing and leave the reader with two paths to a gift. | Check both faces, the first link and the birthday wish on phones, in landscape and with larger text. |

A visitor should be able to describe what Forever Link makes, why a link is useful and who can open one. The central question for review is whether the reader remembers the reason for the service as clearly as the kite.

| Study | Wide | Phone | First action and result |
| --- | --- | --- | --- |
| Letter from Jaipur | A signed letter with a kite in the margin and a disclosure about sharing | Read the letter, then the signature and disclosure | Expand the sharing terms, close them and continue to gifts |
| Across the rooftops | The story sits under the skyline, beside a memory that changes into a birthday greeting | A second composition brings the terraces closer. The illustrated memory follows the short text. | Follow “Our story”, read the birthday wish and return to the roof with the same control |

The letter is less expensive to illustrate. Its opening puts the work of understanding the product on the reader and its stationery overlaps with the existing postcards. The rooftop scene shows distance immediately. Its extra illustrations require reserved space and an alternative when images fail. All company and sharing information is visible in the normal reading order. Motion never advances the story automatically.

The sisters are an imagined example. The [public privacy policy](../../app/legal/privacy-policy.html) identifies the operator, location and gift access rules. The [product rules](../product/site-and-order-rules.md) cover review before payment, buyer delivery, link sharing and custom design. The two waitlists remain informational in the navigation and footer.

## Review

An independent review called for a clearer reason to send a link, a more accurate description of the birthday interaction and an explanation of access with and without a PIN. The copy now explains the idea of unwrapping a gift across distance. “Read her birthday wish” changes the picture and handwritten caption in place. The control returns to the rooftop and retains keyboard focus.

At 844 × 390 the sticky header obscured the top of the birthday picture. The short landscape view fits the drawing and caption together. At 390 × 844 and 200% text size, a longer caption moved the return button. Both captions now share the same space. Missing artwork collapses cleanly, while slow artwork keeps its dimensions. Direct links to the privacy section clear the sticky header. Test the entry from the menu, keyboard and touch, rapid reversals, reduced motion, loading, rotation, Back and both gift routes.

## Artwork

Five WebP files were generated with built-in ImageGen and encoded locally. The style references are the [owner’s couple](../../public/images/forever-link-couple.jpeg) and [gift steps](../../public/assets/story/gift-steps.webp). The original chapter artwork stays on the homepage. The heading, kite in the sky, birds, arrows, wish and controls are live HTML and SVG. Only one version of the skyline loads per viewport.

### Wide skyline

[jaipur-rooftops.webp](../../public/assets/about/jaipur-rooftops.webp) · 2172 × 724 · Couple and gift steps · `exec-8f0107db-272c-4852-ba19-c9e54a765958.png`

<details>
<summary>Generation prompt</summary>

```text
Produce the FINAL single panoramic illustration asset for a picture book. VERY WIDE landscape ratio. Study the illustration style of my references and draw a beautiful new scene in the SAME hand, matching the same adult Indian characters, wax crayon broken black contours, broken waxy grain and little streaks of white through flat coloured pencil areas, rosy skin, lively inky faces. A cinematic open spread across a neighbourhood in Jaipur. Two people separated by distance, messaging from different balconies at golden hour. Pure WHITE #FFFFFF unmarked paper for the whole sky. Full-bleed along bottom and both sides. Composition is VERY IMPORTANT. Far LEFT edge is the upper part of a warm apricot pink house. On its plant-filled open rooftop terrace a prominent waist-up curly black haired young Indian man (reference cream kurta and tiny multicolour printed scarf) facing into the composition to the RIGHT, smiling down at the black phone he holds, resting his elbow on a low parapet. His head is centred at 14% of canvas width. At the far RIGHT edge, facing LEFT across the city, the young Indian woman from the reference, black bun and jasmine, white blouse, flowing pink dupatta, is on a different pale golden rooftop parapet among some glorious magenta bougainvillea and a hanging planter, smiling tenderly, holding her phone against her heart as if hugging a message. Head centred at 86% of canvas width. Both heads at about halfway down canvas, large, with the upper body of each person taking up 35 percent of image height. Parapets near bottom. A few trailing vines and bright geraniums. Tiny pigeon on roof. Between these foreground terraces in the LOWEST 18 percent of the image only, a much paler distant undulating cityscape horizon recedes with atmospheric perspective: a sea of low Indian flat rooftops, rose / ochre havelis, few elegant small Rajasthani chhatri roof domes, and hazy desaturated sage hills, like an artist's pencil travel sketch. Avoid over-detail. Keep a very large empty PURE WHITE SKY at centre between the people above the low skyline right down to 82% of canvas, for me to add typography later. No typography in your image. Absolutely no line, no connection, no kite, no heart, no text, no drawn clouds or sun in empty space, no gradient. The top 30 percent of whole image is left completely white, except a few sprays of flowering branches extending in from upper right side over the woman, far edge only. The edges and bottom have colour, the center remains very open, airy and light. Paper-white background, no beige tint. Delightfully human, tactile, expressive and imperfect like the sample, no airbrush or digital gradients, no watercolor, no 3D, no manga. One exquisite wide drawing.
```

</details>

### Phone skyline

[jaipur-rooftops-mobile.webp](../../public/assets/about/jaipur-rooftops-mobile.webp) · 1254 × 1254 · Wide skyline · `exec-9a5a58e7-e1d4-4d98-a0ca-2c0f573d5b3d.png`

<details>
<summary>Generation prompt</summary>

```text
This is the wide desktop illustration from my picture book website. I need the art-directed phone version of THIS SAME SCENE: redraw this image as a more compact SQUARE 1:1 composition. Bring the two people and their respective balcony scenes in MUCH closer together, preserving their exact likenesses, poses, tender emotions, clothes, colours and wax crayon illustration style from the original. Heads at 21% and 80% of the width, around 49% down from the top, people about 35-40% of the canvas height. They both fit comfortably in the frame, half-length above each parapet holding their phones. Keep the flowers, pigeon, and a little bit of the architectural details around both people. A small piece of the pale pink Indian skyline with a tiny chhatri dome and very light hills is visible between the two at the bottom. This is a full bleed image across bottom and both sides. Leave the upper third as EMPTY pure WHITE #FFFFFF sky and keep the tops of the buildings at the far edges LOW, start below 30% of the canvas. Ensure that the entire upper edge of the illustration is unmarked white. No lettering, text, borders or shadows. The final asset should make the exact same scene work for a phone-sized narrow page.
```

</details>

### Childhood memory

[pink-kite.webp](../../public/assets/about/pink-kite.webp) · 1000 × 914 · Couple and gift steps · `exec-38c64b5e-82e1-423e-b47e-d339823d88ba.png`

<details>
<summary>Generation prompt</summary>

```text
Draw a new standalone editorial illustration on pure WHITE #FFFFFF to accompany a story about two sisters' childhood memory of losing their favourite kite on their rooftop in Jaipur. In the same artist's drawing style and same wax crayon medium as the reference, NOT the same people or poses. TWO joyful Indian sisters as children, about 8 and 11 years old in a candid moment of mischief, laughing with mouths open and heads tipped up towards upper left as the kite escapes. The little girl on the left in a mustard yellow cotton dress with very tiny white flower print and two dark swinging braids with red ribbons reaches up, reaching with her fingers for the end of a snapped string just out of reach. The older sister on right has black hair in a loose ponytail, sea-green striped short-sleeve t-shirt and rolled blue jeans, laughing and holding a wooden reel of pink kite line horizontally with both hands. Their faces are fully visible turned three quarters towards us, very expressive and sweet. Above them to the upper left, one big bright raspberry-pink paper diamond kite with gold patch and two little ribbon bows, black curved bamboo spars, just escaping, tilted and carried by the wind. A little bit of string trails in a loose arc behind the kite. Wide-ish, nearly square shape of overall illustration. Low ochre parapet with terracotta potted flowers on far right and a few broken pencil hatch marks for shadows by the feet, otherwise blank white no background. Balanced beautifully in the middle of the page. IMPORTANT: keep all parts of the drawing fully inside the frame with slim white margins all around, zero cutoff anywhere. The kite and the two children must all be visible in one compact pleasing composition with a strong diagonal. Craft the same simple line economy and lively charming delicate faces as my sample, natural proportions, tousled rough black hair, rosy cheeks, economical dry black crayon strokes with grain, waxy streaky colour areas with white paper glinting through dry pastel, sweet and full of Indian warmth. One single hand-drawn illustration with no additional objects, no lettering, no type, no border, no frame, no stray clutter, no logos, no UI, no hearts, no digitally smooth shapes, no watercolor.
```

</details>

### Birthday wish

[birthday-kite.webp](../../public/assets/about/birthday-kite.webp) · 960 × 960 · Childhood memory and gift steps · `exec-9bbb7ae2-84b5-4bfb-bd0d-55f67b8240a9.png`

<details>
<summary>Generation prompt</summary>

```text
Please illustrate the next single scene in this little picture book. NEW scene: many years later, the older of the two sisters from reference 1 is celebrating her birthday as a 25 year old, holding a phone with a birthday greeting featuring the very same raspberry pink and gold paper kite on the screen. Make it an intimate beautifully framed view over her right shoulder, as she looks down at her phone. We are behind her so we can actually see what she sees on the cream screen, a drawing of that little pink kite, ribbon bows, three little hand drawn celebratory hearts and some tiny golden stars, NO TEXT. In the foreground on the right edge is a partial profile of the woman's smiling cheek, ear with little gold hoop, black swinging ponytail and a bit of her familiar sea-green and white stripe shirt. Simplify and crop her back with a few pencil hatches. She holds the smartphone vertically in her left hand in the middle of the picture, phone screen quite large. At the far left behind the phone on the table: a small round pink birthday cake with two glowing thin yellow candles and a couple of little orange flowers and confetti to give context. Emphasise the phone with the kite on screen. Natural anatomy. The small scene has NO other items or background. The entire drawing is an isolated VIGNETTE on pure white #FFFFFF, centered in nearly square canvas, everything very comfortably within the frame, slim WHITE margins at all four edges, no hard cutoff at edges of page. Use reference 1 for storytelling props and palette (do not redraw these children) and reference 2 for illustration style. Match these exactly in brushwork and aesthetic: dark sketchy dry crayon outlines, thick streaky wax pencil areas with white grain showing through, minimal hatching to trail off at base of composition, delicate expression. A charming intimate moment, lovely texture, warm, graphic and simple in the same hand as my samples. No calligraphy, no type, no UI, no frame, no photorealism, no shadows or gradient, no watercolour, no anime.
```

</details>

### Jaipur imprint

[jaipur-stamp.webp](../../public/assets/about/jaipur-stamp.webp) · 340 × 340 · Wide skyline · `exec-e81f77b6-da69-46e0-ac08-39a85e7cd146.png`

<details>
<summary>Generation prompt</summary>

```text
A small one-colour handmade ink print for the back page of an illustrated book about gifts from Jaipur, matching the imperfect dry crayon and broken grain of my reference illustration. Just a single slightly uneven circular decorative souvenir stamp isolated on white paper, in rich dusty raspberry red ink. Emblem in the middle of this rubber stamp: a tiny, beautifully legible illustration of Jaipur's Hawa Mahal facade, rising to the centre with tiers of arched ornate jharokha windows, scalloped crowns and miniature flags. A few short outlined rays and two tiny birds above it. Around the outside a bold double circle border. On the band inside those two circles the perfectly spelled words 'JAIPUR' curved at the top, and 'INDIA' curved along the bottom, with one small solid heart on each side between the text and tiny dots. The band and background are white paper, letters and double circles raspberry red. Don't repeat words. Stamp is handmade like vintage travel journal ink, imperfect, patchily pressed dry rubber stamp with delicate scattered white flecks in the ink. Graphic and clean from afar. NO wavy postmark lines, NO people, no passport, no paper edge, no ruling, no shading, no drop shadow, no other colours, no other words, no numbers. Just the full circular flat ink imprint large, fully in view on a square canvas with slim pure WHITE #FFFFFF margins on EVERY side.
```

</details>
