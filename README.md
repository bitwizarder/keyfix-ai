# KeyFix AI

A lightweight cross-browser extension that detects text typed with the wrong keyboard layout and suggests a local correction in Persian or English.

> Despite the product name, KeyFix AI does not use a cloud AI service. Text analysis and conversion run locally in your browser.

[راهنمای فارسی](README-fa.md)

## Features

- Detects likely Persian text typed with an English keyboard layout and English text typed with a Persian layout.
- Supports Windows Persian Legacy and Persian Standard (ISIRI 9147) layouts, plus automatic layout selection.
- Suggests a correction for the phrase around the caret instead of limiting the suggestion to the last word.
- Can correct a single-character typo in a recognized word, including an extra repeated character.
- Lets you accept or dismiss suggestions without changing surrounding text.
- Includes a popup converter, a right-click action for selected text in supported editors, and the `Ctrl+Shift+Y` default shortcut for selected text or the phrase near the caret.
- Lets you disable KeyFix AI features on individual websites.
- Provides a Persian and English interface, a shortcut manager, and remembers your preferences.
- Keeps text on-device; no analytics, remote API, or account is used.

## Screenshots

| Persian interface | English interface |
| --- | --- |
| ![KeyFix AI popup in Persian](docs/screenshots/popup-fa.png) | ![KeyFix AI popup in English](docs/screenshots/popup-en.png) |

| Persian typing suggestion | English typing suggestion |
| --- | --- |
| ![Persian correction suggestion in a text field](docs/screenshots/suggestion-fa.png) | ![English correction suggestion in a text field](docs/screenshots/suggestion-en.png) |

## Supported browsers

- Firefox (Manifest V3)
- Chrome and Chromium-based browsers (Manifest V3)

The project shares its application code and generates a browser-specific manifest and distribution for each target.

## Build for development

Requires Node.js 22 or newer. There are no npm dependencies.

```sh
npm test
npm run check
npm run build:all
```

Load an unpacked build:

- **Chrome / Chromium:** open `chrome://extensions`, enable Developer mode, and load `dist/chromium`.
- **Firefox:** open `about:debugging#/runtime/this-firefox`, choose **Load Temporary Add-on**, and select `dist/firefox/manifest.json`.

Refresh pages that were already open before installing or reloading the extension.

## Use

- Type in a supported text field. If the current phrase looks like text entered with the wrong layout, a suggestion appears after a short pause.
- Select **Fix** or **Fix phrase** to apply it, or dismiss the suggestion.
- Open the extension popup to convert text manually.
- Use `Ctrl+Shift+Y` to convert selected text, or the phrase near the caret when there is no selection. The shortcut can be changed in the browser's extension-shortcut settings.
- Choose the Persian Legacy, Persian Standard (ISIRI 9147), or automatic keyboard layout mode in the popup.
- Turn off **Smart detection** in the popup to see more suggestions. This can also increase false positives.
- Use the website toggle to disable suggestions on the current site only.
- Change the shortcut from the popup: Firefox can record a new shortcut where supported; Chromium opens its built-in shortcut settings.

The built-in word lists are intentionally limited. KeyFix AI is a keyboard-layout helper, not a general-purpose spell checker, translator, or grammar checker. Unknown words and longer typos may not be recognized.

## Limitations

The extension cannot run on protected browser pages such as browser settings, extension stores, and internal pages. The context-menu action only edits selected text inside supported editable fields; it does not rewrite ordinary webpage paragraphs. Some canvas-based and custom editors may not expose editable text to extensions. Undo history is preserved when the browser/editor accepts the native `insertText` editing command; fallback editing paths may not be undoable in every custom editor.

## Privacy and permissions

KeyFix AI processes text locally and does not transmit page text. Its content script runs on HTTP and HTTPS pages to offer suggestions in editable fields.

- `storage`: saves preferences and the local list of excluded websites.
- `activeTab`: lets the popup identify the current website after the user opens it.
- `contextMenus`: adds the selected-text action to the right-click menu.

## Development

The GitHub Actions workflow runs the test suite, JavaScript syntax checks, and browser build checks on pushes and pull requests.

## Licensing

- Extension source code: [MIT License](LICENSE).
- Bundled Vazirmatn font files: [SIL Open Font License 1.1](fonts/OFL.txt).

The source-code license does not replace or change the font's separate license.
