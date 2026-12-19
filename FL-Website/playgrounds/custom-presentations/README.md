# Custom gift studio layout preview

Run `node playgrounds/custom-presentations/preview.mjs` from FL-Website and open [the comparison](http://127.0.0.1:4326/). Use the monitor or phone icon to change the viewport. The arrow opens the selected layout by itself. Append `--build` to generate the standalone `dist/Forever-Link-Layouts.html` without starting the server.

## Selected layout

The owner chose [A · Side by side](http://127.0.0.1:4326/?layout=a) on desktop. [The mobile preview](http://127.0.0.1:4326/?show=a&device=phone) keeps the WhatsApp header, wallpaper and player in a rounded panel without the handset. Tap the contact to change the occasion or language. Play chat runs the sample in place. Back from the gift returns to the same message. Open `dist/Forever-Link-Side-by-Side.html` for the responsive layout offline without the comparison bar.

## Other studies

- [B · Pick a story](http://127.0.0.1:4326/?layout=b) makes all three occasions visible together. A tap on an illustrated request opens the corresponding phone.
- [C · Gift first](http://127.0.0.1:4326/?layout=c) lets a visitor open the sample gift and then play the chat that led to it. The chat is a secondary action here.

The original phone, illustration sheets, English and Hinglish messages, player and sample gifts come from the website. The preview bundles the real CustomOrder component with two local module substitutions. Stage supplies the layout and PreviewDialog handles the order button. The header only demonstrates the page context. No account, ticket, WhatsApp or payment services are connected.

## Checks

With the server running, use `node playgrounds/custom-presentations/check.mjs` to test the local comparison and offline HTML, changing size mid-chat, touch and keyboard entry, language, chapter navigation, gift opening, replay, Back and the isolated order action in Chromium. Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` if a custom path is needed. To save screenshots, set `SCREENSHOTS` to an output directory. Use `node_modules/.bin/tsc -p playgrounds/custom-presentations/tsconfig.json` for the preview type check.
