'use strict';

// Only the buyer's "This page" shortcut can start past the cover.
// Continue using the ordinary book controls, sounds, turns and replay.
const start = window.frameElement?.startAt;
if (start && start.key !== 'cover') {
  story.unwrapped = true;
  story.photo = start.photo;
  if (start.key === 'notes') {
    story.note = start.note;
    story.read.add(start.note);
  }
  if (start.key === 'letter') {
    story.hearts = new Set([0,1,2,3,4]);
    story.unsealed = true;
  }
  const key = start.key === 'intro' && wide.matches ? 'present' : start.key;
  const page = makeSpread(key);
  if (key !== start.key) page.dataset.singlePage = start.key;
  activate(key, page, false);
}
