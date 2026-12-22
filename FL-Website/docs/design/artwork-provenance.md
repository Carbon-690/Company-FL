# Artwork provenance

The [homepage references](../../reference/homepage/) hold the approved composition files and source artwork. The notes below preserve approvals, production output identifiers, and the original generation prompts.

The local homepage now uses [Story of Two](../../app/components/StoryOfTwo.tsx) and its [responsive styles](../../app/components/StoryOfTwo.module.css). The earlier Section 2 notes below document the previous composition.

## Website icons and link preview · 21 December 2026 · Local implementation

The owner supplied the favicon set in `favicon_io (1).zip`. The [manifest](../../public/site.webmanifest) uses the Forever Link name. The [default share card](../../public/images/forever-link-share.jpg) reuses the illustrated couple and scarf colours. Keep the wordmark and headline inside the centre square. Rebuild the [1200 × 630 composition](../../reference/messaging/brand-share/index.html) with `node scripts/render-brand-share.mjs` and check wide and square crops. Preserve each gift’s own preview art.

## Profile pictures · 17 December 2026 · Local implementation

The owner approved [30 illustrated portraits](../../reference/profile-pictures/) based on their supplied illustration references. Each WebP sheet holds ten pictures in five columns and two rows. Number them left to right across the first row, then across the second row, starting with the first number in the filename. These numbers are stored in customer profiles and must stay stable.

The [website sheets](../../public/assets/avatars/) are 800 × 320 pixels, giving each circular picture a 160 × 160 pixel source. [Avatar](../../app/components/Avatar.tsx) uses the same artwork on the profile and reviews.

## Gift Store tickets · 17 December 2026 · Local implementation

The owner selected the illustrated ticket preview for the homepage and Gift Store, with numbered labels hidden and rose buttons based on `#BA5D6A`. On narrow tickets a play icon stands in for the Preview text.

The [six WebP illustrations](../../public/assets/store/tickets/) come from the preview's original ImageGen sheet `exec-997d3248-e3c4-4e99-bbde-762c72bab772`. The brief paired the reference's colored-pencil record sleeve with a letter and photographs, a kiss, two bears, a stack of promises and a heart in the stars. The [ticket list](../../app/data/store-tickets.ts) ties each illustration to its published cover ID. A replacement cover in Admin takes precedence. Gift detail pages keep their catalogue covers.

## Illustrated couple · 13 December 2026

The owner chose this couple as the face of Forever Link and requested a minimal header and hero drawn from the illustration. The layout is a local design for review. The earlier approved compositions remain archived below.

The [original JPEG](../../public/images/forever-link-couple.jpeg) is a byte-for-byte copy of the supplied `_ (18).jpeg` at 736 × 981 pixels and 92,965 bytes. SHA-256 `9f73aee4838359fadae921e094414083e3bd6cd333a497764c113f3a1e421fc0`.

The [hero](../../app/components/Hero.tsx) uses the same drawing at all sizes. CSS blends its paper edges into the page. The first pass paired Cormorant Garamond with a brush underline and four scarf diamonds beside the product label. The headline and actions stay above the drawing on phones so visitors can start a gift without scrolling past the portrait.

| Source in the drawing | Colour | Homepage use |
| --- | --- | --- |
| Paper | `#F6F2E9` | Header and background |
| Dark outlines | `#2D2520` | Wordmark, navigation and secondary action |
| Deep rose fabric folds | `#8F3454` | Primary action |
| Rose fabric | `#A12E53` | Handwritten emphasis |
| Blush fabric | `#D88999` | Brush underline |
| Scarf diamonds | `#D46368` · `#6B9075` · `#DD913A` · `#9F6B90` | Coral, sage, marigold and mauve beside the product label |

The palette uses representative colour samples, with marigold adjusted for the small diamond. Keep the surrounding paper mostly clear so the fabric remains the most detailed element. These colours are local to the homepage header and hero.

### Hero lettering and actions · 14 December 2026

| Scope | Status | Evidence | Design choice | Future check |
| --- | --- | --- | --- | --- |
| [Homepage introduction](../../app/components/Hero.module.css) | Local draft | The owner asked for the site to reflect the couple illustration, starting with the headline and buttons in the supplied crop. | Repeat the wordmark’s DM Serif Display in the headline. Use Caveat Medium for “forever” alone. Draw the underline, button edge and arrows in SVG. Keep the explanation and action labels in DM Sans. | At 320px and in landscape, check the spacing in “moment”, the legibility of “forever” and the visibility of both faces and actions. |

On 14 December 2026 the owner requested the original four scarf diamonds and uppercase product label. Keep them together in place of the proposed envelope.

The local hero now carries the [ink animation](../../app/components/useHeroInk.ts) from the motion study. The underline leads to a heart above the couple. “Open note” reveals the owner's chosen message, “You don't need a special day to make someone feel special. Maybe today is a good day to surprise them.” The note also works with reduced motion. The story section is separate from the hero.

The owner reported missing ink on mobile page load. The 14 December 2026 local revision waits for a visible page and keeps the rose thread connected from the underline to the heart before fading. Check a background tab, a viewport resize during the stroke and opening the note mid-draw.

The [Caveat font](../../public/assets/fonts/caveat/medium-latin.woff2) is a locally hosted Latin subset at weight 500. Its [SIL Open Font License](../../public/assets/fonts/caveat/OFL.txt) accompanies the file.

### How it works · Story of Two · 14 December 2026

**Mobile sizing · Local revision, 18 December 2026.** The owner found the story too small on phones. Give the drawings and text more space as the visible screen grows. [Check all four scenes](../../tests/story-of-two.spec.ts) after resizing, including the gap above “Create a gift” and the position of the controls.

The owner requested a lightweight mobile transition from the hero. In the local draft, the portrait fades into the paper and a rose thread draws a heart above the first scene. It follows the swipe in both directions without adding scroll distance. Check the “How it works” link, reverse scroll and the static reduced-motion view when adjusting it.

The owner flagged the old white header over the story. Keep the hero’s paper background and inset divider across all four scenes and customer reviews. On desktop, check that the header changes as the reviews leave for the store and returns to paper on reverse scroll.

The owner selected design 4 and restored its four-scene pacing after trying a separate gift selection scene. In the [local preview](http://127.0.0.1:5173/#discover), the scenes begin directly with their headlines. The owner requested removal of the repeated “How it works” label and a new opening line. The current draft follows a shared photo and a private joke. He personalizes the gift, receives the prepared link and shares it with her. She opens it in the last scene. See the [order rules](../product/site-and-order-rules.md).

The four diamonds and arrows control the story. Scrolling also advances it where the spread fits and motion is enabled. The [storehouse](../../storehouse/how-it-works/README.md) keeps Red Thread and Open Love Letter for reuse. The comparison controls and design 3 were retired.

The [steps](../../public/assets/story/gift-steps.webp) and [story](../../public/assets/story/couple-story.webp) sheets were generated from the owner's original illustration for these local studies. Each contains four vignettes on white, displayed with the paper colour showing through. The drawing brief kept the ink outlines, coloured pencil texture, diamond scarf, jasmine bun and rose sari. Source outputs were `exec-b768a09a-e998-4908-b910-92a77fc22302.png` and `exec-862cb10f-74d8-4c1f-946e-f12a2aaa7793.png`. All captions, gift controls and the connecting thread remain editable in [the story component](../../app/components/StoryOfTwo.tsx).

### Customer reviews · 14 December 2026

The owner selected design 1, **The Postcard**, for vertical screens and design 2, **Open Notes**, for horizontal screens. The [local implementation](../../app/components/UserReviews.tsx) follows viewport orientation, including after rotation. Square screens use the postcard. Both layouts take their text, star ratings and attribution from featured reviews in the order returned by the site. Only published gifts have links.

The owner requested each postcard stamp show the same gift illustration as its desktop note. The [artwork](../../app/components/ReviewArtwork.tsx) reuses the original inline SVG drawings in the scarf palette inside the perforated stamp and keeps the heart postmark. Postcard controls show only the two arrows. Check that the stamp and gift link change together on swipes and arrow presses.

On desktop, the owner requested continuous right-to-left motion across the screen for Open Notes. A short downward scroll reveals a matching row moving left to right, then scrolling continues into the store entrance. Hover slows the row under the pointer. The “Scroll down” arrow reveals the row, then reads “Browse gifts.” The pause button stops both rows. Very short or narrow landscape screens and reduced motion use ordinary rows. Check reverse scrolling, rotation, keyboard access, direct store links and Back from a gift when changing either layout.

The owner supplied a three-card reference for the landscape reviews and asked for more breathing room. Open Notes uses warm rounded cards with space around the illustrations and quotes, then groups the author, rating and gift link below. On short desktops, the illustration sits beside the quote to leave room for both rows and their controls.

For the local mobile transition, the paper plane above his phone in the last scene inspired a small inline drawing. Scrolling carries it across the gap into Customer reviews as the underline appears and the postcard settles. The landscape version moves the gift drawings. The motion reverses with the scroll and is omitted when reduced motion is enabled.

**Reviews to Gift Store · Local draft.** The owner requested a transition that fits the illustrated homepage. A new [ribbon drawing](../../app/components/StorefrontArtwork.tsx) ties around a parcel in the space above the store title. The two portraits settle in as the rose underline draws. On desktop and phone, check that scrolling back unties the bow, reduced motion gives a static heading, and shoppers can use search as soon as it appears.

**Homepage invitations and help · 15 December 2026 · Revised local draft.** The owner requested removal of the two scenes flanking the [invitation](../../app/components/FinalInvitation.tsx). The revision also removes the envelope divider, scarf diamonds and [FAQ](../../app/components/FaqHelp.tsx) desk portrait. The Custom Gifts strip reuses the [stationery drawing](../../public/assets/custom/sketchbook-memories.webp) from the custom page at a smaller size and hides it when text needs the space.

**WhatsApp support · 15 December 2026 · Local draft.** The owner asked for a small visual cue to help people find support. A single inline drawing of two chat bubbles sits beside the [support heading](../../app/components/FaqHelp.tsx). At narrow widths, check that the heading stays readable and the WhatsApp link remains easy to spot.

**Custom Gifts wrapping · 15 December 2026 · Local draft.** The owner supplied two scroll states showing the Custom Gifts strip folding over a repeating pattern before FAQs. The [new SVG tile](../../public/assets/story/rose-wrap.svg) uses rose waves, short stitches and the scarf diamonds. The [paper strip](../../app/components/FinalInvitation.module.css) reveals the pattern as it folds. Touch screens reveal the edges without shrinking the link, and reduced motion keeps a static band. Check the reverse scroll, both gift links and direct entry to FAQs.

### Site menu · 14 December 2026

The owner chose **Design 02, Postcard** for the [menu](../../app/components/PostcardMenu.tsx) and **Design 01, Quiet Stamp** for its header on both desktop and mobile. The handwritten Menu title has no underline. The [perforated couple stamp](../../app/components/PostageStamp.tsx) is 70% of its original width. The heart postmark stays on review postcards. The airmail edge repeats the four scarf colours, and the links keep their rose brush marks and arrows.

When the main links fit in the header, the postcard opens underneath the menu button with account access and support. On narrow screens it carries the full navigation and keeps sign-in in the header. Check both account states when resizing, short landscape screens, and returning to the same reading position after closing.

### Custom gift studio · 14 December 2026

The [custom order page](custom-orders.md) draws from twelve original illustrations in three WebP sheets. See the [image prompts and asset list](custom-orders.md#artwork) and the [interactive sample chat](../../app/components/custom-chat/CustomChat.tsx). The [phone](../../app/components/custom-chat/Phone.tsx) uses a CSS frame and a repeating [doodle wallpaper](../../app/components/custom-chat/wallpaper.svg). The supplied style references remain outside the website.

### About Us · 14 December 2026

The [About Us study](about.md) uses separate wide and narrow drawings of two Jaipur terraces, two scenes of a shared memory and a Jaipur imprint. The [artwork list and prompts](about.md#artwork) record the five ImageGen outputs, references and WebP paths. This is a local design for review.

### Help & Support · 14 December 2026

The [Help & Support study](help-and-support.md) pairs an Indian postbox with a support desk. Both drawings share [one WebP sheet](../../public/assets/help/help-desk.webp). The [references and prompt](help-and-support.md#artwork) record the drawing technique shared with the homepage and Custom Orders. The page is a local draft for review.

### Policies and error recovery · 15 December 2026

The [reader and recovery screens](policies-and-errors.md) use the Help parrot in two new scenes and a journal for policy headings. The [source and generation prompt](policies-and-errors.md#artwork) describe the shared WebP. This is a local draft for review.

## Earlier desktop hero

Input: the owner's newly supplied approved reference, preserved verbatim as [approved desktop hero](../../reference/homepage/approved-hero-2026-10-26.png) (1689 × 931). The original ZIP reference is retained separately.

The earlier homepage used `public/images/hero-atmosphere-v2.webp` (1689 × 931, 152,910 bytes). It was produced with the built-in ImageGen editing tool, then encoded as WebP at quality 92. The previous right-hand crops are retained for narrow-screen art direction and rollback.

The edit removes webpage typography, navigation, buttons, feature-strip UI and the scroll arrow from the supplied image, restoring the illustration beneath them. All visible page copy, icons, links, buttons and features are separately rendered by React. This asset contains no usable webpage UI. It is an AI-assisted restoration of the approved illustration, not the missing original layered artwork. Details in formerly covered areas can differ from the reference; this remains subject to owner visual review.

No CLI/API fallback, additional library, provider integration or deployment was used for the edit.

### Exact edit prompt

Use case: precise-object-edit. Asset type: production artwork-only background for the existing Forever Link homepage, not a UI mockup. EDIT THE PROVIDED IMAGE; DO NOT REDESIGN OR REPLACE ITS ILLUSTRATION. Preserve the original wide 1689 x 931 composition and aspect ratio. Remove ONLY all webpage UI overlays: the entire header wordmark/nav/icons/divider; the left eyebrow/heading/body copy; both CTA buttons and labels; all four bottom feature icons/text/dividers; the bottom down arrow. Fill these small removed UI regions seamlessly from the immediately surrounding background. Keep the original illustration otherwise exactly unchanged, including BOTH characters' faces, hair, clothing, bodies, exact size and exact positions (male head at x~950 y~220 facing left; female head x~1360 y~400 facing right); dark silhouettes, pink-orange sunset rim lighting, all clouds, skyline especially the detailed lower-left city, foreground flowers/leaves, drifting petals, the fine flowing red thread across the lower-left and between the characters. Keep the airy pale warm off-white upper-left negative space at its exact original position and the subtle atmospheric bottom fade, while retaining scenery behind where feature text used to be. No text, typography, logo, button, icon, border, divider, interface, watermark, new subject, extra thread, new flower species, lens flare, or artistic reinterpretation. This is faithful UI removal and background restoration, NOT a new image inspired by the reference. Do not crop, zoom, stretch, simplify the skyline, lighten the characters, shift objects, or change the colors.

## Earlier mobile hero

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
