const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
const popupCss = fs.readFileSync(path.join(root, 'popup.css'), 'utf8');
const popupHtml = fs.readFileSync(path.join(root, 'popup.html'), 'utf8');
const popupJs = fs.readFileSync(path.join(root, 'popup.js'), 'utf8');
const languageJs = fs.readFileSync(path.join(root, 'language.js'), 'utf8');

test('popup applies its bundled font directly to body against generic injected body rules', () => {
  assert.match(popupCss, /--ui-font:\s*"Vazirmatn"/);
  assert.match(popupCss, /html\s+body\s*\{[^}]*font-family:\s*var\(--ui-font\)/s);
  assert.match(popupCss, /html\[lang="en"\]\s*\{[^}]*--ui-font:\s*Arial/s);
});

test('popup maps the visible status label to the existing active localization key', () => {
  assert.match(popupJs, /\$\('activeText'\)\.textContent\s*=\s*strings\.active/);
  assert.match(languageJs, /active:\s*'فعال'/);
  assert.match(languageJs, /active:\s*'Active'/);
});

test('swap control uses a centered inline SVG instead of a font glyph', () => {
  assert.match(popupHtml, /id="swap"[\s\S]*?<svg[\s\S]*?viewBox="0 0 24 24"/);
  assert.doesNotMatch(popupHtml, /id="swap"[^>]*>\s*⇄\s*</);
  assert.match(popupCss, /\.secondary\s*\{[^}]*display:\s*inline-flex[^}]*align-items:\s*center[^}]*justify-content:\s*center/s);
});

test('read-only result textarea cannot be resized', () => {
  assert.match(popupCss, /#result\s*\{[^}]*resize:\s*none/s);
});
