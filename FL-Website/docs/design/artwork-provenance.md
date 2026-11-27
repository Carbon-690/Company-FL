# Artwork provenance

The [homepage references](../../reference/homepage/) hold the approved composition files and source artwork. The notes below preserve approvals, production output identifiers, and the original generation prompts.

The Section 2 approval notes record an earlier mobile composition. The current homepage uses the landscape story artwork at all widths. At 760px and below, each chapter stacks the artwork below its text. Visitors scroll through the chapters, with a static layout for reduced motion. See the [journey component](../../app/components/RedThreadJourney.tsx) and its [responsive styles](../../app/components/RedThreadJourney.module.css).

## Desktop hero

Input: the owner's newly supplied approved reference, preserved verbatim as [approved desktop hero](../../reference/homepage/approved-hero-2026-10-26.png) (1689 × 931). The original ZIP reference is retained separately.

Output used by the homepage: `public/images/hero-atmosphere-v2.webp` (1689 × 931; 152,910 bytes). It was produced with the built-in ImageGen editing tool, then encoded as WebP at quality 92. The previous right-hand crops are retained for narrow-screen art direction and rollback.

The edit removes webpage typography, navigation, buttons, feature-strip UI and the scroll arrow from the supplied image, restoring the illustration beneath them. All visible page copy, icons, links, buttons and features are separately rendered by React. This asset contains no usable webpage UI. It is an AI-assisted restoration of the approved illustration, not the missing original layered artwork. Details in formerly covered areas can differ from the reference; this remains subject to owner visual review.

No CLI/API fallback, additional library, provider integration or deployment was used for the edit.

### Exact edit prompt

Use case: precise-object-edit. Asset type: production artwork-only background for the existing Forever Link homepage, not a UI mockup. EDIT THE PROVIDED IMAGE; DO NOT REDESIGN OR REPLACE ITS ILLUSTRATION. Preserve the original wide 1689 x 931 composition and aspect ratio. Remove ONLY all webpage UI overlays: the entire header wordmark/nav/icons/divider; the left eyebrow/heading/body copy; both CTA buttons and labels; all four bottom feature icons/text/dividers; the bottom down arrow. Fill these small removed UI regions seamlessly from the immediately surrounding background. Keep the original illustration otherwise exactly unchanged, including BOTH characters' faces, hair, clothing, bodies, exact size and exact positions (male head at x~950 y~220 facing left; female head x~1360 y~400 facing right); dark silhouettes, pink-orange sunset rim lighting, all clouds, skyline especially the detailed lower-left city, foreground flowers/leaves, drifting petals, the fine flowing red thread across the lower-left and between the characters. Keep the airy pale warm off-white upper-left negative space at its exact original position and the subtle atmospheric bottom fade, while retaining scenery behind where feature text used to be. No text, typography, logo, button, icon, border, divider, interface, watermark, new subject, extra thread, new flower species, lens flare, or artistic reinterpretation. This is faithful UI removal and background restoration, NOT a new image inspired by the reference. Do not crop, zoom, stretch, simplify the skyline, lighten the characters, shift objects, or change the colors.

## Mobile hero

Input: the owner's supplied [approved mobile hero](../../reference/homepage/approved-mobile-hero-2026-10-26.png), preserved unchanged at 941 × 1672. Original supplied file: `Forever Link_ A Moment Lasts Forever.png`.

Source SHA-256: `721c7086ff1c0d901d814863cc0f01f7637a1395e347dd8d0c6b85fb485d1e7c`.

Output: `public/images/hero-mobile-reference-v3.webp` (941 × 1672; 136,880 bytes), encoded as WebP quality 92 from the built-in ImageGen edit. Output SHA-256: `8de9edde39a1eebeb4bf3e88a5ca7e86319ba67c9274cfd9062328156aaecef6`.

Generated PNG retained at `/home/Carbon/.codex/generated_images/01a17482-9b5f-72c2-978c-68ea8273e1ec/exec-50db3490-c744-4287-bcff-cd2cb8663aec.png`. The application uses the workspace WebP only.

The edit removes header UI, kicker, heading, description, buttons, feature icons/copy/dividers and arrow, restoring the illustration beneath. Both characters, skyline, red thread, flowers, petals and the soft lower atmosphere retain the supplied composition. React renders every visible word and control separately. This is an AI-assisted restoration, not the unavailable original layered illustration; small reconstructed texture/detail differences remain possible. Existing reference and artwork versions were preserved.

No CLI/API image-generation fallback, new dependency, backend service or deployment was used. ImageMagick performed output encoding only.

### Exact built-in editing prompt

Use case: precise-object-edit. Asset type: production ARTWORK-ONLY BACKGROUND for an existing mobile website, not a new UI mockup. EDIT THE PROVIDED 941 x 1672 IMAGE and keep that exact tall composition and aspect ratio. Remove ONLY the webpage UI: the Forever Link wordmark, search and menu icons at top; eyebrow and its red rule around y760; heading, paragraph, both CTA buttons and play circle; all bottom feature icons, feature text, divider rules; bottom down arrow. Seamlessly restore the immediately surrounding pale background under those removed overlays. Preserve the rest as close to pixel-exact as possible: both original characters' faces/hair/clothes/backpacks, poses, exact sizes and positions (male x240-590 y120-710, female x525-840 y270-770); dark detailed silhouettes and sunset rim lighting; original clouds, sun, skyline, intricate flowers, blurred foreground red petals, the continuous thin flowing red thread. Preserve the soft natural fade from characters at y650-800 into the near-white warm background below, and ALL atmospheric flowers and blurred petals around the right and bottom edges of the content area. The quiet lower-left/middle area must stay the same very pale warm off-white; do not replace atmosphere with a flat white rectangle. Do not crop, zoom, stretch, reframe, recolor, move subjects, add anything, or reinterpret the scene. No text, logo, UI, icons, button, rule, divider, watermark, or typography anywhere. This is faithful removal of UI overlays from the supplied design, not an image merely inspired by it.

## Section 2 mobile approval for Step 01

- Approved visual reference for implementation: [approved Step 01 composition](../../reference/homepage/section-02-step-01-approved.png).
- Scope: mobile Step 01 only, at widths up to 600px. The user will review this step before approving changes to the other four steps.
- Production background: `public/assets/story/scene-01-feeling-mobile-reference-v2.webp`.
- The background contains the illustration, curved paper, petals and fine gold curves. Heading, description, step number and chapter navigation are real page elements.
- Created with the built-in Image Gen tool, then encoded as WebP at quality 90 without changing its dimensions.

### Image Gen prompt

Use case: precise-object-edit. Asset type: production mobile website background artwork, extracted from the supplied approved mockup. Edit the attached image in place, keep the exact tall portrait composition, colors, curved cream paper-like upper area, fine warm gold curved outlines, pink petals, flowers, the sunset window scene, and the journaling woman's appearance, pose, scale and position. Remove ALL UI and text: remove the top header logo 'Forever Link', red logo dot, account icon, hamburger menu, top horizontal header divider; remove step number 01 and its short underline, heading including diagonal red slash, and all paragraph text. Remove the entire bottom rounded chapter navigation pill with its numerals and red/gray dash indicators. Inpaint those regions seamlessly using the same pale cream/blush paper texture at the top and translucent peach/cream curved petal foreground at the bottom. The upper text area must become a beautifully empty pale cream region for real HTML text later. Preserve the design's upper curved panel boundary and the lower sweeping translucent foreground. Do not add any text, symbols, controls, logos, watermarks, new objects, or new layout. Keep the rich lower illustration especially face and hands as faithfully unchanged as possible. Output only this background artwork in the same portrait aspect ratio as input.

## Section 2 mobile approval for all five steps

On 2026-10-29 the user approved the Step 01 design and its corrected proportional image rendering, then requested the same design for all five steps. This extends the initial scope recorded in the Step 01 record above.

### Implementation

- Shared composition at widths up to 600px: full-screen portrait artwork, curved cream/blush text region, step number with underline, two-line serif heading, red diagonal accent, and translucent chapter navigation.
- Every background uses `object-fit: cover` with top-center positioning. It crops proportionally rather than stretching.
- Copy, step numbers, chapter buttons and the delivery-time note remain real page elements.
- The longer Connection heading uses a smaller mobile type size to retain its two-line composition.
- Desktop/tablet artwork, copy and existing scroll transitions are retained.

### Production assets

All four additional assets were produced with the built-in Image Gen tool, reviewed, then encoded as WebP at quality 90. Each is 941 × 1672 pixels. Step 01's approved asset is unchanged.

| Step | Production asset under `public/assets/story/` | Existing subject reference |
| --- | --- | --- |
| 01 Feeling | `scene-01-feeling-mobile-reference-v2.webp` | User-supplied Sunlit Feeling reference |
| 02 Discovery | `scene-02-discovery-mobile-v1.webp` | `scene-02-discovery.webp` |
| 03 Personalization | `scene-03-personalization-mobile-v1.webp` | `scene-03-personalization.webp` |
| 04 Delivery | `scene-04-delivery-mobile-v1.webp` | `scene-04-delivery-ready-v3.webp` |
| 05 Connection | `scene-05-connection-mobile-v1.webp` | `scene-05-connection.webp` |

### Image generation brief

Every call received the approved Step 01 production background as image 1 and the corresponding existing landscape story illustration as image 2. The shared composition brief was:

> Use case: compositing. Create a production mobile website BACKGROUND asset, same portrait aspect ratio 941:1672 as image 1. Image 1 is the approved composition/style template: preserve exactly its empty upper cream/blush curved paper region, fine warm gold curved edges, sparse soft pink petals, flowers and translucent lower sweeping paper foreground. The upper roughly 48% must remain spacious and text-free for live HTML headings and paragraphs; preserve the template's swooping transition into the illustration. No page text, numerals, header, navigation, logo, watermark, or interface controls outside illustrated objects. Image 2 supplies the new story subject for the lower illustration. Replace only the template's journaling scene below the curved paper with the subject from image 2, faithfully keeping its anime rendering, sunset glow, characters and meaningful objects. Recompose the wide source into the portrait lower half, rather than squeezing or stretching it. Keep all principal subjects inside the central 75% of width so normal proportional mobile cropping remains safe. Match the approved template's visual density, colors, soft floral foreground, proportions and exact curve composition.

Each call additionally specified its scene:

- **Discovery:** A dark-haired young man viewed from behind choosing among clipped gift artwork beside a sunlit window. Prints include a couple at sunset, an audio waveform and a constellation. Keep the pointing hand and prints visible beneath the curve.
- **Personalization:** A young woman in a cream knit sweater viewed over her shoulder, typing at a laptop beside the sunset window. Its screen shows a couple photograph and abstract form lines. Keep the laptop and hands visible, with no readable page text.
- **Delivery:** An upright smartphone on a wooden desk beside a sunset window, flowers, cup and cream envelope. Its illustrated screen contains a red gift icon, “Your gift is ready!”, a decorative QR code and link strip. Keep the entire phone central and visible below the curve; no people.
- **Connection:** A dark-haired young man and woman in separate cozy sunset-window interiors, each smiling at their own phone. Recompose them side by side or gently staggered in the lower half, keeping both faces, hands and phones visible. The woman wears a cream sweater and the man a charcoal top.

### Minimal mobile progress control

The user subsequently replaced the horizontal chapter pill with the vertical capsule reference, then requested the smallest practical visual treatment. The mobile control is now a 22 × 56px capsule, 6px red dot and small chevron. The dot moves continuously from top to bottom over chapters 1–5 and reverses with scrolling. A native vertical range input provides touch/pointer chapter selection and arrow-key/Home/End controls within an invisible 44px-wide target. The desktop chapter navigation remains available at larger widths; static/reduced-motion flow hides the capsule.
