# Word Quest

A sight-word reading game for young readers. A big word appears, the child taps **Say it!** and reads it aloud, and the browser's speech recognition checks it. A grown-up can always overrule with ✓ / ✗.

**Play:** https://mckornfield.github.io/sight-words

## Features

- Three original themed worlds (Unicorn Meadow, Hero Squad, Pocket Critters) with procedurally drawn SVG stickers. One sticker for every 5 right answers.
- Lenient checking: homophones count (to/two/too, I/eye…), and words of 5 or more letters allow one letter of difference.
- Weighted practice: missed words come up more often, and words read right 3 times in a row come up less often.
- Grown-ups panel: per-word stats, Dolch word lists (pre-primer, primer, first grade) plus custom words, settings, reset, and backup/restore as a JSON file.

## Requirements

- Safari (iPhone, iPad, Mac), Chrome or Edge. Firefox has no speech recognition, but the ✓ / ✗ buttons work there.
- The page must be served over HTTPS for the mic to work. GitHub Pages does this.
- **iPhone/iPad:** turn on Dictation (Settings → General → Keyboard → Enable Dictation), and allow the microphone when asked.

## Development

There is no build step: `index.html` (markup), `style.css` and `app.js` are served as they are. Open `index.html` or serve the folder (`python3 -m http.server`). If you add a file, add it to the copy line in `.github/workflows/pages.yml` too. Progress is saved in `localStorage` under `wordquest-v1`. Keep that key and its data shape backward-compatible.

Add `#debug` to the URL (`…/sight-words/#debug`) to show a speech log on the page: recognizer events, every alternative it heard, and errors. This is useful on an iPhone, which has no console.

Pushing to `main` deploys to GitHub Pages through `.github/workflows/pages.yml`.
