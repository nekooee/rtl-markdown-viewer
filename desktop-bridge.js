(function () {
  if (!window.__TAURI__ || !window.__TAURI__.core) return;

  const invoke = window.__TAURI__.core.invoke;
  const editor = document.getElementById('editor');
  const actions = document.querySelector('.toolbar-actions');
  const titleEl = document.querySelector('.toolbar-title');
  const appEl = document.getElementById('app');
  const toolbar = document.querySelector('.toolbar');
  if (!editor || !actions || !toolbar || !appEl) return;

  const TABS_KEY = 'rtl-md-viewer-tabs-v1';
  const MAX_TAB_TITLE = 28;

  /** @type {{ id: string, path: string|null, content: string, baseline: string }[]} */
  let tabs = [];
  let activeId = null;
  let persistTimer = null;
  let applyingTab = false;
  let untitledSeq = 1;

  const tabBar = document.createElement('div');
  tabBar.className = 'tab-bar';
  tabBar.setAttribute('role', 'tablist');
  tabBar.setAttribute('aria-label', 'Open documents');

  const tabList = document.createElement('div');
  tabList.className = 'tab-list';
  tabBar.appendChild(tabList);

  const newTabBtn = document.createElement('button');
  newTabBtn.type = 'button';
  newTabBtn.className = 'tab-new';
  newTabBtn.title = 'New tab (Ctrl+N)';
  newTabBtn.setAttribute('aria-label', 'New tab');
  newTabBtn.textContent = '+';
  tabBar.appendChild(newTabBtn);

  toolbar.insertAdjacentElement('afterend', tabBar);
  if (titleEl) titleEl.classList.add('is-desktop-hidden');

  const ctxMenu = document.createElement('div');
  ctxMenu.className = 'tab-ctx';
  ctxMenu.hidden = true;
  ctxMenu.innerHTML =
    '<button type="button" data-act="close-this">Close this tab</button>' +
    '<button type="button" data-act="close-others">Close other tabs</button>' +
    '<button type="button" data-act="close-all">Close all</button>';
  document.body.appendChild(ctxMenu);
  let ctxTabId = null;

  function uid() {
    return 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function fileNameFromPath(path) {
    if (!path) return '';
    const parts = String(path).replace(/\\/g, '/').split('/');
    return parts[parts.length - 1] || path;
  }

  function truncateTitle(name) {
    const s = String(name || '');
    if (s.length <= MAX_TAB_TITLE) return s;
    return s.slice(0, MAX_TAB_TITLE - 1) + '…';
  }

  function activeTab() {
    return tabs.find(function (t) { return t.id === activeId; }) || null;
  }

  function isDirty(tab) {
    return !!tab && tab.content !== tab.baseline;
  }

  function anyDirty(list) {
    return (list || tabs).some(isDirty);
  }

  function tabLabel(tab) {
    const name = tab.path ? fileNameFromPath(tab.path) : 'Untitled';
    return truncateTitle(name) + (isDirty(tab) ? ' •' : '');
  }

  function updateWindowTitle() {
    const tab = activeTab();
    const name = tab
      ? (tab.path ? fileNameFromPath(tab.path) : 'Untitled')
      : 'Untitled';
    const mark = tab && isDirty(tab) ? ' •' : '';
    const label = name + mark;
    invoke('set_window_title', { title: label + ' — RTL Markdown Viewer' }).catch(function () {});
  }

  function syncRustPath() {
    const tab = activeTab();
    const path = tab && tab.path ? tab.path : null;
    invoke('set_current_path', { path: path }).catch(function () {});
  }

  function resetEditorHistory() {
    if (typeof window.__mdViewerResetHistory === 'function') {
      window.__mdViewerResetHistory();
    }
  }

  function setEditorText(text, opts) {
    applyingTab = true;
    editor.value = text == null ? '' : String(text);
    editor.dispatchEvent(new Event('input', { bubbles: true }));
    if (!opts || opts.resetHistory !== false) resetEditorHistory();
    applyingTab = false;
  }

  function captureActiveToModel() {
    const tab = activeTab();
    if (!tab || applyingTab) return;
    tab.content = editor.value;
  }

  function schedulePersist() {
    clearTimeout(persistTimer);
    persistTimer = setTimeout(persistTabs, 200);
  }

  function persistTabs() {
    captureActiveToModel();
    try {
      localStorage.setItem(
        TABS_KEY,
        JSON.stringify({
          activeId: activeId,
          untitledSeq: untitledSeq,
          tabs: tabs.map(function (t) {
            return {
              id: t.id,
              path: t.path,
              content: t.content,
              baseline: t.baseline
            };
          })
        })
      );
    } catch (_e) {}
    try {
      localStorage.setItem('offline-markdown-content', editor.value);
    } catch (_e2) {}
  }

  function loadPersistedTabs() {
    try {
      const raw = localStorage.getItem(TABS_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw);
      if (!data || !Array.isArray(data.tabs) || !data.tabs.length) return false;
      tabs = data.tabs.map(function (t) {
        return {
          id: String(t.id || uid()),
          path: t.path ? String(t.path) : null,
          content: t.content == null ? '' : String(t.content),
          baseline: t.baseline == null ? String(t.content || '') : String(t.baseline)
        };
      });
      activeId = data.activeId && tabs.some(function (t) { return t.id === data.activeId; })
        ? data.activeId
        : tabs[0].id;
      if (typeof data.untitledSeq === 'number' && data.untitledSeq > 0) {
        untitledSeq = data.untitledSeq;
      }
      return true;
    } catch (_e) {
      return false;
    }
  }

  function hideCtx() {
    ctxMenu.hidden = true;
    ctxTabId = null;
  }

  function showCtx(x, y, tabId) {
    ctxTabId = tabId;
    ctxMenu.hidden = false;
    const pad = 6;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    ctxMenu.style.left = '0px';
    ctxMenu.style.top = '0px';
    const rect = ctxMenu.getBoundingClientRect();
    let left = x;
    let top = y;
    if (left + rect.width > vw - pad) left = Math.max(pad, vw - rect.width - pad);
    if (top + rect.height > vh - pad) top = Math.max(pad, vh - rect.height - pad);
    ctxMenu.style.left = left + 'px';
    ctxMenu.style.top = top + 'px';
  }

  function bindTabButton(btn, tab) {
    btn.addEventListener('click', function (e) {
      const close = btn.querySelector('.tab-close');
      if (close && (e.target === close || close.contains(e.target))) {
        e.preventDefault();
        e.stopPropagation();
        closeTab(tab.id);
        return;
      }
      activateTab(tab.id);
    });
    btn.addEventListener('contextmenu', function (e) {
      e.preventDefault();
      showCtx(e.clientX, e.clientY, tab.id);
    });
    btn.addEventListener('auxclick', function (e) {
      if (e.button === 1) {
        e.preventDefault();
        closeTab(tab.id);
      }
    });
  }

  function paintTabButton(btn, tab) {
    const label = tabLabel(tab);
    let textNode = null;
    for (let i = 0; i < btn.childNodes.length; i++) {
      if (btn.childNodes[i].nodeType === 3) {
        textNode = btn.childNodes[i];
        break;
      }
    }
    if (textNode) textNode.nodeValue = label;
    else btn.insertBefore(document.createTextNode(label), btn.firstChild);

    btn.className = 'tab-item' + (tab.id === activeId ? ' is-active' : '');
    btn.setAttribute('aria-selected', tab.id === activeId ? 'true' : 'false');
    btn.title = tab.path || 'Untitled';
    btn.dataset.id = tab.id;
  }

  function renderTabs() {
    const existing = {};
    Array.prototype.forEach.call(tabList.children, function (el) {
      if (el.dataset && el.dataset.id) existing[el.dataset.id] = el;
    });

    const keep = {};
    tabs.forEach(function (tab) {
      keep[tab.id] = true;
      let btn = existing[tab.id];
      if (!btn) {
        btn = document.createElement('button');
        btn.type = 'button';
        btn.setAttribute('role', 'tab');
        const close = document.createElement('span');
        close.className = 'tab-close';
        close.title = 'Close';
        close.setAttribute('aria-label', 'Close tab');
        close.textContent = '×';
        btn.appendChild(document.createTextNode(''));
        btn.appendChild(close);
        bindTabButton(btn, tab);
        tabList.appendChild(btn);
      }
      paintTabButton(btn, tab);
    });

    Object.keys(existing).forEach(function (id) {
      if (!keep[id]) existing[id].remove();
    });

    // Keep DOM order aligned with tabs array.
    tabs.forEach(function (tab, index) {
      const btn = tabList.querySelector('.tab-item[data-id="' + tab.id + '"]');
      if (btn && tabList.children[index] !== btn) {
        tabList.insertBefore(btn, tabList.children[index] || null);
      }
    });

    const activeBtn = tabList.querySelector('.tab-item.is-active');
    if (activeBtn && typeof activeBtn.scrollIntoView === 'function') {
      activeBtn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    updateWindowTitle();
  }

  function refreshActiveTabChrome() {
    const tab = activeTab();
    if (!tab) return;
    const btn = tabList.querySelector('.tab-item[data-id="' + tab.id + '"]');
    if (btn) paintTabButton(btn, tab);
    else renderTabs();
    updateWindowTitle();
  }

  function activateTab(id, opts) {
    if (!tabs.some(function (t) { return t.id === id; })) return;
    if (activeId && activeId !== id) captureActiveToModel();
    activeId = id;
    const tab = activeTab();
    setEditorText(tab.content, opts);
    syncRustPath();
    renderTabs();
    schedulePersist();
    editor.focus();
  }

  function createTab(opts) {
    const o = opts || {};
    const tab = {
      id: uid(),
      path: o.path || null,
      content: o.content == null ? '' : String(o.content),
      baseline: o.baseline == null
        ? (o.content == null ? '' : String(o.content))
        : String(o.baseline)
    };
    tabs.push(tab);
    return tab;
  }

  function ensureOneTab() {
    if (tabs.length) return;
    const tab = createTab({ content: '', baseline: '' });
    activeId = tab.id;
  }

  async function confirmDiscardList(list) {
    if (!anyDirty(list)) return true;
    return !!(await invoke('ask_discard'));
  }

  async function closeTab(id) {
    const tab = tabs.find(function (t) { return t.id === id; });
    if (!tab) return;
    if (isDirty(tab)) {
      if (id === activeId) captureActiveToModel();
      if (!(await confirmDiscardList([tab]))) return;
    }
    const idx = tabs.findIndex(function (t) { return t.id === id; });
    tabs = tabs.filter(function (t) { return t.id !== id; });
    if (!tabs.length) {
      const fresh = createTab({ content: '', baseline: '' });
      activeId = fresh.id;
      setEditorText('');
      syncRustPath();
      renderTabs();
      schedulePersist();
      return;
    }
    if (activeId === id) {
      const next = tabs[Math.min(idx, tabs.length - 1)];
      activateTab(next.id);
    } else {
      renderTabs();
      schedulePersist();
    }
  }

  async function closeOtherTabs(id) {
    const keep = tabs.find(function (t) { return t.id === id; });
    if (!keep) return;
    if (activeId === id) captureActiveToModel();
    const others = tabs.filter(function (t) { return t.id !== id; });
    if (!(await confirmDiscardList(others))) return;
    tabs = [keep];
    if (activeId !== id) activateTab(id);
    else {
      renderTabs();
      schedulePersist();
    }
  }

  async function closeAllTabs() {
    captureActiveToModel();
    if (!(await confirmDiscardList(tabs))) return;
    tabs = [];
    const fresh = createTab({ content: '', baseline: '' });
    activeId = fresh.id;
    setEditorText('');
    syncRustPath();
    renderTabs();
    schedulePersist();
  }

  function newEmptyTab() {
    captureActiveToModel();
    const tab = createTab({ content: '', baseline: '' });
    untitledSeq += 1;
    activateTab(tab.id);
  }

  function findTabByPath(path) {
    if (!path) return null;
    const norm = String(path).replace(/\//g, '\\').toLowerCase();
    return tabs.find(function (t) {
      return t.path && String(t.path).replace(/\//g, '\\').toLowerCase() === norm;
    }) || null;
  }

  async function openPathInTab(path, opts) {
    const existing = findTabByPath(path);
    if (existing) {
      activateTab(existing.id);
      if (opts && opts.reload) {
        try {
          const contents = await invoke('read_text_file', { path: path });
          existing.content = contents;
          existing.baseline = contents;
          if (activeId === existing.id) setEditorText(contents);
          renderTabs();
          schedulePersist();
        } catch (_e) {}
      }
      return existing;
    }
    const contents = await invoke('read_text_file', { path: path });
    captureActiveToModel();
    const tab = createTab({ path: path, content: contents, baseline: contents });
    activateTab(tab.id);
    return tab;
  }

  async function openFiles() {
    try {
      let paths = await invoke('pick_markdown_open_many');
      if (!paths || !paths.length) {
        // fallback for older builds
        const one = await invoke('pick_markdown_open');
        if (!one) return;
        paths = [one];
      }
      for (let i = 0; i < paths.length; i++) {
        await openPathInTab(paths[i]);
      }
    } catch (err) {
      await invoke('show_error', { title: 'Open failed', message: String(err) });
    }
  }

  async function saveToPath(path) {
    captureActiveToModel();
    const tab = activeTab();
    if (!tab) return;
    await invoke('write_text_file', { path: path, contents: tab.content });
    tab.path = path;
    tab.baseline = tab.content;
    syncRustPath();
    renderTabs();
    schedulePersist();
  }

  async function saveFileAs() {
    try {
      const tab = activeTab();
      const path = await invoke('pick_markdown_save', {
        defaultPath: (tab && tab.path) || 'document.md'
      });
      if (!path) return;
      await saveToPath(path);
    } catch (err) {
      await invoke('show_error', { title: 'Save failed', message: String(err) });
    }
  }

  async function saveFile() {
    const tab = activeTab();
    if (!tab || !tab.path) return saveFileAs();
    try {
      await saveToPath(tab.path);
    } catch (err) {
      await invoke('show_error', { title: 'Save failed', message: String(err) });
    }
  }

  function makeButton(id, title, svg) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = id;
    btn.title = title;
    btn.setAttribute('aria-label', title);
    btn.innerHTML = svg;
    return btn;
  }

  const openSvg =
    '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">' +
    '<path d="M2.5 4.5h4l1.2 1.2H13.5v6.8H2.5V4.5z" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/>' +
    '</svg>';
  const saveSvg =
    '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">' +
    '<path d="M3.5 2.5h7.2L12.5 4.3V13.5H3.5V2.5z" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/>' +
    '<path d="M5.2 2.5v3.4h5.2V2.5M5.2 9.2h5.6" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/>' +
    '</svg>';

  const openBtn = makeButton('desktopOpen', 'Open (Ctrl+O)', openSvg);
  const saveBtn = makeButton('desktopSave', 'Save (Ctrl+S)', saveSvg);
  actions.insertBefore(saveBtn, actions.firstChild);
  actions.insertBefore(openBtn, actions.firstChild);
  openBtn.addEventListener('click', function () { openFiles(); });
  saveBtn.addEventListener('click', function () { saveFile(); });
  newTabBtn.addEventListener('click', function () { newEmptyTab(); });

  editor.addEventListener('input', function () {
    if (applyingTab) return;
    const tab = activeTab();
    if (!tab) return;
    tab.content = editor.value;
    refreshActiveTabChrome();
    schedulePersist();
  });

  document.addEventListener('keydown', function (e) {
    const mod = e.ctrlKey || e.metaKey;
    if (!mod || e.altKey) return;
    if (e.code === 'KeyO') {
      e.preventDefault();
      openFiles();
    } else if (e.code === 'KeyS') {
      e.preventDefault();
      if (e.shiftKey) saveFileAs();
      else saveFile();
    } else if (e.code === 'KeyN' && !e.shiftKey) {
      e.preventDefault();
      newEmptyTab();
    } else if (e.code === 'KeyW' && !e.shiftKey) {
      e.preventDefault();
      if (activeId) closeTab(activeId);
    } else if (e.code === 'Tab' && e.shiftKey) {
      // Ctrl+Shift+Tab → previous
      e.preventDefault();
      if (tabs.length < 2) return;
      const idx = tabs.findIndex(function (t) { return t.id === activeId; });
      const prev = tabs[(idx - 1 + tabs.length) % tabs.length];
      activateTab(prev.id);
    } else if (e.code === 'Tab') {
      // Ctrl+Tab → next
      e.preventDefault();
      if (tabs.length < 2) return;
      const idx = tabs.findIndex(function (t) { return t.id === activeId; });
      const next = tabs[(idx + 1) % tabs.length];
      activateTab(next.id);
    }
  });

  ctxMenu.addEventListener('click', function (e) {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const act = btn.getAttribute('data-act');
    const id = ctxTabId;
    hideCtx();
    if (!id) return;
    if (act === 'close-this') closeTab(id);
    else if (act === 'close-others') closeOtherTabs(id);
    else if (act === 'close-all') closeAllTabs();
  });

  document.addEventListener('mousedown', function (e) {
    if (!ctxMenu.hidden && !ctxMenu.contains(e.target)) hideCtx();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') hideCtx();
  });
  window.addEventListener('blur', hideCtx);
  window.addEventListener('resize', hideCtx);

  try {
    var listen = window.__TAURI__.event && window.__TAURI__.event.listen;
    if (typeof listen === 'function') {
      listen('menu-open', function () { openFiles(); });
      listen('menu-save', function () { saveFile(); });
      listen('menu-save-as', function () { saveFileAs(); });
      listen('menu-new', function () { newEmptyTab(); });
    }
  } catch (_e) {}

  window.addEventListener('beforeunload', function () {
    persistTabs();
  });

  // Boot: restore tabs, then honor shell-opened file path.
  (async function boot() {
    const restored = loadPersistedTabs();
    if (!restored) {
      const seed = editor.value || '';
      const tab = createTab({ content: seed, baseline: seed });
      activeId = tab.id;
    }
    const tab = activeTab() || tabs[0];
    activeId = tab.id;
    setEditorText(tab.content);
    syncRustPath();
    renderTabs();
    schedulePersist();

    try {
      const path = await invoke('take_startup_path');
      if (path) await openPathInTab(path);
    } catch (_e) {}
  })();
})();
