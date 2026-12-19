# Custom gifts in a WhatsApp conversation

This standalone preview renders the same [interactive phone](../../app/components/custom-chat/CustomChat.tsx) as the Custom Order page at `/custom`. All people, tickets, quotes, dates, payments and deliveries in the chat are fictional.

## Run it

From FL-Website with dependencies installed, run `node playgrounds/custom-chat/preview.mjs`. Open the loopback address it prints. Add `--build` to prepare only the static preview in this folder's ignored `dist/`.

Both commands also generate [a standalone HTML copy](dist/Forever-Link-Chat.html) with the drawings and fonts embedded. Open that file directly in a browser to review offline. Rebuild after editing [the three sample stories](../../app/components/custom-chat/stories.ts).

The build has a separate entry point, no website routes or account state, and no service integrations. It uses the same [sketchbook illustrations](../../docs/design/custom-orders.md), page materials, typography and colours as the custom studio. Sign-in, consent and free ticket creation are assumed in the fictional examples. The language control changes only the sample conversation.

## Phone preview

The centered phone replaces the earlier book layout. Tap the Forever Link header to choose Birthday, Anniversary or Just because and switch between English and Hinglish. Select Done to return. Opening the menu pauses playback. Changing the language keeps the current point in the conversation. Changing the occasion starts the new story at its ticket. The illustrations appear in the conversation.

## Phone design · 15 December 2026

The owner requested the earlier phone style. The [frame](../../app/components/custom-chat/Phone.module.css) has a dark metal edge, rounded screen and pill-shaped camera cutout. Green and white bubbles sit over the original [doodle wallpaper](../../app/components/custom-chat/wallpaper.svg). The designer portrait, photo attachments and final gift use the existing pencil illustrations.

The continuous chat keeps the request, reply and memory together. A separate study showed one message at a time, which left more space for drawings but hid the conversation that led to a quote. The [original sketchbook](CustomSketchbook.tsx) stays here for reference. Its layout and styles are excluded from the website build.

## Review and verification

The preview starts with the ticket and as much of the greeting as fits. Play continues from there. The burgundy bars show progress. Hover or focus a segment to see its chapter name, then activate it to jump there. The buttons beside Play advance or rewind a single message. Scrolling back or changing language pauses playback. Skip to gift opens the sample and returns to the same conversation. In the finished chat, opening the gift becomes the main action and replay starts from the ticket.

An independent review of the phone found that short landscape screens could skip the price breakdown or the payment instructions when jumping chapters. On a short screen those jumps now open the explanatory message first. The 320 × 568 opening shows the sample label, ticket, reply and first memory. A local rendering of the studio components was used to compare the typography, spacing and action colours at desktop and mobile sizes.

An earlier visual review flagged clipping with 200% text, below-screen controls in phone landscape and a competing replay action. The revision wraps the language choices, removes extra phone details at large type, uses a compact landscape layout and makes replay secondary. The in-app check also caught a light hover background under the white Pause label. The player now keeps its dark fill.

The birthday reveal opens the two illustrated door panels. The train ticket and sealed letter are small inline drawings. The pictures and notes enter after the cover fades. Reduced motion shows the note immediately. The second review found that the hidden ticket and letter still occupied space in this mode, and that changing orientation could lose the last message. Both cases are covered by the preview checks. On short screens the gift illustration sits beside its title so the sender’s reply fits.

After building, run these from FL-Website with local Chromium available.

- `node_modules/.bin/tsc -p playgrounds/custom-chat/tsconfig.json` checks the separate preview sources.
- `node playgrounds/custom-chat/check.mjs` checks the offline copy, navigation, interrupted playback, the phone and its menu at 12 viewport sizes and the three stories in both languages with desktop and emulated touch input.
- `node playgrounds/custom-chat/check.mjs --play` runs the birthday story through the final reveal at normal speed.

Checks use disposable browser contexts. Real devices, screen readers, live tickets, payment providers and delivery services were outside this preview.
