# Birthday Book personalization

21 December 2026 · Local redesign for review

The buyer reported that the fields did not explain what they changed or where their words would appear. The editor now follows the book from cover to opening note, album, six envelopes and letter. The optional PIN remains separate. A guided form keeps native text controls and validation visible. The live page also lets the buyer select an envelope or print directly. Editing only on the illustrated page would leave less room to type on small screens.

- [Shared editor](../editor.js) owns drafts, photo processing, music, PIN and delivery. The original two cover slots precede six album slots. Only the cropped JPEG goes into the draft. To recover pixels outside that crop after reloading, choose the original photo again.
- [Book controls](book.js) use the same names, notes, captions and letter fields as previous drafts. Empty fields use bracketed labels or numbered frames in both previews. Choosing samples fills blanks explicitly.
- [Live view](live.js) renders the [recipient pages](../../Birthday%20book/pages.js) and links them to the active input. Short viewports focus on the relevant piece of paper. **Preview page** opens the full scene at the selected item. **Play from start** opens the normal cover. [Chapter entry](chapter.js) only ships with the storefront editor.
- [Store packaging](../../../../FL-Website/scripts/store-demos.mjs) assembles the editor at server startup and at build time. Restart the dev server after editing these files. The recipient package and public demo do not import this directory.

To check a change, run the Birthday Book cases in [personalisation-journey.spec.ts](../../../../FL-Website/tests/personalisation-journey.spec.ts). On a phone, switch between envelopes 3 and 6, type, expand the current page, return, then check an unfinished album caption. The active item, its text, and its position should agree. Check the real keyboard and gallery on physical hardware before release.
