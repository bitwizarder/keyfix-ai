// Shared background entry point for Firefox and Chromium Manifest V3.
const KEYFIX_MENU_ID = 'keyfix-ai-fix-selection';

function createKeyFixContextMenu() {
  try {
    chrome.contextMenus.removeAll(() => {
      // Read lastError so expected startup races do not become unhandled errors.
      void chrome.runtime.lastError;
      chrome.contextMenus.create({
        id: KEYFIX_MENU_ID,
        title: chrome.i18n.getMessage('contextMenuTitle') || 'Fix selected text with KeyFix AI',
        contexts: ['selection']
      }, () => {
        void chrome.runtime.lastError;
      });
    });
  } catch (_) {
    // Context menus may be unavailable on restricted browser surfaces.
  }
}

chrome.runtime.onInstalled.addListener(createKeyFixContextMenu);
chrome.runtime.onStartup.addListener(createKeyFixContextMenu);

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== KEYFIX_MENU_ID || tab?.id == null) return;

  const target = Number.isInteger(info.frameId) ? { frameId: info.frameId } : {};
  const message = {
    type: 'KEYFIX_CONVERT_SELECTION',
    requireSelection: true,
    selectionText: info.selectionText || ''
  };

  try {
    const pending = chrome.tabs.sendMessage(tab.id, message, target);
    pending?.catch?.(() => {
      // Protected pages and frames without the content script are intentionally ignored.
    });
  } catch (_) {
    // Protected pages and frames without the content script are intentionally ignored.
  }
});

// Keyboard shortcut handler. The content script performs the edit locally.
chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'convert-selection') return;
  try {
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    if (tab?.id == null) return;
    await chrome.tabs.sendMessage(tab.id, { type: 'KEYFIX_CONVERT_SELECTION' });
  } catch (_) {
    // Restricted browser pages and pages without the content script are intentionally ignored.
  }
});
