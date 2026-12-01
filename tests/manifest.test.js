const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
const packageJson = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const targets = ['chromium', 'firefox'];

function getManifest(target) {
  return JSON.parse(
    fs.readFileSync(path.join(root, 'manifests', `${target}.json`), 'utf8')
  );
}

test('browser manifest templates point to existing shared extension files', () => {
  for (const target of targets) {
    const manifest = getManifest(target);
    const referencedFiles = [
      manifest.background.service_worker,
      ...(manifest.background.scripts || []),
      manifest.action.default_popup,
      ...manifest.content_scripts.flatMap(script => [...script.js, ...script.css]),
      ...Object.values(manifest.icons),
      ...Object.values(manifest.action.default_icon)
    ].filter(Boolean);

    for (const file of referencedFiles) {
      assert.equal(fs.existsSync(path.join(root, file)), true, `${target}: missing ${file}`);
    }
  }
});

test('both browser manifests load keyboard and locale helpers before content.js', () => {
  for (const target of targets) {
    const manifest = getManifest(target);
    for (const script of manifest.content_scripts) {
      assert.ok(
        script.js.indexOf('keyboard.js') < script.js.indexOf('language.js') &&
          script.js.indexOf('language.js') < script.js.indexOf('content.js'),
        `${target}: keyboard.js and language.js must load before content.js`
      );
    }
  }
});

test('browser manifest templates use the package version and intended shortcut', () => {
  for (const target of targets) {
    const manifest = getManifest(target);
    assert.equal(manifest.version, packageJson.version);
    assert.ok(manifest.permissions.includes('contextMenus'));
    assert.equal(manifest.commands['convert-selection'].suggested_key.default, 'Ctrl+Shift+Y');
    assert.equal(manifest.default_locale, 'en');
  }
});

test('Firefox and Chromium use their respective Manifest V3 background models', () => {
  const chromium = getManifest('chromium');
  const firefox = getManifest('firefox');

  assert.equal(chromium.background.service_worker, 'background.js');
  assert.deepEqual(firefox.background.scripts, ['background.js']);
  assert.equal(firefox.browser_specific_settings.gecko.id, 'keyfix-ai@bitwizarder.dev');
  assert.deepEqual(firefox.browser_specific_settings.gecko.data_collection_permissions.required, ['none']);
});

test('default locale and localized manifest messages are valid', () => {
  for (const target of targets) {
    const manifest = getManifest(target);
    assert.equal(manifest.default_locale, 'en');
  }

  for (const language of ['en', 'fa']) {
    const messages = JSON.parse(
      fs.readFileSync(path.join(root, '_locales', language, 'messages.json'), 'utf8')
    );
    for (const key of ['extensionName', 'extensionDescription', 'convertSelectionCommand', 'contextMenuTitle']) {
      assert.equal(typeof messages[key]?.message, 'string', `Missing ${language}.${key}`);
    }
  }
});

test('build script creates both browser distributions with matching manifests', () => {
  const result = spawnSync(process.execPath, ['scripts/build.mjs', 'all'], {
    cwd: root,
    encoding: 'utf8'
  });
  assert.equal(result.status, 0, result.stderr || result.stdout);

  for (const target of targets) {
    const outputDir = path.join(root, 'dist', target);
    const manifest = JSON.parse(fs.readFileSync(path.join(outputDir, 'manifest.json'), 'utf8'));
    assert.equal(manifest.version, packageJson.version);
    assert.ok(manifest.permissions.includes('contextMenus'));
    assert.equal(fs.existsSync(path.join(outputDir, 'about.html')), true);
    assert.equal(fs.existsSync(path.join(outputDir, 'keyboard.js')), true);
  }
});
