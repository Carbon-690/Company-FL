# I Miss You

Open [I-Miss-You.html](I-Miss-You.html) in a browser. This single file includes the interactive night sky, music, story and fonts. It works offline. On Android, choose a browser that runs JavaScript if a file viewer shows a static page.

## Take a walk through the gift

Tap the moon for a shooting star, then **Step inside**. Swipe across the sky or use the arrows at the bottom center to move between the nine scenes. You can return to an earlier moment without losing your place in the letter or the stars you lit.

- Break the seal, then choose **Keep reading** to unfold the second half of the letter.
- Tap stars one by one or trace all eleven to reveal the couple’s initials.
- Turn over the pictures and open the little envelopes. Use the close button, tap outside or press Escape to put one back.
- Tap the record to pause or play. Turn it by hand to move through the song, or use the slider. The top-right button controls the music and the chimes together.
- Count the stars, flick the paper plane or tap **Fly my wish**, then follow the light to sunrise. On the last scene, the replay button replaces the forward arrow and resets the story.

All interactions stay in this reading. Wishes are never transmitted. The gift respects the system’s reduced-motion setting, and each drag gesture has a tap or keyboard alternative.

## Personalise the sample

The story and the names Riya and Aarav are examples. Edit [config.js](config.js) to make a copy. These are the fields in this local gift.

| What to change | Key | Where it appears |
|---|---|---|
| Recipient and sender | `recipient`, `sender` | Cover, letter and closing. Use short display names. |
| Welcome and sign-off | `introduction`, `closing` | First and last pages. Each can be a sentence or two. |
| Letter | `date`, `letter` | Page 2. A date label and a list of paragraphs. |
| Constellation | `stars` | Page 3. Keep eleven short messages, one per star. |
| Illustrated cards | `reminders` | Page 4. Keep the six captions short. The third value is the full message. |
| Music | `music` | Page 5 and background player. Use a local MP3 file in assets plus its title and dedication. |
| Open when | `letters` | Page 6. Each of the five envelopes has a short occasion and a message. |

Run `node build-portable.mjs` from this folder after editing to update the self-contained HTML. No dependencies are required. Anyone with the file can read all its contents.

For a local preview of the editable version run `python3 -m http.server 8763 --bind 127.0.0.1` in this folder and open [the preview](http://127.0.0.1:8763/). This is a standalone gift with no server-side personalisation or tracking.

The [DilSeCraft demo](https://dilsecraft.com/gifts/demo/miss-you?variety=classic) inspired the chapter ideas. See [artwork and prompts](ARTWORK.md) for the illustrations and music.
