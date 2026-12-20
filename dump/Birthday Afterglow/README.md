# Birthday Afterglow

Open **[Birthday-Afterglow.html](Birthday-Afterglow.html)** in a browser with JavaScript enabled. The file includes the gift, fonts, music and photos and works offline. Some phones show a static file preview. Open the file in a browser to play the gift.

## Play

- Tap the envelope. Pull the star down or tap it to turn on the lights. Try popping a balloon.
- Swipe down the cake or tap it to cut. Think of a wish, then tap each flame or swipe across all four. No microphone is needed.
- Swipe the prints or use the arrows. Tap the front print to see the whole photo and caption.
- Open the letter and tap **One last thing**. Tap the star or the sky for more fireworks.
- The music button controls the soundtrack and sound effects. Back keeps completed activities. Replay resets the surprise.

Tab moves between controls. Enter or Space activates a focused control. The left and right arrow keys browse photos. Escape closes the large photo. The gift follows the device’s reduced motion preference.

## Personalise

1. Edit `config.js` to change the names, birthday date, music, photos, captions, letter and closing line. The included people and messages are fictional.
2. Put the replacement media in `assets/` and change the paths in the config. Keep at least one memory. Square photos and short captions work best on the prints. Set `music` to an empty string for silence.
3. Open `index.html` to preview your changes. Run `node build-portable.mjs` in this folder with a recent Node.js version to refresh **Birthday-Afterglow.html**. No package installation is required.

Anyone who receives the HTML file can access the included photos and messages.

## Credits

The [DilSeCraft birthday surprise](https://dilsecraft.com/gifts/demo/birthday?variety=surprise) inspired the sequence. The envelope, star, room and cake are drawn and animated in `decor.js`, `style.css` and `script.js`. See [Artwork and prompts](ARTWORK.md) for the sample photographs and the previous illustrations. The original music-box, piano and strings loop is in `assets/starlight.mp3`. Font licences are in `assets/fonts/` and embedded in the portable file.
