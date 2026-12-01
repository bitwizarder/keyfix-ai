const $ = id => document.getElementById(id);
const source = $('source'), result = $('result'), notice = $('notice');
const keyboard = globalThis.KeyFixKeyboard;
const locale = globalThis.KeyFixLocale;
let language = locale.getDefaultLanguage();
let persianLayout = 'legacy';
let activeSiteHost = '';
let currentShortcut = '';
let shortcutCaptureActive = false;
let previousShortcut = '';
let shortcutKeyHandler = null;

function applyLanguage(nextLanguage) {
  language = locale.resolveLanguage(nextLanguage);
  const strings = locale.messages[language];
  const isPersian = language === 'fa';
  document.documentElement.lang = language;
  document.documentElement.dir = isPersian ? 'rtl' : 'ltr';

  for (const id of [
    'brandSubtitle', 'heroTitle', 'heroDescription', 'sourceLabel',
    'persianLayoutTitle', 'persianLayoutDescription',
    'resultLabel', 'suggestionsTitle', 'suggestionsDescription', 'smartModeTitle',
    'smartModeDescription', 'refreshHint', 'aboutLink',
    'siteSettingsTitle', 'siteSettingsDescription',
    'shortcutSettingsTitle', 'shortcutSettingsDescription'
  ]) {
    $(id).textContent = strings[id];
  }
  $('activeText').textContent = strings.active;
  $('source').placeholder = strings.sourcePlaceholder;
  $('persianLayout').options[0].textContent = strings.layoutLegacy;
  $('persianLayout').options[1].textContent = strings.layoutStandard;
  $('persianLayout').options[2].textContent = strings.layoutAuto;
  $('convertText').textContent = strings.convert;
  $('swap').title = strings.swapTitle;
  $('swap').setAttribute('aria-label', strings.swapTitle);
  $('result').placeholder = strings.resultPlaceholder;
  $('copy').textContent = strings.copy;
  $('copy').title = strings.copyTitle;
  $('privacyText').textContent = `🔒 ${strings.privacy}`;
  $('manageShortcut').textContent = strings.manageShortcut;
  $('shortcut').textContent = currentShortcut || strings.shortcut;
  $('languageToggle').textContent = strings.switchLanguage;
  $('languageToggle').title = strings.switchLanguageTitle;
  $('languageToggle').setAttribute('aria-label', strings.switchLanguageTitle);
}

function run(direction = null) {
  const value = source.value;
  if (!value.trim()) { notice.textContent = locale.messages[language].emptySource; result.value = ''; return; }
  const dir = direction || keyboard.guessDirection(value);
  result.value = keyboard.convert(value, dir, persianLayout);
  notice.textContent = dir === 'fa'
    ? locale.messages[language].convertedToPersian
    : locale.messages[language].convertedToEnglish;
}
$('convert').addEventListener('click', () => run());
$('swap').addEventListener('click', () => {
  if (!source.value.trim()) { notice.textContent = locale.messages[language].emptySource; return; }
  const inferred = keyboard.guessDirection(source.value);
  run(inferred === 'fa' ? 'en' : 'fa');
});
$('copy').addEventListener('click', async () => {
  if (!result.value) { notice.textContent = locale.messages[language].emptyResult; return; }
  try { await navigator.clipboard.writeText(result.value); notice.textContent = locale.messages[language].copied; }
  catch { result.focus(); result.select(); notice.textContent = locale.messages[language].copyFallback; }
});
function loadCurrentShortcut() {
  chrome.commands.getAll(commands => {
    const command = (commands || []).find(item => item.name === 'convert-selection');
    currentShortcut = command?.shortcut || '';
    $('manageShortcut').disabled = false;
    $('shortcut').textContent = currentShortcut || locale.messages[language].shortcutNotSet;
  });
}

function initializeSiteControl() {
  chrome.tabs.query({ active: true, lastFocusedWindow: true }, tabs => {
    const tabUrl = tabs?.[0]?.url;
    let parsed;
    try { parsed = new URL(tabUrl); } catch (_) { return; }
    if (!['http:', 'https:'].includes(parsed.protocol)) return;

    activeSiteHost = parsed.hostname.toLowerCase();
    $('siteSettings').hidden = false;
    $('siteHost').textContent = activeSiteHost;
    chrome.storage.local.get({ disabledSites: [] }, data => {
      const disabledSites = Array.isArray(data.disabledSites) ? data.disabledSites : [];
      $('siteEnabled').checked = !disabledSites.includes(activeSiteHost);
    });
  });
}

$('siteEnabled').addEventListener('change', event => {
  if (!activeSiteHost) return;
  chrome.storage.local.get({ disabledSites: [] }, data => {
    const disabledSites = new Set(Array.isArray(data.disabledSites) ? data.disabledSites : []);
    if (event.target.checked) disabledSites.delete(activeSiteHost);
    else disabledSites.add(activeSiteHost);
    chrome.storage.local.set({ disabledSites: [...disabledSites] }, () => {
      const strings = locale.messages[language];
      notice.textContent = event.target.checked ? strings.siteEnabled : strings.siteDisabled;
    });
  });
});

function openBrowserShortcutSettings() {
  const commandsApi = globalThis.browser?.commands;
  if (typeof commandsApi?.openShortcutSettings === 'function') {
    commandsApi.openShortcutSettings().catch(() => {});
    return;
  }
  const url = 'chrome://extensions/shortcuts';
  chrome.tabs.create({ url });
}

function restorePreviousShortcut() {
  if (!shortcutCaptureActive) return;
  shortcutCaptureActive = false;
  document.removeEventListener('keydown', shortcutKeyHandler, true);
  window.removeEventListener('blur', cancelShortcutCapture);
  const api = globalThis.browser?.commands;
  if (api?.update) {
    api.update({ name: 'convert-selection', shortcut: previousShortcut }).catch(() => {});
  }
  $('manageShortcut').textContent = locale.messages[language].manageShortcut;
  notice.textContent = locale.messages[language].shortcutCancelled;
}

function normalizeShortcutKey(event) {
  if (/^[a-z0-9]$/i.test(event.key)) return event.key.toUpperCase();
  if (/^F(?:[1-9]|1[0-9])$/.test(event.key)) return event.key.toUpperCase();
  const aliases = {
    ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right',
    PageUp: 'PageUp', PageDown: 'PageDown', Home: 'Home', End: 'End',
    Insert: 'Insert', Delete: 'Delete', ' ': 'Space', ',': 'Comma', '.': 'Period'
  };
  return aliases[event.key] || '';
}

async function commitCapturedShortcut(event) {
  if (event.key === 'Escape') {
    event.preventDefault();
    restorePreviousShortcut();
    return;
  }
  if (['Control', 'Shift', 'Alt', 'Meta'].includes(event.key)) return;
  const key = normalizeShortcutKey(event);
  const hasPrimaryModifier = event.ctrlKey || event.altKey || event.metaKey;
  if (!key || !hasPrimaryModifier || event.getModifierState?.('AltGraph')) {
    notice.textContent = locale.messages[language].shortcutInvalid;
    return;
  }

  event.preventDefault();
  event.stopPropagation();
  const parts = [];
  if (event.metaKey) parts.push('Command');
  else if (event.ctrlKey) parts.push('Ctrl');
  if (event.altKey) parts.push('Alt');
  if (event.shiftKey) parts.push('Shift');
  parts.push(key);
  if (parts.length > 3) {
    notice.textContent = locale.messages[language].shortcutInvalid;
    return;
  }
  const shortcut = parts.join('+');

  shortcutCaptureActive = false;
  document.removeEventListener('keydown', shortcutKeyHandler, true);
  window.removeEventListener('blur', cancelShortcutCapture);
  try {
    await globalThis.browser.commands.update({ name: 'convert-selection', shortcut });
    loadCurrentShortcut();
    $('manageShortcut').textContent = locale.messages[language].manageShortcut;
    notice.textContent = locale.messages[language].shortcutChanged;
  } catch (_) {
    try {
      await globalThis.browser.commands.update({ name: 'convert-selection', shortcut: previousShortcut });
    } catch (_) {}
    loadCurrentShortcut();
    $('manageShortcut').textContent = locale.messages[language].manageShortcut;
    notice.textContent = locale.messages[language].shortcutUnavailable;
  }
}

function cancelShortcutCapture() {
  restorePreviousShortcut();
}

$('manageShortcut').addEventListener('click', async () => {
  const commandApi = globalThis.browser?.commands;
  if (typeof commandApi?.update !== 'function') {
    openBrowserShortcutSettings();
    return;
  }
  if (shortcutCaptureActive) {
    restorePreviousShortcut();
    return;
  }

  previousShortcut = currentShortcut;
  try {
    // Temporarily clear the current binding so it cannot intercept the keys being recorded.
    await commandApi.update({ name: 'convert-selection', shortcut: '' });
    shortcutCaptureActive = true;
    $('manageShortcut').textContent = locale.messages[language].pressShortcut;
    notice.textContent = locale.messages[language].pressShortcut;
    shortcutKeyHandler = event => { void commitCapturedShortcut(event); };
    document.addEventListener('keydown', shortcutKeyHandler, true);
    window.addEventListener('blur', cancelShortcutCapture, { once: true });
  } catch (_) {
    openBrowserShortcutSettings();
  }
});

chrome.storage.sync.get({ suggestions: true, smartMode: true, language: null, persianLayout: 'legacy' }, data => {
  $('suggestions').checked = data.suggestions;
  $('smartMode').checked = data.smartMode;
  persianLayout = keyboard.normalizeLayout(data.persianLayout);
  $('persianLayout').value = persianLayout;
  applyLanguage(data.language);
});
initializeSiteControl();
loadCurrentShortcut();
$('persianLayout').addEventListener('change', e => {
  persianLayout = keyboard.normalizeLayout(e.target.value);
  chrome.storage.sync.set({ persianLayout });
  notice.textContent = locale.messages[language].layoutSaved;
});
$('languageToggle').addEventListener('click', () => {
  const nextLanguage = language === 'fa' ? 'en' : 'fa';
  applyLanguage(nextLanguage);
  chrome.storage.sync.set({ language: nextLanguage });
  notice.textContent = '';
});
$('suggestions').addEventListener('change', e => {
  chrome.storage.sync.set({ suggestions: e.target.checked });
  notice.textContent = e.target.checked
    ? locale.messages[language].suggestionsOn
    : locale.messages[language].suggestionsOff;
});
$('smartMode').addEventListener('change', e => {
  chrome.storage.sync.set({ smartMode: e.target.checked });
  notice.textContent = e.target.checked
    ? locale.messages[language].smartModeOn
    : locale.messages[language].smartModeOff;
});
