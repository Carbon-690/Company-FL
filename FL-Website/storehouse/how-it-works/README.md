# Saved How it works designs

Saved on 14 December 2026 when Story of Two was selected. These files are independent of the active story and are not imported by the site.

| Design | Source | Desktop | Phone |
| --- | --- | --- | --- |
| 01 Red Thread | [Component](RedThread.tsx) and [styles](RedThread.module.css) | [Overview](screenshots/01-red-thread.png) | [Vertical layout](screenshots/01-red-thread-mobile.png) |
| 02 Open Love Letter | [Component](LoveLetter.tsx) and [styles](LoveLetter.module.css) | [Open spread](screenshots/02-love-letter.png) | [Expanded step](screenshots/02-love-letter-mobile.png) |

Keep the folder together. It contains the drawings, shared components and styles. To restore a design, copy the folder under `app/components` and render `<SavedJourney design={1} />` or `<SavedJourney design={2} />` below the hero in a React Router page using the homepage cover styles. Use natural scrolling for these two layouts. Omit the Story of Two scroll controller when restoring either saved design.

The screenshots include the temporary review bar. The saved sections work without it.
