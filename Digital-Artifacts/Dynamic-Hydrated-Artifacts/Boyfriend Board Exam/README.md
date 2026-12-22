Boyfriend Board Exam · 6. Published on 20 December 2026 · [Store](https://foreverlink.online/gifts/boyfriend-board-exam) · [Editor](https://foreverlink.online/personalise/boyfriend-board-exam) · [Release record](../../../FL-Website/docs/history/releases/GIFTS-LAUNCH-20261220.json) · Next, owner checks on a physical phone, in a real inbox, by QR scan and in a WhatsApp draft.

# Boyfriend Board Exam

The key and slug are `boyfriend-board-exam`. A partner writes a playful exam for their boyfriend about their time together. One tap commits each answer. Hugs and dares lead to a downloadable certificate, whatever the marks. The orange tabby takes the exam and the cream kitten in glasses marks it.

[Local product](http://127.0.0.1:5175/gifts/boyfriend-board-exam) · [Editor](http://127.0.0.1:5175/personalise/boyfriend-board-exam) · [Store demo](http://127.0.0.1:5175/gift-previews/boyfriend-board-exam/) · [Artwork v001](../../Warehouse/gift-visuals/boyfriend-board-exam/v001/artwork.md)

The Store price is ₹69 for six months of hosting. Keep the original [creative folder](../../../Artifacts%20creation/Boyfriend%20Board%20Exam/) unchanged.

## Personalisation editor

The [buyer editor](../Story%20editor/board-exam/quiz.js) offers five questions to start. The sender picks the answer he should know, swaps a prompt or writes an inside joke. Review lets the sender finish early, add more and change answers. The [32 questions](../Story%20editor/boyfriend-board-exam/questions.js) each have four replies and a dare. A custom question starts with a right answer and one other guess. The editor assigns the answer position and saves it with the question.

The opening letter is fixed. The sender can change the hug replies and dares or choose music. The quiz goes straight to Secure. Every new quiz includes the same closing note below the certificate. Only the two names need typing in the suggested flow. The website packages this editor separately from the recipient and the Store demo.

## Buyer fields

The eight [sample questions](sample.js) illustrate the format. The [adapter](story-config.js) uses only submitted personal text when [opening a private gift](recipient-entry.js). The question order sets the illustration sequence. Choices are ordered from A onward, and the answer letter refers to the choice in the same row. The editor supplies the opening letter and suggested feedback. Required fields cannot be submitted blank.

| Buyer field and key | Type and limits | Scene and sample |
| --- | --- | --- |
| His name `recipient` | Required text, 32 characters | Envelope, dedication, greeting and both certificates. Sample Aarav. |
| Your name `sender` | Required text, 32 characters | Dedication, letter and examiner signature in both certificates. Sample Riya. |
| Music `music` | Optional, zero or one private track | The letter starts the loop. Removing a replacement restores the original [waltz](assets/waltz.mp3). |
| Opening letter `message` | Fixed by the editor | After opening the envelope. The sample begins “You said you could ace an exam about us without studying.” |
| Questions `questions` | Required list, 1–20 items | One page per question, in buyer order. The demo uses eight. |
| Question `questions[i].question` | Required text, 120 characters | First sample “When I say “I’m not hungry”, what do you order?” |
| Choices `questions[i].choices` | Required list, 2–6 text choices, 60 characters each | One button per choice. The second sample choice is “Fries for both of us”. |
| Correct answer `questions[i].answer` | Required single letter A–F within the choice count | The first sample answer is B. The scene marks the correct answer even on a miss. |
| Reaction `questions[i].reaction` | Optional text, 120 characters | A correct answer shows the reaction or “I owe you a hug!” if blank. Sample “I love that you still let me pretend I’m only taking one fry.” |
| Dare `questions[i].dare` | Required text, 120 characters | A miss shows the dare and adds it to the PNG. The first sample starts “Write me a menu for our next lazy dinner.” |
| Closing note `closing_note` | Fixed by the editor | “My turn now. Who would I choose all over again? You. Every single time.” Older delivered gifts retain their saved message. |

A skippable four-digit PIN controls access separately. The [music helper](../../../FL-Website/app/lib/music-preparation.ts) prepares supported audio as MP3. No photo or voice note is needed. The artwork, interaction effects, rules, grading, verdicts and certificate stay fixed. The exam date comes from the first result reveal. The sound button controls both music and effects.

The renderer keeps only answer letters, position and issue time in browser storage under an attempt key specific to the private link and its questions. A renewed music session does not reset the exam. Previews do not save attempts. Retest asks before replacing the result. Download saves a PNG with both names, date, marks, grade, hug count and every missed dare.

## Local verification

- Played the original sample at 390 × 844 in touch-enabled Chromium emulation. Verified audio starts, mute and unmute, right and wrong answers, the 4/8 result, saved result after reload, PNG download and retest.
- Played the rollout in 320 × 640 Chromium emulation using intercepted local fixtures, separate from Store purchases. Tested 1 and 20 questions, two and six choices, maximum text, empty optional notes, full and zero scores, every illustration position and PNG downloads. Checked shared mute, restored attempts after a music session changed, separate attempts on two links with matching questions and a confirmed retest.
- The labelled demo used no private requests. Local fixtures covered malformed fragments, rejected and expired access, invalid answer letters, PIN retry, the clean root and the versioned path. All private scenes were hidden until access succeeded.

## Local Store orders and delivery

- Verified the [listing](../../../FL-Website/app/data/story-gifts.json), Store search, standard and built demos and [editor](../Story%20editor/story-fields.js). Checked Chromium layouts at 320, 390, 820, 821 and 1366 pixels. Guest drafts stayed separate across five products. Signed-in edits restored after reload.
- On the [isolated stack](../../../FL-Website/docs/engineering/local-gift-development.md), simulated order 100595 had no PIN and used 20 questions with six choices each and a custom song. Order 100590 used a PIN with one question with two choices and the original waltz. Both reached Ready. An incorrect PIN exposed no scene and the correct retry worked.
- Compared private content and media order with each saved preview across the clean and versioned routes. Checked the boyfriend illustrations, correct and incorrect answers, 10/20 and 0/1 results, certificate downloads and retest. Removing a choice clears a now-invalid answer.
- The labelled demo made no private requests. Malformed fragments and rejected tokens showed no gift. The [SQL tests](../../../FL-Website/supabase/tests/birthday_year_exams.sql) covered expiry, validation and media ownership with rolled-back data. [Browser regressions](../../../FL-Website/tests/personalisation-journey.spec.ts) passed on desktop and emulated mobile.
- Both Mailpit messages used this gift’s email cover and clean link. Decoded the attachment and buyer download for each order. All four QR cards matched their own link.
- The local Pages Worker passed the [preview verifier](../../../FL-Website/scripts/verify-gift-preview.mjs) for `/`, `/v2/`, headers, social metadata and the 1200 × 630 JPEG. Local package identity `819651519dd603fe021a75b657905463d8bc0cce0cf9fc570c80e12669ca89c3`.

## Production release

The [migration](../../../FL-Website/supabase/migrations/20261220150000_birthday_year_exams.sql) initially creates a disabled template. Production uses the registered [version 2 recipient](https://boyfriend-board-exam.foreverlink.online/). The public preview checks passed on both `/` and `/v2/`. See the [release record](../../../FL-Website/docs/history/releases/GIFTS-LAUNCH-20261220.json) for the product and cover IDs, deployment details and rollback procedure.
