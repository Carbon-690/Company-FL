# Custom Request Reference Implementation Plan

**Goal:** Implement the supplied HTML journey in the website with real account-backed tickets and a recoverable WhatsApp handoff.

**Reference:** `/home/Carbon/Downloads/custom-order-journey-ui and ux .html`, plus the approved conversation: guests sign in first; signed-in users start with the process; terms precede the CTA; ticket transition lasts four seconds before handoff.

**Scope:** Existing working tree, preserving unrelated edits. No deployment, database migration, payment changes, simulated chat, or prototype review controls.

## Design and behavior

- Match the reference's 460px ivory modal, 28px corners, fixed header, scrollable body, Cormorant headings, Inter copy, wine illustrations, process cards, consent and pill CTA. Mobile uses the reference's bottom-sheet layout.
- Preserve the previously approved three-step progress for signed-in users; guest account gate uses existing real sign-in controls and proceeds automatically.
- Copy the four process illustrations and ticket artwork faithfully. Use local fonts. Terms show a concise process summary and link to the site's actual full terms; do not replace legal terms with prototype wording.
- Start the existing authenticated `custom.create` immediately on CTA click with the same idempotent request key for retries. Supply an honest consultation placeholder brief because the detailed discussion moves to WhatsApp; no backend contract change.
- Fade process for 500ms, show forming ticket, reveal only a real saved reference at/after 3 seconds, and hand off at/after 4 seconds. Slow saves wait; failures allow retry without opening WhatsApp. Reduced motion keeps the timing but removes movement.
- Retain the request key and minimal saved reference per signed-in account in session storage so closing/reopening/reloading and manual handoff reuse the request. Cancel automatic handoff on close, unmount, or account change; the underlying save may complete and be recoverable.
- Use the configured official WhatsApp number and the reference message; do not send automatically. Keep a saved confirmation, manual Open WhatsApp action, accurate copy feedback, and an account destination. Handle missing contact configuration without fabricating a destination.

## Tasks and checks

- [x] Add faithful SVG artwork and fonts in dedicated assets/components.
- [x] Replace dialog markup, local state/timers, recovery, terms sheet and styles.
- [x] Update custom-request browser checks for guest gate, consent, timing, fast/slow/error saves, retries, recovery, close cancellation, clipboard failure, focus and responsive layout.
- [x] Run focused Playwright checks, frontend typecheck and production build; inspect desktop/mobile screenshots against the HTML reference. Review only the intended diff.

## Review focus

Automatic handoff must never precede persistence or run after dismissal. Failed saves and reopened dialogs must reuse their key. Recovery is scoped by user. A returning user must have a direct manual handoff without another ticket animation. No actual WhatsApp message or real ticket is needed for browser tests.

## Verification and fidelity

- 20 custom-request browser checks passed across desktop/mobile, plus 6 focused Google OAuth checks. Another 6 checks passed with a temporary test-only WhatsApp recipient and intercepted navigation, covering automatic handoff, dismissal cancellation, and recovery.
- Frontend typecheck and production build passed. Browser checks used installed Chromium through Playwright because the Browser plugin is not available. No real ticket or message was created during checks.
- Compared reference and rendered screenshots at 1440×1000 and 390×844. Also exercised widths 320/390/768/1440. Evidence: `/tmp/custom-journey-{reference,implemented}-{desktop,mobile,ticket,confirmation}.png`; terms: `/tmp/custom-journey-implemented-terms.png`.
- Copy/order: all four process titles and descriptions, consent, primary CTA, no-payment note, and confirmation text match the reference.
- Geometry/palette: retained 460px shell, ivory #FBF8F3, wine #6E1E32, 28px shell corners, 16px process corners, bottom-sheet mobile behavior, fixed header and scrolling content.
- Typography: self-hosted Cormorant/Inter/JetBrains Mono. Fixed host-page heading cascade overriding the reference font and scale.
- Artwork/motion: copied exact reference SVG paths, ticket perforation and shimmer/stamp treatments. Confirmed fade, 3-second real-reference reveal, 4-second handoff, and slower-save waiting; reduced-motion variant tested.
- Focus: repaired nested terms dismissal and keyboard containment. Request buttons wait for hydration so an initial guest click is not lost.
- Intentional production differences: no prototype controls or simulated chat; no signed-in account step; real saved references; full existing legal terms linked from the process summary; confirmation includes account access and an explicit new-request action. Google sign-in resumes `/custom#request` using a fixed allowlisted return. Browser storage failure does not block starting OAuth.
- Recipient configuration completed after the user supplied the business number: updated the ignored `.env.local` setting, verified both development and production resolve the intended recipient, and confirmed it is present in the rebuilt custom-page client. Two additional desktop/mobile handoff checks passed with WhatsApp navigation intercepted. Hosting configuration has not been changed or deployed.
- Independent scoped code review completed. Its storage-denial issue was fixed and covered by browser checks. No commit, push or deployment performed.
