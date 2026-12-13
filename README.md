# Word Quest

A sight-word reading game for young readers. A big word appears, the child taps **Say it!** and reads it aloud, and the browser's speech recognition checks it. A grown-up can always overrule with ✓ / ✗.

**Play:** https://mckornfield.github.io/sight-words

## Features

- Three original themed worlds (Unicorn Meadow, Hero Squad, Pocket Critters) with procedurally drawn SVG stickers. One sticker for every 5 right answers.
- Lenient checking: homophones count (to/two/too, I/eye…), and words of 5 or more letters allow one letter of difference.
- Spaced repetition: a word read right comes back after 1 minute, 10 minutes, 1 day, 3 days, a week, then 3 weeks. A miss brings it back right away. Three right answers over time make it "Got it".
- Rewards: a new friend takes 10 right words, then 2 more each time. A word she has got teaches the pet a trick. Number words and big/little are helper words (dashed chips) that change the next trick ("three" + "run"); little words like "is" and "the" get no trick.
- Grown-ups panel: per-word stats, Dolch word lists (pre-primer, primer, first grade) plus custom words, settings, reset, and backup/restore as a JSON file.

## Requirements

- Safari (iPhone, iPad, Mac), Chrome or Edge. Firefox has no speech recognition, but the ✓ / ✗ buttons work there.
- The page must be served over HTTPS for the mic to work. GitHub Pages does this.
- **iPhone/iPad:** turn on Dictation (Settings → General → Keyboard → Enable Dictation), and allow the microphone when asked.

## Recording your own voice for the words

By default the game reads words in the computer's voice. To use your own voice instead:

1. Install ffmpeg once: `brew install ffmpeg`.
2. From the project folder run `python3 tools/record.py`. It opens a recorder page in your browser (allow the microphone).
3. For each word: press **Space** to start, say the word, press **Space** to stop. You hear it played back. **Enter** keeps it and moves to the next word, **R** records it again. Words from your custom list can be added at the bottom of the page.
4. Each clip is trimmed, evened out in volume and saved as a small mono mp3 (about 7 KB) in `audio/`, along with `audio/manifest.json`.
5. Commit the `audio/` folder and push. The game plays your recording for any word that has one, and uses the computer voice for the rest. You can record a few words at a time and push whenever.

The recorder only runs on your computer (`localhost`); it is not part of the published site.

## Development

There is no build step: `index.html` (markup), `style.css` and `app.js` are served as they are. Open `index.html` or serve the folder (`python3 -m http.server`). If you add a file, add it to the copy line in `.github/workflows/pages.yml` too. Progress is saved in `localStorage` under `wordquest-v1`. Keep that key and its data shape backward-compatible.

Add `#debug` to the URL (`…/sight-words/#debug`) to show a speech log on the page: recognizer events, every alternative it heard, and errors. This is useful on an iPhone, which has no console.

Pushing to `main` deploys to GitHub Pages through `.github/workflows/pages.yml`.
