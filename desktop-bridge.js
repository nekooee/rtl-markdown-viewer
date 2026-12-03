(function () {
  if (!window.__TAURI__ || !window.__TAURI__.core) return;

  const invoke = window.__TAURI__.core.invoke;
  const editor = document.getElementById('editor');
  const actions = document.querySelector('.toolbar-actions');
  const titleEl = document.querySelector('.toolbar-title');
  if (!editor || !actions) return;

  let currentPath = null;
  let baseline = editor.value;
  let dirty = false;

  function fileNameFromPath(path) {
    if (!path) return '';
    const parts = String(path).replace(/\\/g, '/').split('/');
    return parts[parts.length - 1] || path;
  }

  function updateTitle() {
    const name = currentPath ? fileNameFromPath(currentPath) : 'Untitled';
    const mark = dirty ? ' •' : '';
    const label = name + mark;
    if (titleEl) titleEl.textContent = label;
    invoke('set_window_title', { title: label + ' — RTL Markdown Viewer' }).catch(function () {});
  }

  function markDirty() {
    dirty = editor.value !== baseline;
    updateTitle();
  }

  function setEditorText(text) {
    editor.value = text == null ? '' : String(text);
    editor.dispatchEvent(new Event('input', { bubbles: true }));
    baseline = editor.value;
    dirty = false;
    updateTitle();
  }

  async function openPath(path) {
    const contents = await invoke('read_text_file', { path: path });
    currentPath = path;
    await invoke('set_current_path', { path: path });
    setEditorText(contents);
  }

  async function confirmDiscard() {
    if (!dirty) return true;
    return !!(await invoke('ask_discard'));
  }

  async function openFile() {
    if (!(await confirmDiscard())) return;
    try {
      const path = await invoke('pick_markdown_open');
      if (!path) return;
      await openPath(path);
    } catch (err) {
      await invoke('show_error', { title: 'Open failed', message: String(err) });
    }
  }

  async function saveToPath(path) {
    await invoke('write_text_file', { path: path, contents: editor.value });
    currentPath = path;
    await invoke('set_current_path', { path: path });
    baseline = editor.value;
    dirty = false;
    updateTitle();
  }

  async function saveFileAs() {
    try {
      const path = await invoke('pick_markdown_save', {
        defaultPath: currentPath || 'document.md'
      });
      if (!path) return;
      await saveToPath(path);
    } catch (err) {
      await invoke('show_error', { title: 'Save failed', message: String(err) });
    }
  }

  async function saveFile() {
    if (!currentPath) return saveFileAs();
    try {
      await saveToPath(currentPath);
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
  openBtn.addEventListener('click', function () { openFile(); });
  saveBtn.addEventListener('click', function () { saveFile(); });

  editor.addEventListener('input', markDirty);

  document.addEventListener('keydown', function (e) {
    const mod = e.ctrlKey || e.metaKey;
    if (!mod || e.altKey) return;
    if (e.code === 'KeyO') {
      e.preventDefault();
      openFile();
    } else if (e.code === 'KeyS') {
      e.preventDefault();
      if (e.shiftKey) saveFileAs();
      else saveFile();
    }
  });

  // Native English menus (File / Help) → same handlers
  try {
    var listen = window.__TAURI__.event && window.__TAURI__.event.listen;
    if (typeof listen === 'function') {
      listen('menu-open', function () { openFile(); });
      listen('menu-save', function () { saveFile(); });
      listen('menu-save-as', function () { saveFileAs(); });
    }
  } catch (_e) {}

  invoke('take_startup_path')
    .then(function (path) {
      if (path) return openPath(path);
      updateTitle();
    })
    .catch(function () {
      updateTitle();
    });
})();
