# NightSkyLove

Serve this directory over HTTP from its own terminal.

```sh
python3 -m http.server --bind 127.0.0.1 8000
```

Open http://127.0.0.1:8000/. The preview PIN is set in `local-gift-data.js`. Set `localPin` to `null` to open the preview without a PIN.

| File | Responsibility |
| --- | --- |
| `local-gift-data.js` | Editable envelope, letter, story, photos, and dates for the standalone preview |
| `local-entry.js` | Standalone PIN screen and handoff to the renderer |
| `gift.js` | `startGift(gift)`, theme, intro, and audio |
| `scene-settings.js` | Layout, colours, audio assets, and animation settings |
| `envelope.js` | Envelope gestures and opening letter |
| `constellation-core.js` | Ordered scenes, star activation, camera, and handoff focus |
| Scene scripts and stylesheets | Rendering and interactions for each scene |

The buyer-facing Our Story field has a 4,000-character limit. Apply it in both the storefront form and server validation when wiring personalisation. Blank lines preserve authored story paragraphs. A long single block is divided into balanced paragraphs. The formatter favours sentence endings and transitions in the story, with clause breaks as a fallback. The photo paths are read in order and repeated around the orbit. Dates use the display text entered in the data file. The finale uses the letter message and falls back to `finaleFallback` when the message is blank.

The local PIN runs in the browser and the standalone data and assets are visible to anyone who can access this server. Serve it on loopback when using personal material.

## Verify

```sh
node verify-complete.mjs
```

The script runs the standalone journey in Chromium on a temporary local port. Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` if Chromium is installed somewhere other than `/usr/bin/chromium`.
