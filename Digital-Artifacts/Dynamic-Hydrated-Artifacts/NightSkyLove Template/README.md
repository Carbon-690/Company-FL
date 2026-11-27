# Constellation Love

This is the recipient build for template `night-sky-love`, version 2. Edit the [original standalone gift](../../../dump/LOCAL-ARTIFACTS/NightSkyLove%20Template/).

Start the isolated ForeverLink gift stack with `npm run gifts:local` from `FL-Website`. Open [the local demo](https://localhost/templates/night-sky-love/v2/) or [the local personalisation form](http://127.0.0.1:5175/personalise/night-sky-love). The local listing is a synthetic free gift. The registered-free setting in the local admin controls whether the order can be submitted. See the [local gift guide](../../../FL-Website/docs/engineering/local-gift-development.md) for the test account and HTTPS setup.

The fragmentless entrypoint displays the marked demo. A valid `#gift=` link opens the private recipient flow. The shared gift API authorises sessions and serves private photos.

The buyer must enter the recipient’s name, write a story of up to 4,000 characters, and choose one to eight distinct photos. The name supplies the letter greeting, and Memory Orbit shows the photos in upload order. The buyer can add up to twelve dates, which appear in entry order as day and short month. With zero dates, the chapter still leads to the finale. The buyer can also set an optional four-digit PIN.

Memory Orbit uses the eight bundled demo photos in numbered order, from `assets/demo/demo_img-1.webp` to `assets/demo/demo_img-8.webp`.

Use `node scripts/package-product-artifact.mjs night-sky-love <output-dir>` from `FL-Website` to stage the allowlisted files at the root and under `v2/`.

The release notes below record the initial rollout. The storefront form exists in this checkout. Check the hosted form and catalogue for current sale availability.

## Production release

The [live demo](https://constellation-love.pages.dev/v2/) runs on Cloudflare Pages deployment `a507636c-e112-4b09-adcd-c2799780d996`. The enabled recipient registry uses release identity `4d1cbde07f0e914904a3293952e1ecd37ed802d664eabdec4eda9f230f814d56` and the Pages domain. The matching schema migration is `20261120094936_night_sky_love_template.sql`. Production Edge Function `foreverlink-api` version 40 adds the NightSky gift adapter.

The store entry `gift_constellation_love` is an unpublished draft priced at ₹129 with six months of hosting from release. The owner will add the cover. The storefront also needs a deployed build with the NightSky personalisation form before the listing goes on sale.
