# Editor tests

These tests drive the built editor in real browsers, the way people use it: key presses, typed text, `insertText`,
keyboard compositions, taps, paste, open and save.

```sh
npm run build
npx playwright install chromium firefox webkit
npx playwright test
```

`npx playwright test --project=webkit-390` runs 1 project, and `-g "til"` the tests whose names match.
`EDITOR_URL=https://openkannada.org npx playwright test` runs them against the live site.
`EDITOR_NEXT=1` runs them on the ProseMirror editor (`?editor=next`), and `TYPING_NEXT=1` with suggestions from the
typing engine (`?typing=next`) in place of the word list. CI runs today's editor and ProseMirror with the word list, and
ProseMirror with the typing engine. `npm test` compares the 2 sources of suggestions on the Dakshina test words.

## What runs where

| Project | Browser | Size | Runs |
| --- | --- | --- | --- |
| chromium-1280, firefox-1280, webkit-1280 | Chromium, Firefox, WebKit | 1280 wide | everything |
| chromium-360, webkit-390 | Chromium, WebKit with touch | 360 and 390 wide | everything |
| chromium-1440, chromium-1920 | Chromium | 1440 and 1920 wide | layout checks |
| chromium-1280-dark, webkit-390-dark | Chromium, WebKit | 1280 and 390 wide, dark | layout checks |

The layout checks are the tests tagged `@layout`. After each step they measure the toolbar, the band that hides text
under it, the suggestions and the caret line, and fail when:

- the caret line is off screen or under the toolbar, the band or the suggestions;
- the suggestions cover the toolbar;
- any text shows under the toolbar without the band hiding it.

## The files

- `editor.ts`: opening the editor, choosing a mode, reading the text, opening and saving files, and measuring the
  layout. Its `test` fails any test with an uncaught exception or a console error on the page.
- `typing.spec.ts`: every mode, the first letter, input methods, Backspace, Enter, punctuation, undo and redo, and
  switching mode mid-word.
- `suggest.spec.ts`: what English-letter typing suggests, choosing by click, tap, Tab and Space, and the picks the
  typing engine keeps.
- `files.spec.ts`: paste, open, save and reopen in every format, the 2002 sample, F8 and the fix card, and keeping
  the text across a reload.
- `open.spec.ts`: Word (.docx, .doc and RTF), text and web pages in Nudi and in each text encoding; files that
  cannot open (cut short, garbled, locked, empty, PDF, Word 95, Excel, a picture renamed .txt), which must say why
  and leave the text as it was; a 40 MB file; and Convert on text that is not in a legacy font.
- `spell.spec.ts`: spell check: marks for misspelled words, picking a suggestion, F8, Add to dictionary across a
  reload, the off switch in the menu, and an editor whose speller fails to load.
- `find.spec.ts`: find and replace on the ProseMirror editor: every spelling kannadi's search form treats as the same,
  whole aksharas, Replace and Replace all as 1 undo step, the bar's keys, phones and the Kannada page.
- `layout.spec.ts`: the layout checks, and the Kannada editor at `/kn/`.
- `a11y.spec.ts`: an axe scan, names for screen readers, focus order and keyboard-only use.
