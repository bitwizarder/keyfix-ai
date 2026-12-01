(() => {
  const $ = id => document.getElementById(id);
  const browserApi = globalThis.browser || globalThis.chrome;
  const manifest = browserApi?.runtime?.getManifest?.();
  let language = 'en';

  function applyLanguage(nextLanguage) {
    language = globalThis.KeyFixLocale.resolveLanguage(nextLanguage);
    const strings = globalThis.KeyFixLocale.messages[language];
    const isPersian = language === 'fa';

    document.documentElement.lang = language;
    document.documentElement.dir = isPersian ? 'rtl' : 'ltr';
    document.title = isPersian ? 'درباره KeyFix AI' : 'About KeyFix AI';

    for (const id of [
      'aboutEyebrow', 'aboutTitle', 'aboutDescription', 'versionLabel',
      'developerLabel', 'developerName', 'developerRole', 'developerBio',
      'githubButtonText', 'contactButtonText', 'privacyHeading', 'privacyLocal',
      'privacyNoTracking', 'privacySettings', 'aboutFooter'
    ]) {
      $(id).textContent = strings[id];
    }

    $('languageToggle').textContent = strings.aboutLanguageButton;
    $('headerSubtitle').textContent = isPersian ? 'اصلاح زبان صفحه‌کلید' : 'Keyboard Layout Fixer';
    $('versionValue').textContent = manifest?.version || '1.0.0';
  }

  function saveLanguage(nextLanguage) {
    try {
      const pending = browserApi?.storage?.sync?.set({ language: nextLanguage });
      pending?.catch?.(() => {});
    } catch (_) {
      // The page remains usable even if preference storage is unavailable.
    }
  }

  $('languageToggle').addEventListener('click', () => {
    const nextLanguage = language === 'fa' ? 'en' : 'fa';
    applyLanguage(nextLanguage);
    saveLanguage(nextLanguage);
  });

  async function initialize() {
    try {
      const data = await browserApi.storage.sync.get({ language: null });
      applyLanguage(data?.language);
    } catch (_) {
      applyLanguage(globalThis.KeyFixLocale.getDefaultLanguage());
    }
  }

  initialize();
})();
