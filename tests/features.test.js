const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const chromium = JSON.parse(read('manifests/chromium.json'));
const firefox = JSON.parse(read('manifests/firefox.json'));
const background = read('background.js');
const content = read('content.js');
const popup = read('popup.html');
const popupJs = read('popup.js');
const locale = read('language.js');

test('both browser manifests request contextMenus without broad host permissions', () => {
  for (const manifest of [chromium, firefox]) {
    assert.ok(manifest.permissions.includes('contextMenus'));
    assert.ok(manifest.permissions.includes('storage'));
    assert.equal('host_permissions' in manifest, false);
  }
});

test('background registers a localized selection-only context menu and targets the clicked frame', () => {
  assert.match(background, /contexts:\s*\['selection'\]/);
  assert.match(background, /chrome\.i18n\.getMessage\('contextMenuTitle'\)/);
  assert.match(background, /requireSelection:\s*true/);
  assert.match(background, /frameId:\s*info\.frameId/);
});

test('content script maintains per-site exclusions in local storage', () => {
  assert.match(content, /chrome\.storage\.local\.get\(\{ disabledSites: \[\] \}/);
  assert.match(content, /changes\.disabledSites/);
  assert.match(content, /lastContextMenuTarget = editable/);
  assert.match(content, /if \(requireSelection && \(!contextTarget \|\| !contextTarget\.isConnected\)\) return/);
  assert.match(content, /location\.hostname\.toLowerCase\(\)/);
  assert.match(content, /if \(!siteEnabled\) return;/);
});

test('editable replacements prefer native insertText for undo history and retain a fallback', () => {
  assert.match(content, /document\.execCommand\('insertText', false, replacement\)/);
  assert.match(content, /setRangeText\(replacement, start, end, 'end'\)/);
  assert.match(content, /range\.deleteContents\(\)/);
});

test('popup exposes website and shortcut controls', () => {
  assert.match(popup, /id="siteSettings"/);
  assert.match(popup, /id="siteEnabled"/);
  assert.match(popup, /id="manageShortcut"/);
  assert.match(popup, /id="manageShortcut"[^>]*disabled/);
  assert.match(popupJs, /chrome\.storage\.local\.set\(\{ disabledSites:/);
  assert.match(popupJs, /chrome:\/\/extensions\/shortcuts/);
  assert.match(popupJs, /browser\.commands\.update/);
  assert.match(popupJs, /openShortcutSettings/);
  assert.match(popupJs, /parts\.length > 3/);
});

test('Persian and English translations contain all new popup keys', () => {
  const api = require('../language.js');
  const keys = [
    'siteSettingsTitle', 'siteSettingsDescription', 'shortcutSettingsTitle',
    'shortcutSettingsDescription', 'manageShortcut', 'pressShortcut',
    'shortcutChanged', 'shortcutCancelled', 'shortcutInvalid',
    'shortcutUnavailable', 'shortcutNotSet', 'siteEnabled', 'siteDisabled'
  ];
  for (const language of ['fa', 'en']) {
    for (const key of keys) {
      assert.equal(typeof api.messages[language][key], 'string', `${language}.${key}`);
      assert.ok(api.messages[language][key].length > 0, `${language}.${key}`);
    }
  }
});
