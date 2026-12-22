Girlfriend Board Exam · 6. Published on 20 December 2026 · [Store](https://foreverlink.online/gifts/girlfriend-board-exam) · [Editor](https://foreverlink.online/personalise/girlfriend-board-exam) · [Release record](../../../FL-Website/docs/history/releases/GIFTS-LAUNCH-20261220.json) · Next, owner checks on a physical phone, in a real inbox, by QR scan and in a WhatsApp draft.

# Girlfriend Board Exam

The key and slug are `girlfriend-board-exam`. A partner writes a playful exam for their girlfriend about their time together. One tap commits each answer. Hugs and dares lead to a downloadable certificate, whatever the marks. The cream kitten takes the exam and the orange tabby in glasses marks it.

[Local product](http://127.0.0.1:5175/gifts/girlfriend-board-exam) · [Editor](http://127.0.0.1:5175/personalise/girlfriend-board-exam) · [Store demo](http://127.0.0.1:5175/gift-previews/girlfriend-board-exam/) · [Artwork v001](../../Warehouse/gift-visuals/girlfriend-board-exam/v001/artwork.md)

The Store price is ₹69 for six months of hosting. Keep the original [creative folder](../../../Artifacts%20creation/Girlfriend%20Board%20Exam/) unchanged.

## Personalisation editor

The [portrait quiz](../Story%20editor/board-exam/quiz.js) starts with five suggestions from a [bank of 32](../Story%20editor/girlfriend-board-exam/questions.js). He picks the answer she should know, swaps a prompt or writes an inside joke. Each choice comes with a hug reply and each question has a dare. Both are editable. Review allows finishing early, adding questions and changing answers. Custom answers get a shuffled position that stays the same in preview and delivery.

Only the two names need typing in the suggested flow. The fixed greeting and closing message are included automatically. The sender can change the waltz from the music button. The quiz goes straight to Secure.

## Buyer fields

The eight [sample questions](sample.js) illustrate the format. The [adapter](story-config.js) uses only submitted personal text when [opening a private gift](recipient-entry.js). The question order sets the illustration sequence. Choices are ordered from A onward, and the answer letter refers to the choice in the same row. The editor supplies the fixed letters and suggested feedback. Required fields cannot be submitted blank.

| Buyer field and key | Type and limits | Scene and sample |
| --- | --- | --- |
| Her name `recipient` | Required text, 32 characters | Envelope, dedication, greeting and both certificates. Sample Riya. |
| Your name `sender` | Required text, 32 characters | Dedication, letter and examiner signature in both certificates. Sample Aarav. |
| Music `music` | Optional, zero or one private track | The letter starts the loop. Removing a replacement restores the original [waltz](assets/waltz.mp3). |
| Opening letter `message` | Fixed by the editor | After opening the envelope. Begins “I made you a little quiz about me.” |
| Questions `questions` | Required list, 1–20 items | One page per question, in buyer order. The demo uses eight. |
| Question `questions[i].question` | Required text, 120 characters | First sample “What do I always steal from your plate?” |
| Choices `questions[i].choices` | Required list, 2–6 text choices, 60 characters each | One button per choice. The second sample choice is “Your fries”. |
| Correct answer `questions[i].answer` | Required single letter A–F within the choice count | The first sample answer is B. The scene marks the correct answer even on a miss. |
| Reaction `questions[i].reaction` | Optional text, 120 characters | A correct answer shows the reaction or “I owe you a hug!” if blank. Sample “And somehow you still order a small.” |
| Dare `questions[i].dare` | Required text, 120 characters | A miss shows the dare and adds it to the PNG. The first sample starts “Give me a new nickname and use it for the rest of today.” |
| Closing note `closing_note` | Fixed by the editor | “My turn now. If I met you all over again, would I still fall for you? Every single time.” Earlier deliveries keep their saved message. |

A skippable four-digit PIN controls access separately. The [music helper](../../../FL-Website/app/lib/music-preparation.ts) prepares supported audio as MP3. No photo or voice note is needed. The artwork, interaction effects, rules, grading, verdicts and certificate stay fixed. The exam date comes from the first result reveal. The sound button controls both music and effects.

The renderer keeps only answer letters, position and issue time in browser storage under an attempt key specific to the private link and its questions. A renewed music session does not reset the exam. Previews do not save attempts. Retest asks before replacing the result. Download saves a PNG with both names, date, marks, grade, hug count and every missed dare.

## Local verification

- Played the original sample at 390 × 844 in touch-enabled Chromium emulation. Verified audio starts, mute and unmute, right and wrong answers, the 4/8 result, saved result after reload, PNG download and retest.
- Played the rollout in 320 × 640 Chromium emulation using intercepted local fixtures, separate from Store purchases. Tested 1 and 20 questions, two and six choices, maximum text, empty optional notes, full and zero scores, every illustration position and PNG downloads. Checked shared mute, restored attempts after a music session changed, separate attempts on two links with matching questions and a confirmed retest.
- The labelled demo used no private requests. Local fixtures covered malformed fragments, rejected and expired access, invalid answer letters, PIN retry, the clean root and the versioned path. All private scenes were hidden until access succeeded.

## Local Store orders and delivery

- Verified the [listing](../../../FL-Website/app/data/story-gifts.json), Store search, standard and built demos and [editor](../Story%20editor/story-fields.js). Checked Chromium layouts at 320, 390, 820, 821 and 1366 pixels. Guest drafts stayed separate across five products. Signed-in edits restored after reload.
- On the [isolated stack](../../../FL-Website/docs/engineering/local-gift-development.md), simulated order 100594 had no PIN and used 20 questions with six choices each and a custom song. Order 100591 used a PIN with one question with two choices and the original waltz. Both reached Ready. An incorrect PIN exposed no scene and the correct retry worked.
- Compared private content and media order with each saved preview across the clean and versioned routes. Checked the girlfriend illustrations, correct and incorrect answers, 10/20 and 0/1 results, certificate downloads and retest. Removing a choice clears a now-invalid answer.
- The labelled demo made no private requests. Malformed fragments and rejected tokens showed no gift. The [SQL tests](../../../FL-Website/supabase/tests/birthday_year_exams.sql) covered expiry, validation and media ownership with rolled-back data. [Browser regressions](../../../FL-Website/tests/personalisation-journey.spec.ts) passed on desktop and emulated mobile.
- Both Mailpit messages used this gift’s email cover and clean link. Decoded the attachment and buyer download for each order. All four QR cards matched their own link.
- The local Pages Worker passed the [preview verifier](../../../FL-Website/scripts/verify-gift-preview.mjs) for `/`, `/v2/`, headers, social metadata and the 1200 × 630 JPEG. Local package identity `2b92a5d8ba3e82c33813bfdb9cdd50681bb4c3be545eba3192c6ec2c619b8605`.

## Production release

The [migration](../../../FL-Website/supabase/migrations/20261220150000_birthday_year_exams.sql) initially creates a disabled template. Production uses the registered [version 2 recipient](https://girlfriend-board-exam.foreverlink.online/). The public preview checks passed on both `/` and `/v2/`. See the [release record](../../../FL-Website/docs/history/releases/GIFTS-LAUNCH-20261220.json) for the product and cover IDs, deployment details and rollback procedure.
