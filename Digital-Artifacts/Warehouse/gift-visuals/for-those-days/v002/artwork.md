# For Those Days · v002

On 18 December 2026 the user requested a social preview featuring the seaside view and the whole bundle. This revision pulls back to show the bay, the light on the water and the complete packet tied with red cord. The first version with the open envelope remains in v001. Only the social artwork changed.

[Social preview](exports/social.png) · [Wide and square crops](exports/review/social-crops.png) · [Master](masters/social.png)

Five letters wait on a seaside desk. The cover shows the bundle just before the reader pulls the cord. A single closed envelope also worked in a square, but the layered edges and bow make the collection clear at a glance. The ticket opens up the choice of five letters. The email image moves closer to the moment of breaking one seal.

[Overview with synthetic QR](exports/review/overview.jpg) · [Small previews](exports/review/small.png) · [Final prompts and reference order](prompts.md) · [Checks](exports/review/checks.json)

## Delivery files and suggested alt text

| Use | Export | Suggested text |
| --- | --- | --- |
| Product | [960 × 960 WebP](exports/product.webp) | A red cord ties a bundle of lotus-painted letters on a seaside desk overlooking Mount Fuji. |
| Store ticket | [686 × 373 WebP](exports/ticket.webp) | Five envelopes with different painted flaps and red lotus seals fan out beside the untied cord. |
| Tab | [512 px transparent PNG](exports/favicon.png) and [ICO](exports/favicon.ico) | Ivory lotus on a red wax seal. Use an empty alt attribute when decorative. |
| QR card | [1254 × 1254 PNG](exports/qr-blank.png) and [layout](exports/qr-layout.json) | A pink lotus, a Mount Fuji stamp and a red bow frame a blank square on cream paper. |
| Email | [288 × 288 JPEG](exports/email.jpg) | A red lotus seal holds a Mount Fuji envelope closed. |
| Social | [1200 × 630 PNG](exports/social.png) | A bundle of letters tied with a red bow rests by a window overlooking a sunlit sea and Mount Fuji. |

## Sources and method

The gift lives in `Company-FL/Artifacts creation/For Those Days/`. References include README.md, DESIGN.md, ARTWORK.md, config.js, cover.jpg, assets/coast.webp, assets/letterpress.webp, the five prints and sample views from For-Those-Days.html. The gift's artwork notes leave commercial rights to the supplied prints unverified. The public artwork omits names, messages and the final scene.

Built-in ImageGen created the new 1734 × 907 social master. The five other masters and their delivery files match v001 byte for byte. A second ticket composition leaves room around both outer letters. The favicon simplifies the seal into solid petals at tab size. The gift-visuals export helper cropped and encoded delivery files with ImageMagick. The ZIP contains masters, delivery files, notes and checks. The overview and standalone QR proofs stay in the local review folder.

## Checks

- During the original design pass, walked the sample in Chromium at 393 × 852 with a disposable profile. Pulled the cord, backed out before opening, opened all five seals, turned the pond print, folded the letters, reached the last note and replayed. Phone emulation only.
- Checked the updated overview and compared the unchanged outputs with the previously inspected files. Reviewed the product at 96 px, email at 80 and 96 px, transparent icons at 16, 32 and 48 px against light and dark backgrounds, and a square crop of the social image. Inspected the 1200 × 630 social export, a 360 × 189 preview and centred 112 px and 280 px square crops. All keep the complete bundle, red bow, sea and mountain peak in view. Local crop simulations only.
- Used `--ink 153551 --paper FCE7CA` with the default centre at (627, 627). The 624 px square has one flat colour, clear of all art. The symbol allowance is 448 px. Compact and historical synthetic .invalid links both decoded exactly with zbarimg at 1254 px and as 480 px JPEGs. Use only the blank card and layout for integration. No live delivery or real QR was created.

