(() => {
  if (window.__keyfixAIInstalled) return;
  window.__keyfixAIInstalled = true;

  const keyboard = globalThis.KeyFixKeyboard;
  if (!keyboard) throw new Error('KeyFix keyboard mapping did not load.');
  const locale = globalThis.KeyFixLocale;
  if (!locale) throw new Error('KeyFix language translations did not load.');

  let enabled = true;
  let suggestionsEnabled = true;
  let siteEnabled = true;
  let lastEditableTarget = null;
  let lastContextMenuTarget = null;
  let smartMode = true;
  let persianLayout = 'legacy';
  let language = locale.getDefaultLanguage();
  let timer = null;
  let bubble = null;
  let dismissedSignature = '';

  chrome.storage.sync.get({ suggestions: true, smartMode: true, language: null, persianLayout: 'legacy' }, data => {
    suggestionsEnabled = data.suggestions;
    enabled = suggestionsEnabled && siteEnabled;
    smartMode = data.smartMode;
    persianLayout = keyboard.normalizeLayout(data.persianLayout);
    language = locale.resolveLanguage(data.language);
  });
  chrome.storage.local.get({ disabledSites: [] }, data => {
    const disabledSites = Array.isArray(data.disabledSites) ? data.disabledSites : [];
    siteEnabled = !disabledSites.includes(location.hostname.toLowerCase());
    enabled = suggestionsEnabled && siteEnabled;
    if (!enabled) hide();
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.disabledSites) {
      const disabledSites = Array.isArray(changes.disabledSites.newValue) ? changes.disabledSites.newValue : [];
      siteEnabled = !disabledSites.includes(location.hostname.toLowerCase());
      enabled = suggestionsEnabled && siteEnabled;
      if (!enabled) hide();
      return;
    }
    if (area !== 'sync') return;
    if (changes.suggestions) {
      suggestionsEnabled = changes.suggestions.newValue;
      enabled = suggestionsEnabled && siteEnabled;
      if (!enabled) hide();
    }
    if (changes.smartMode) smartMode = changes.smartMode.newValue;
    if (changes.persianLayout) {
      persianLayout = keyboard.normalizeLayout(changes.persianLayout.newValue);
      hide();
    }
    if (changes.language) {
      language = locale.resolveLanguage(changes.language.newValue);
      hide();
    }
  });

  const controlSelector = 'textarea,input:not([type]),input[type=text],input[type=search],input[type=email],input[type=url],input[type=tel]';
  function getEditable(target) {
    if (!target || target.nodeType !== 1) return null;
    if (target.matches(controlSelector) && !target.matches('input[type=password],input[type=number],input[readonly],input[disabled],textarea[readonly],textarea[disabled]')) return target;
    const root = target.closest('[contenteditable="true"],[contenteditable="plaintext-only"],[role="textbox"]');
    if (root && !root.matches('[aria-disabled="true"],[aria-readonly="true"]')) return root;
    return null;
  }
  function isControl(el) { return el.matches(controlSelector); }
  document.addEventListener('focusin', event => {
    const editable = getEditable(event.target);
    if (editable) lastEditableTarget = editable;
  }, true);
  document.addEventListener('contextmenu', event => {
    const editable = getEditable(event.target);
    lastContextMenuTarget = editable;
    if (editable) lastEditableTarget = editable;
  }, true);

  function dispatchReplacementInput(el, text) {
    let event;
    try {
      event = new InputEvent('input', { bubbles: true, inputType: 'insertReplacementText', data: text });
    } catch (_) {
      event = new Event('input', { bubbles: true });
    }
    el.dispatchEvent(event);
  }

  // insertText usually participates in the editor's native undo history. If a browser/editor
  // rejects it, fall back to the standard DOM selection APIs and still emit an input event.
  function replaceControlRange(el, start, end, replacement) {
    const previous = el.value || '';
    const expected = previous.slice(0, start) + replacement + previous.slice(end);
    el.focus({ preventScroll: true });
    try {
      el.setSelectionRange(start, end);
      let inputSeen = false;
      const markInput = () => { inputSeen = true; };
      el.addEventListener('input', markInput, { once: true });
      document.execCommand('insertText', false, replacement);
      el.removeEventListener('input', markInput);
      if (el.value === expected) {
        if (!inputSeen) dispatchReplacementInput(el, replacement);
        return true;
      }
    } catch (_) {
      // Fall back below when insertText is unavailable.
    }
    el.setRangeText(replacement, start, end, 'end');
    dispatchReplacementInput(el, replacement);
    return true;
  }

  function replaceEditableRange(el, range, replacement) {
    if (!range || !el.contains(range.commonAncestorContainer) || !range.toString()) return false;
    el.focus({ preventScroll: true });
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    try {
      let inputSeen = false;
      const markInput = () => { inputSeen = true; };
      el.addEventListener('input', markInput, { once: true });
      const inserted = document.execCommand('insertText', false, replacement);
      el.removeEventListener('input', markInput);
      if (inserted) {
        if (!inputSeen) dispatchReplacementInput(el, replacement);
        return true;
      }
    } catch (_) {
      // Fall back below when insertText is unavailable.
    }
    range.deleteContents();
    const textNode = document.createTextNode(replacement);
    range.insertNode(textNode);
    const caret = document.createRange();
    caret.setStartAfter(textNode);
    caret.collapse(true);
    selection.removeAllRanges();
    selection.addRange(caret);
    dispatchReplacementInput(el, replacement);
    return true;
  }
  function getTextModel(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    let text = '';
    let node;
    while ((node = walker.nextNode())) {
      const value = node.textContent || '';
      if (!value) continue;
      nodes.push({ node, start: text.length, end: text.length + value.length });
      text += value;
    }
    return {
      text,
      offsetOf(container, offset) {
        if (container.nodeType === Node.TEXT_NODE) {
          const item = nodes.find(entry => entry.node === container);
          return item ? item.start + offset : null;
        }
        const range = document.createRange();
        range.selectNodeContents(root);
        range.setEnd(container, offset);
        return range.toString().length;
      },
      pointAt(offset, bias) {
        for (let index = 0; index < nodes.length; index += 1) {
          const item = nodes[index];
          if (offset > item.start && offset < item.end) {
            return { node: item.node, offset: offset - item.start };
          }
          if (offset === item.start && bias === 'right') {
            return { node: item.node, offset: 0 };
          }
          if (offset === item.end && bias === 'left') {
            return { node: item.node, offset: item.end - item.start };
          }
        }
        return null;
      }
    };
  }
  function getCandidate(el) {
    if (isControl(el)) {
      const value = el.value || '';
      const caret = typeof el.selectionStart === 'number' ? el.selectionStart : value.length;
      if (typeof el.selectionEnd === 'number' && el.selectionEnd !== caret) return null;
      const analysis = keyboard.analyzeAt(value, caret, smartMode, persianLayout);
      if (!analysis) return null;
      return { el, kind: 'control', ...analysis, sourceText: value };
    }
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0 || !selection.isCollapsed) return null;
    const caretRange = selection.getRangeAt(0);
    if (!el.contains(caretRange.startContainer)) return null;
    const model = getTextModel(el);
    const caret = model.offsetOf(caretRange.startContainer, caretRange.startOffset);
    if (caret === null) return null;
    const analysis = keyboard.analyzeAt(model.text, caret, smartMode, persianLayout);
    if (!analysis) return null;
    const start = model.pointAt(analysis.start, 'right');
    const end = model.pointAt(analysis.end, 'left');
    if (!start || !end) return null;
    const range = document.createRange();
    range.setStart(start.node, start.offset);
    range.setEnd(end.node, end.offset);
    return { el, kind: 'editable', range, ...analysis, sourceText: model.text };
  }
  function shouldSuggest(candidate) {
    return candidate.suggestible;
  }
  function hide() {
    if (bubble) bubble.remove();
    bubble = null;
  }
  function applyCandidate(candidate) {
    const el = candidate.el;
    if (!el.isConnected) { hide(); return; }
    if (candidate.kind === 'control') {
      const current = el.value || '';
      if (current.slice(candidate.start, candidate.end) !== candidate.original) { hide(); return; }
      replaceControlRange(el, candidate.start, candidate.end, candidate.replacement);
      hide();
      return;
    }
    const range = candidate.range;
    if (!range || range.toString() !== candidate.original) { hide(); return; }
    replaceEditableRange(el, range, candidate.replacement);
    hide();
  }
  function createBubble(candidate, signature) {
    hide();
    bubble = document.createElement('div');
    bubble.id = 'keyfix-suggestion';
    bubble.setAttribute('role', 'status');
    const icon = document.createElement('span'); icon.className = 'kf-icon'; icon.textContent = '✦';
    const copy = document.createElement('span'); copy.className = 'kf-copy';
    const strings = locale.messages[language];
    bubble.lang = language;
    bubble.dir = language === 'fa' ? 'rtl' : 'ltr';
    const title = document.createElement('span'); title.className = 'kf-title'; title.textContent = strings.suggestionTitle;
    const preview = document.createElement('span'); preview.className = 'kf-preview'; preview.textContent = candidate.replacement;
    copy.append(title, preview);
    const apply = document.createElement('button'); apply.className = 'kf-apply'; apply.type = 'button';
    apply.textContent = candidate.wordCount > 1 ? strings.fixPhrase : strings.fix;
    const dismiss = document.createElement('button'); dismiss.className = 'kf-dismiss'; dismiss.type = 'button'; dismiss.setAttribute('aria-label', strings.dismiss); dismiss.textContent = '×';
    apply.addEventListener('mousedown', e => e.preventDefault());
    dismiss.addEventListener('mousedown', e => e.preventDefault());
    apply.addEventListener('click', () => applyCandidate(candidate));
    dismiss.addEventListener('click', () => { dismissedSignature = signature; hide(); });
    bubble.append(icon, copy, apply, dismiss);
    document.documentElement.appendChild(bubble);
    const r = candidate.el.getBoundingClientRect();
    const width = bubble.offsetWidth, height = bubble.offsetHeight;
    const left = Math.max(10, Math.min(window.innerWidth - width - 10, r.left));
    let top = r.bottom + 7;
    if (top + height > window.innerHeight - 8) top = r.top - height - 7;
    top = Math.max(8, Math.min(window.innerHeight - height - 8, top));
    bubble.style.left = left + 'px';
    bubble.style.top = top + 'px';
  }
  document.addEventListener('input', event => {
    const el = getEditable(event.target);
    clearTimeout(timer);
    hide(); // Never leave a stale suggestion after the user changes the text.
    if (!enabled || !el) return;
    timer = setTimeout(() => {
      if (!enabled || !el.isConnected) return;
      const candidate = getCandidate(el);
      if (!candidate || !shouldSuggest(candidate)) { hide(); return; }
      const signature = `${candidate.direction}|${candidate.original}|${candidate.sourceText.slice(-48)}`;
      if (signature === dismissedSignature) return;
      createBubble(candidate, signature);
    }, 500);
  }, true);
  document.addEventListener('pointerdown', event => {
    if (bubble && !bubble.contains(event.target)) hide();
  }, true);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') hide();
  }, true);
  document.addEventListener('scroll', hide, true);
  window.addEventListener('resize', hide);

  function convertSelectionOrWord(requireSelection = false, contextTarget = null) {
    if (!siteEnabled) return;
    const selection = window.getSelection();
    if (requireSelection && (!contextTarget || !contextTarget.isConnected)) return;
    const active = contextTarget || getEditable(document.activeElement) ||
      getEditable(selection?.anchorNode?.parentElement) ||
      (lastEditableTarget?.isConnected ? lastEditableTarget : null);

    if (!active) return;

    if (isControl(active)) {
      const value = active.value || '';
      let start = typeof active.selectionStart === 'number' ? active.selectionStart : 0;
      let end = typeof active.selectionEnd === 'number' ? active.selectionEnd : start;
      if (start === end) {
        if (requireSelection) return;
        const candidate = getCandidate(active);
        if (!candidate) return;
        start = candidate.start;
        end = candidate.end;
      }
      const selected = value.slice(start, end);
      if (!selected) return;
      const converted = keyboard.convert(selected, keyboard.guessDirection(selected), persianLayout);
      replaceControlRange(active, start, end, converted);
      hide();
      return;
    }

    if (selection && !selection.isCollapsed && selection.rangeCount > 0 &&
        active.contains(selection.anchorNode) && active.contains(selection.focusNode)) {
      const range = selection.getRangeAt(0).cloneRange();
      const selected = range.toString();
      if (!selected) return;
      const converted = keyboard.convert(selected, keyboard.guessDirection(selected), persianLayout);
      replaceEditableRange(active, range, converted);
      hide();
      return;
    }

    if (requireSelection) return;
    const candidate = getCandidate(active);
    if (candidate) applyCandidate(candidate);
  }
  chrome.runtime.onMessage.addListener(message => {
    if (message?.type === 'KEYFIX_CONVERT_SELECTION') {
      const requireSelection = Boolean(message.requireSelection);
      const contextTarget = requireSelection ? lastContextMenuTarget : null;
      lastContextMenuTarget = null;
      convertSelectionOrWord(requireSelection, contextTarget);
    }
  });
})();
