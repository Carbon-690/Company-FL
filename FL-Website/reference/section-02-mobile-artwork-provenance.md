# Section 02 — approved mobile design across all five steps

On 2026-10-29 the user approved the Step 01 design and its corrected proportional image rendering, then requested the same design for all five steps. This extends the initial scope recorded in `section-02-step-01-mobile-provenance.md`.

## Implementation

- Shared composition at widths up to 600px: full-screen portrait artwork, curved cream/blush text region, step number with underline, two-line serif heading, red diagonal accent, and translucent chapter navigation.
- Every background uses `object-fit: cover` with top-center positioning. It crops proportionally rather than stretching.
- Copy, step numbers, chapter buttons and the delivery-time note remain real page elements.
- The longer Connection heading uses a smaller mobile type size to retain its two-line composition.
- Desktop/tablet artwork, copy and existing scroll transitions are retained.

## Production assets

All four additional assets were produced with the built-in Image Gen tool, reviewed, then encoded as WebP at quality 90. Each is 941 × 1672 pixels. Step 01's approved asset is unchanged.

| Step | Production asset under `public/assets/story/` | Existing subject reference |
| --- | --- | --- |
| 01 Feeling | `scene-01-feeling-mobile-reference-v2.webp` | User-supplied Sunlit Feeling reference |
| 02 Discovery | `scene-02-discovery-mobile-v1.webp` | `scene-02-discovery.webp` |
| 03 Personalization | `scene-03-personalization-mobile-v1.webp` | `scene-03-personalization.webp` |
| 04 Delivery | `scene-04-delivery-mobile-v1.webp` | `scene-04-delivery-ready-v3.webp` |
| 05 Connection | `scene-05-connection-mobile-v1.webp` | `scene-05-connection.webp` |

## Image generation brief

Every call received the approved Step 01 production background as image 1 and the corresponding existing landscape story illustration as image 2. The shared composition brief was:

> Use case: compositing. Create a production mobile website BACKGROUND asset, same portrait aspect ratio 941:1672 as image 1. Image 1 is the approved composition/style template: preserve exactly its empty upper cream/blush curved paper region, fine warm gold curved edges, sparse soft pink petals, flowers and translucent lower sweeping paper foreground. The upper roughly 48% must remain spacious and text-free for live HTML headings and paragraphs; preserve the template's swooping transition into the illustration. No page text, numerals, header, navigation, logo, watermark, or interface controls outside illustrated objects. Image 2 supplies the new story subject for the lower illustration. Replace only the template's journaling scene below the curved paper with the subject from image 2, faithfully keeping its anime rendering, sunset glow, characters and meaningful objects. Recompose the wide source into the portrait lower half, rather than squeezing or stretching it. Keep all principal subjects inside the central 75% of width so normal proportional mobile cropping remains safe. Match the approved template's visual density, colors, soft floral foreground, proportions and exact curve composition.

Each call additionally specified its scene:

- **Discovery:** A dark-haired young man viewed from behind choosing among clipped gift artwork beside a sunlit window. Prints include a couple at sunset, an audio waveform and a constellation. Keep the pointing hand and prints visible beneath the curve.
- **Personalization:** A young woman in a cream knit sweater viewed over her shoulder, typing at a laptop beside the sunset window. Its screen shows a couple photograph and abstract form lines. Keep the laptop and hands visible, with no readable page text.
- **Delivery:** An upright smartphone on a wooden desk beside a sunset window, flowers, cup and cream envelope. Its illustrated screen contains a red gift icon, “Your gift is ready!”, a decorative QR code and link strip. Keep the entire phone central and visible below the curve; no people.
- **Connection:** A dark-haired young man and woman in separate cozy sunset-window interiors, each smiling at their own phone. Recompose them side by side or gently staggered in the lower half, keeping both faces, hands and phones visible. The woman wears a cream sweater and the man a charcoal top.

## Minimal mobile progress control

The user subsequently replaced the horizontal chapter pill with the vertical capsule reference, then requested the smallest practical visual treatment. The mobile control is now a 22 × 56px capsule, 6px red dot and small chevron. The dot moves continuously from top to bottom over chapters 1–5 and reverses with scrolling. A native vertical range input provides touch/pointer chapter selection and arrow-key/Home/End controls within an invisible 44px-wide target. The desktop chapter navigation remains available at larger widths; static/reduced-motion flow hides the capsule.
