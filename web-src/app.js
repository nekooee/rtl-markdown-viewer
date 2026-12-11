(function () {
  const editor = document.getElementById('editor');
  const preview = document.getElementById('preview');
  const app = document.getElementById('app');
  const workspace = document.getElementById('workspace');
  const gutter = document.getElementById('gutter');
  const toggleLeft = document.getElementById('toggleLeft');
  const toggleRight = document.getElementById('toggleRight');
  const resetSplit = document.getElementById('resetSplit');
  const clearEditor = document.getElementById('clearEditor');
  const replaceFromClipboard = document.getElementById('replaceFromClipboard');
  const undoBtn = document.getElementById('undoBtn');
  const redoBtn = document.getElementById('redoBtn');
  const dirRtlBtn = document.getElementById('dirRtlBtn');
  const dirLtrBtn = document.getElementById('dirLtrBtn');

  const SPLIT_KEY = 'markdown-viewer-split';
  const HIDDEN_KEY = 'markdown-viewer-hidden';
  const DIR_KEY = 'markdown-viewer-dir';
  const DEFAULT_SPLIT = 50;
  const isDesktopApp = !!(window.__TAURI__ && window.__TAURI__.core);
  let splitPct = DEFAULT_SPLIT;
  let hidden = '';
  let textDir = 'rtl';

  function readCookie(name) {
    const parts = String(document.cookie || '').split(';');
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i].trim();
      if (p.indexOf(name + '=') === 0) {
        return decodeURIComponent(p.slice(name.length + 1));
      }
    }
    return '';
  }

  function writeCookie(name, value) {
    document.cookie =
      name +
      '=' +
      encodeURIComponent(value) +
      '; path=/; max-age=31536000; SameSite=Lax';
  }

  function loadTextDir() {
    if (isDesktopApp) {
      const saved = localStorage.getItem(DIR_KEY);
      return saved === 'ltr' ? 'ltr' : 'rtl';
    }
    const cookieVal = readCookie(DIR_KEY);
    if (cookieVal === 'ltr' || cookieVal === 'rtl') return cookieVal;
    const saved = localStorage.getItem(DIR_KEY);
    return saved === 'ltr' ? 'ltr' : 'rtl';
  }

  function saveTextDir(dir) {
    if (isDesktopApp) {
      localStorage.setItem(DIR_KEY, dir);
      return;
    }
    writeCookie(DIR_KEY, dir);
  }

  function applyTextDir() {
    const ltr = textDir === 'ltr';
    document.documentElement.setAttribute('dir', textDir);
    document.documentElement.setAttribute('lang', ltr ? 'en' : 'fa');
    app.classList.toggle('is-ltr', ltr);
    app.classList.toggle('is-rtl', !ltr);
    if (dirRtlBtn) {
      dirRtlBtn.classList.toggle('is-active', !ltr);
      dirRtlBtn.setAttribute('aria-pressed', ltr ? 'false' : 'true');
    }
    if (dirLtrBtn) {
      dirLtrBtn.classList.toggle('is-active', ltr);
      dirLtrBtn.setAttribute('aria-pressed', ltr ? 'true' : 'false');
    }
  }

  textDir = loadTextDir();
  applyTextDir();

  function applyLayout() {
    app.classList.toggle('hide-left', hidden === 'left');
    app.classList.toggle('hide-right', hidden === 'right');
    app.style.setProperty('--preview-pct', splitPct + '%');
    toggleLeft.classList.toggle('is-active', hidden === 'left');
    toggleRight.classList.toggle('is-active', hidden === 'right');
    toggleLeft.setAttribute('aria-pressed', hidden === 'left' ? 'true' : 'false');
    toggleRight.setAttribute('aria-pressed', hidden === 'right' ? 'true' : 'false');
    toggleLeft.title = hidden === 'left' ? 'Show left pane' : 'Hide left pane';
    toggleRight.title = hidden === 'right' ? 'Show right pane' : 'Hide right pane';
    toggleLeft.setAttribute('aria-label', toggleLeft.title);
    toggleRight.setAttribute('aria-label', toggleRight.title);
  }

  function saveLayout() {
    localStorage.setItem(SPLIT_KEY, String(splitPct));
    localStorage.setItem(HIDDEN_KEY, hidden);
  }

  const savedSplit = parseFloat(localStorage.getItem(SPLIT_KEY));
  if (!isNaN(savedSplit)) splitPct = Math.min(82, Math.max(18, savedSplit));
  const savedHidden = localStorage.getItem(HIDDEN_KEY);
  if (savedHidden === 'left' || savedHidden === 'right') hidden = savedHidden;
  applyLayout();

  toggleLeft.addEventListener('click', function () {
    hidden = hidden === 'left' ? '' : 'left';
    saveLayout();
    applyLayout();
  });

  toggleRight.addEventListener('click', function () {
    hidden = hidden === 'right' ? '' : 'right';
    saveLayout();
    applyLayout();
  });

  resetSplit.addEventListener('click', function () {
    hidden = '';
    splitPct = DEFAULT_SPLIT;
    saveLayout();
    applyLayout();
  });

  gutter.addEventListener('dblclick', function () {
    hidden = '';
    splitPct = DEFAULT_SPLIT;
    saveLayout();
    applyLayout();
  });

  gutter.addEventListener('pointerdown', function (e) {
    if (hidden) return;
    e.preventDefault();
    gutter.setPointerCapture(e.pointerId);
    document.body.classList.add('is-resizing');

    function onMove(ev) {
      const rect = workspace.getBoundingClientRect();
      if (!rect.width) return;
      splitPct = Math.min(82, Math.max(18, ((ev.clientX - rect.left) / rect.width) * 100));
      applyLayout();
    }

    function onUp() {
      gutter.removeEventListener('pointermove', onMove);
      gutter.removeEventListener('pointerup', onUp);
      document.body.classList.remove('is-resizing');
      saveLayout();
    }

    gutter.addEventListener('pointermove', onMove);
    gutter.addEventListener('pointerup', onUp);
  });

  const CODE_ARROWS = /([→⇒⟶⟹➜➝➞➟➠➡➢➤➥➦➧➨⇨⇾⇉⇛➔])/g;
  const codeBoxState = Object.create(null);

  function getCodeBoxState(index) {
    if (!codeBoxState[index]) {
      codeBoxState[index] = { flip: false, vazirmatn: false, rtl: false };
    }
    return codeBoxState[index];
  }

  function escapeHtml(s) {
    return s.replace(/[&<>"']/g, ch => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#039;'
    })[ch]);
  }

  function wrapCodeArrows(escaped) {
    return escaped.replace(CODE_ARROWS, '<span class="code-arrow">$1</span>');
  }

  function copyButtonHtml() {
    return (
      '<button type="button" class="code-copy" title="Copy code" aria-label="Copy code">' +
        '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">' +
          '<rect x="5.5" y="4.5" width="7" height="9" rx="1.2" stroke="currentColor" stroke-width="1.35"/>' +
          '<path d="M3.5 11.5V3.7A1.2 1.2 0 0 1 4.7 2.5h6.3" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/>' +
        '</svg>' +
        '<span class="code-copy-label">Copy</span>' +
      '</button>'
    );
  }

  function isMermaidLang(lang) {
    return (lang || '').trim().toLowerCase() === 'mermaid';
  }

  function buildMermaidBlock(rawCode, index) {
    const source = rawCode.replace(/\n$/, '');
    return (
      '<div class="mermaid-box" data-code-index="' + index + '" dir="ltr">' +
        '<div class="code-box-bar" dir="' + textDir + '">' +
          '<span class="code-box-lang">mermaid</span>' +
          copyButtonHtml() +
        '</div>' +
        '<div class="mermaid-canvas">' +
          '<pre class="mermaid">' + escapeHtml(source) + '</pre>' +
        '</div>' +
        '<pre class="mermaid-source" hidden>' + escapeHtml(source) + '</pre>' +
      '</div>'
    );
  }

  function buildCodeBlock(lang, rawCode, index) {
    if (isMermaidLang(lang)) return buildMermaidBlock(rawCode, index);

    const st = getCodeBoxState(index);
    const classes = ['code-box'];
    if (st.flip && textDir !== 'ltr') classes.push('is-flip-arrows');
    if (st.vazirmatn) classes.push('is-vazirmatn');
    if (st.rtl) classes.push('is-rtl');
    const label = (lang || '').trim();
    const langHtml = label
      ? '<span class="code-box-lang">' + escapeHtml(label) + '</span>'
      : '<span class="code-box-lang"></span>';
    const flipOpt =
      textDir === 'ltr'
        ? ''
        : '<label class="code-box-opt">' +
          '<input type="checkbox" class="code-opt-flip"' + (st.flip ? ' checked' : '') + '>' +
          '<span>Flip arrows</span>' +
          '</label>';
    return (
      '<div class="' + classes.join(' ') + '" data-code-index="' + index + '">' +
        '<div class="code-box-bar" dir="' + textDir + '">' +
          langHtml +
          flipOpt +
          '<label class="code-box-opt">' +
            '<input type="checkbox" class="code-opt-vazirmatn"' + (st.vazirmatn ? ' checked' : '') + '>' +
            '<span>Vazirmatn</span>' +
          '</label>' +
          '<label class="code-box-opt">' +
            '<input type="checkbox" class="code-opt-rtl"' + (st.rtl ? ' checked' : '') + '>' +
            '<span>RTL</span>' +
          '</label>' +
          copyButtonHtml() +
        '</div>' +
        '<pre><code>' + wrapCodeArrows(escapeHtml(rawCode.replace(/\n$/, ''))) + '</code></pre>' +
      '</div>'
    );
  }

  // Keep Latin/code chains (e.g. `a` → canonical: `b`) as one LTR unit in RTL.
  function wrapLtr(html) {
    const arrows = '→⇒⟶⟹➜➝➞➟➠➡➢➤➥➦➧➨⇨⇾⇉⇛➔';
    // \u0001#\u0001 = <code>…</code>, \u0002#\u0002 = &entity;, \u0003#\u0003 = other tags
    const op =
      '(?:[+*\\/=|&~^%]|-(?!-)|::|->|=>|\u0002\\d+\u0002|[' + arrows + '])';
    // ASCII + Persian/Arabic-Indic digits (۸۱۹۲ / ٥٠) so "max edge ~۸۱۹۲" stays one unit.
    // Do not put bare "~" in the word class — only attach "~" when a number follows
    // (otherwise "max edge ~" peels the tilde off "~۸۱۹۲" / "~۵۰MP").
    const digits = '0-9\\u06F0-\\u06F9\\u0660-\\u0669';
    const wordChars = 'A-Za-z' + digits + '_./@:#\\-?=+&%!;';
    const word = '[A-Za-z][' + wordChars + ']*';
    const phrase = word + '(?:\\s+' + word + ')*';
    const num = '[' + digits + ']+(?:\\.[' + digits + ']+)?';
    const measure = '[A-Za-z][A-Za-z0-9]*'; // e.g. MP, px, KB
    // phrase | phrase ~۸۱۹۲ | ~۵۰MP | ۵۰MP
    const latin =
      '(?:' +
        phrase + '(?:\\s*~\\s*' + num + '(?:' + measure + ')?)?' +
        '|' +
        '~\\s*' + num + '(?:' + measure + ')?' +
        '|' +
        num + measure +
      ')';
    const join = '(?:\\s*' + op + '\\s*|\\s+)';
    const latinRe = new RegExp(
      latin + '(?:(?:\\s*(?:[+*\\/=|&~^%<>]|::|->|=>|[' + arrows + '])\\s*|\\s+)' + latin + ')*',
      'g'
    );

    // Never touch <code> bodies — inserting <span> inside &lt; breaks the entity
    // into "&" + "lt;..." so the preview literally shows &lt;script instead of <script.
    const codes = [];
    html = html.replace(/<code\b[^>]*>[\s\S]*?<\/code>/gi, (m) => {
      const i = codes.length;
      codes.push(m);
      return '\u0001' + i + '\u0001';
    });

    // Protect all remaining tags (<a>, <img>, <span>, …) so Latin wrapping
    // cannot splice spans into attributes (which destroyed links).
    const tags = [];
    html = html.replace(/<\/?[a-zA-Z][^>]*>/g, (m) => {
      const i = tags.length;
      tags.push(m);
      return '\u0003' + i + '\u0003';
    });

    // Keep HTML entities intact so LTR wrapping cannot split &lt; / &gt; / &amp;.
    const ents = [];
    html = html.replace(/&(?:[a-zA-Z]+|#\d+|#[xX][\da-fA-F]+);/g, (m) => {
      const i = ents.length;
      ents.push(m);
      return '\u0002' + i + '\u0002';
    });

    const codeUnit = '\u0001\\d+\u0001';
    const unit = '(?:' + codeUnit + '|' + latin + ')';

    // e.g. CODE → canonical: CODE  (placeholders stand in for <code>…</code>)
    html = html.replace(
      new RegExp(unit + '(?:' + join + unit + ')+', 'g'),
      m => '<span class="ltr" dir="ltr">' + m + '</span>'
    );

    // Remaining lone Latin runs — skip inside existing .ltr wraps
    let inLtr = 0;
    html = html.replace(/(<[^>]+>)|([^<]+)/g, (m, tag, text) => {
      if (tag) {
        if (/^<span\b/i.test(tag) && /\bltr\b/i.test(tag)) inLtr++;
        else if (/^<\/span>/i.test(tag) && inLtr) inLtr--;
        return tag;
      }
      if (inLtr) return text;
      return text.replace(latinRe, run => '<span class="ltr" dir="ltr">' + run + '</span>');
    });

    html = html.replace(/\u0002(\d+)\u0002/g, (_, i) => ents[+i]);
    html = html.replace(/\u0003(\d+)\u0003/g, (_, i) => tags[+i]);
    html = html.replace(/\u0001(\d+)\u0001/g, (_, i) => codes[+i]);
    return html;
  }

  // Flip arrows only in Persian/RTL flow — never inside .ltr or <code>.
  function flipArrowsOutsideLtr(html) {
    const stack = [];
    let inCode = 0;
    return html.replace(
      /(<\/?span\b[^>]*>)|(<\/?code\b[^>]*>)|([→⇒⟶⟹➜➝➞➟➠➡➢➤➥➦➧➨⇨⇾⇉⇛➔])/gi,
      (m, span, code, arrow) => {
        if (span) {
          if (/^<span\b/i.test(span)) {
            stack.push(/\bltr\b/i.test(span));
          } else if (/^<\/span>/i.test(span)) {
            stack.pop();
          }
          return span;
        }
        if (code) {
          if (/^<code\b/i.test(code)) inCode++;
          else inCode = Math.max(0, inCode - 1);
          return code;
        }
        if (inCode || stack.some(Boolean)) return arrow;
        return '<span class="dir-flip">' + arrow + '</span>';
      }
    );
  }

  function extractHref(attrs) {
    const m = String(attrs || '').match(
      /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i
    );
    return m ? (m[1] || m[2] || m[3] || '').trim() : '';
  }

  // Pasted HTML anchors → markdown links (then rendered with target=_blank).
  function htmlAnchorsToMarkdown(s) {
    const toMd = (attrs, text) => {
      const href = extractHref(attrs);
      if (!href) return null;
      const label = String(text)
        .replace(/\u0000/g, '')
        .replace(/\[/g, '［')
        .replace(/\]/g, '］');
      return '[' + label + '](' + href + ')';
    };

    s = s.replace(/<a\s+([^>]*?)>([\s\S]*?)<\/a>/gi, (m, attrs, text) => {
      return toMd(attrs, text) || m;
    });
    // Unclosed <a ...>rest (common when copying partial HTML)
    s = s.replace(/<a\s+([^>]*?)>([^<\n]*)/gi, (m, attrs, text) => {
      return toMd(attrs, text) || m;
    });
    return s;
  }

  // Bold / italic / strike — text nodes only (never inside tags/attributes).
  function applyInlineEmphasis(text) {
    let s = text;
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/__([^_]+)__/g, '<strong>$1</strong>');
    s = s.replace(/~~([^~]+)~~/g, '<del>$1</del>');
    s = s.replace(/(^|[^\*])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>');
    s = s.replace(/(^|[^_])_([^_\n]+)_(?!_)/g, '$1<em>$2</em>');
    return s;
  }

  function mapTextOutsideTags(html, fn) {
    return html.replace(/(<[^>]+>)|([^<]+)/g, (m, tag, text) => (tag ? tag : fn(text)));
  }

  function inline(md) {
    let s = md;

    // protect inline code
    const codes = [];
    s = s.replace(/`([^`]+)`/g, (_, c) => {
      const i = codes.length;
      codes.push('<code>' + escapeHtml(c) + '</code>');
      return '\u0000CODE' + i + '\u0000';
    });

    s = htmlAnchorsToMarkdown(s);

    s = escapeHtml(s);

    // images
    s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/g,
      '<img src="$2" alt="$1"$3>');

    // links (always new tab) — build before emphasis so href/_blank stay intact
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/g,
      '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');

    // Emphasis only in text between tags (paths like fixcamp_laravel/... must not become <em>)
    s = mapTextOutsideTags(s, applyInlineEmphasis);

    // restore inline code
    s = s.replace(/\u0000CODE(\d+)\u0000/g, (_, i) => codes[+i]);

    // RTL helpers only when the viewer is in RTL mode
    if (textDir === 'ltr') return s;
    return flipArrowsOutsideLtr(wrapLtr(s));
  }

  // Normalize fancy pipes/dashes often introduced by Word / Docs / rich copy.
  function normalizeTableLine(line) {
    return line
      .replace(/[\u200B-\u200D\uFEFF]/g, '')
      .replace(/[｜︱]/g, '|')
      .replace(/[–—−﹣－]/g, '-');
  }

  function isTableSeparator(line) {
    const s = normalizeTableLine(line).trim();
    if (!s || !s.includes('|') || !/-{2,}/.test(s)) return false;
    // Require at least one pipe so a lone HR (`---`) is never treated as a delimiter.
    // Allow 2+ dashes per cell (GFM is 3+; looser helps broken copy/paste).
    return /^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?$/.test(s);
  }

  function splitTableRow(row) {
    return normalizeTableLine(row)
      .trim()
      .replace(/^\||\|$/g, '')
      .split('|')
      .map(x => x.trim());
  }

  function parseTable(lines, start) {
    if (start + 1 >= lines.length) return null;

    const header = lines[start];
    const sep = lines[start + 1];

    if (!header.includes('|') && !/[｜︱]/.test(header)) return null;
    if (!isTableSeparator(sep)) return null;

    const headers = splitTableRow(header);
    if (!headers.length) return null;

    let i = start + 2;
    const rows = [];

    while (i < lines.length) {
      const row = lines[i];
      if (!row || !row.trim()) break;
      if (!row.includes('|') && !/[｜︱]/.test(row)) break;
      if (isTableSeparator(row)) break;
      rows.push(splitTableRow(row));
      i++;
    }

    let html = '<table><thead><tr>';
    html += headers.map(c => '<th>' + inline(c) + '</th>').join('');
    html += '</tr></thead><tbody>';

    for (const row of rows) {
      html += '<tr>' + headers.map((_, idx) => '<td>' + inline(row[idx] || '') + '</td>').join('') + '</tr>';
    }

    html += '</tbody></table>';
    return { html: '<div class="table-wrap">' + html + '</div>', next: i };
  }

  function cellsToMarkdownTable(rows) {
    if (!rows.length) return '';
    const width = Math.max.apply(null, rows.map(r => r.length));
    if (width < 1) return '';
    const norm = rows.map(r => {
      const cells = r.slice();
      while (cells.length < width) cells.push('');
      return cells.map(c => String(c).replace(/\s+/g, ' ').trim());
    });
    const header = norm[0];
    const body = norm.slice(1);
    const line = cells => '| ' + cells.join(' | ') + ' |';
    const sep = '| ' + header.map(() => '---').join(' | ') + ' |';
    return [line(header), sep].concat(body.map(line)).join('\n');
  }

  function htmlTablesToMarkdown(html) {
    if (!html || !/<\s*table\b/i.test(html)) return null;
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const tables = doc.querySelectorAll('table');
    if (!tables.length) return null;

    const mdParts = [];
    tables.forEach(table => {
      const rows = [];
      table.querySelectorAll('tr').forEach(tr => {
        const cells = [];
        tr.querySelectorAll('th,td').forEach(cell => {
          cells.push((cell.textContent || '').replace(/\s+/g, ' ').trim());
        });
        if (cells.length) rows.push(cells);
      });
      const md = cellsToMarkdownTable(rows);
      if (md) mdParts.push(md);
    });
    if (!mdParts.length) return null;

    // Only auto-convert when the clipboard is mostly just the table(s).
    const clone = doc.body.cloneNode(true);
    clone.querySelectorAll('table').forEach(t => t.remove());
    const leftover = (clone.textContent || '').replace(/\s+/g, ' ').trim();
    if (leftover.length > 80) return null;

    return mdParts.join('\n\n');
  }

  function tsvBlockToMarkdown(text) {
    const lines = text.replace(/\r\n?/g, '\n').split('\n');
    const blocks = [];
    let i = 0;
    while (i < lines.length) {
      if (!lines[i].includes('\t')) { i++; continue; }
      const start = i;
      const rows = [];
      while (i < lines.length && lines[i].includes('\t')) {
        rows.push(lines[i].split('\t'));
        i++;
      }
      if (rows.length >= 2 && rows[0].length >= 2) {
        blocks.push({ start, end: i, md: cellsToMarkdownTable(rows) });
      }
    }
    if (!blocks.length) return null;
    // If whole text is one TSV table, convert entirely.
    if (blocks.length === 1 && blocks[0].start === 0 && blocks[0].end === lines.length) {
      return blocks[0].md;
    }
    if (blocks.length === 1 && blocks[0].start === 0 && blocks[0].end === lines.length - (lines[lines.length - 1] === '' ? 1 : 0)) {
      return blocks[0].md;
    }
    let out = lines.slice();
    for (let b = blocks.length - 1; b >= 0; b--) {
      const block = blocks[b];
      out.splice(block.start, block.end - block.start, block.md);
    }
    return out.join('\n');
  }

  function looksLikeMarkdownTable(text) {
    const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n');
    for (let i = 0; i < lines.length - 1; i++) {
      if (parseTable(lines, i)) return true;
    }
    return false;
  }

  function clipboardTextToMarkdown(text, html) {
    if (text && looksLikeMarkdownTable(text)) return text;
    const fromHtml = htmlTablesToMarkdown(html || '');
    if (fromHtml) return fromHtml;
    const fromTsv = tsvBlockToMarkdown(text || '');
    if (fromTsv) return fromTsv;
    return text || '';
  }

  function markdown(md) {
    md = md.replace(/\r\n?/g, '\n');

    // fenced code blocks
    const blocks = [];
    md = md.replace(/```([^\n]*)\n([\s\S]*?)```/g, (_, lang, code) => {
      const i = blocks.length;
      blocks.push(buildCodeBlock(lang, code, i));
      return '\n\u0000BLOCK' + i + '\u0000\n';
    });

    const lines = md.split('\n');
    let out = '';
    let i = 0;
    let inUl = false;
    let inOl = false;
    let openLi = false;
    let inQuote = false;

    const closeLi = () => {
      if (openLi) { out += '</li>'; openLi = false; }
    };

    const closeLists = () => {
      closeLi();
      if (inUl) { out += '</ul>'; inUl = false; }
      if (inOl) { out += '</ol>'; inOl = false; }
    };

    const closeQuote = () => {
      if (inQuote) { out += '</blockquote>'; inQuote = false; }
    };

    while (i < lines.length) {
      const line = lines[i];

      const blockMatch = line.match(/^\u0000BLOCK(\d+)\u0000$/);
      if (blockMatch) {
        closeLists();
        closeQuote();
        out += blocks[+blockMatch[1]];
        i++;
        continue;
      }

      const table = parseTable(lines, i);
      if (table) {
        closeLists();
        closeQuote();
        out += table.html;
        i = table.next;
        continue;
      }

      // Blank lines must not break lists (otherwise every "2." / "3." becomes a new <ol> starting at 1).
      if (/^\s*$/.test(line)) {
        if (inUl || inOl) {
          i++;
          continue;
        }
        closeLists();
        closeQuote();
        i++;
        continue;
      }

      const heading = line.match(/^(#{1,6})\s+(.+)$/);
      if (heading) {
        closeLists();
        closeQuote();
        const level = heading[1].length;
        out += '<h' + level + '>' + inline(heading[2]) + '</h' + level + '>';
        i++;
        continue;
      }

      if (/^\s*(---+|\*\*\*+|___+)\s*$/.test(line)) {
        closeLists();
        closeQuote();
        out += '<hr>';
        i++;
        continue;
      }

      const quote = line.match(/^\s*>\s?(.*)$/);
      if (quote) {
        closeLists();
        if (!inQuote) { out += '<blockquote>'; inQuote = true; }
        out += '<p>' + inline(quote[1]) + '</p>';
        i++;
        continue;
      } else {
        closeQuote();
      }

      // Indented continuation of the current list item (e.g. wrapped / nested paragraph).
      if (openLi && /^\s{2,}\S/.test(line)) {
        out += '<br>' + inline(line.replace(/^\s+/, ''));
        i++;
        continue;
      }

      const ul = line.match(/^\s*[-+*]\s+(.+)$/);
      if (ul) {
        if (inOl) { closeLi(); out += '</ol>'; inOl = false; }
        if (!inUl) { out += '<ul>'; inUl = true; }
        else closeLi();
        out += '<li>' + inline(ul[1]);
        openLi = true;
        i++;
        continue;
      }

      const ol = line.match(/^\s*(\d+)\.\s+(.+)$/);
      if (ol) {
        if (inUl) { closeLi(); out += '</ul>'; inUl = false; }
        if (!inOl) {
          const startNum = parseInt(ol[1], 10);
          out += startNum > 1 ? '<ol start="' + startNum + '">' : '<ol>';
          inOl = true;
        } else {
          closeLi();
        }
        out += '<li>' + inline(ol[2]);
        openLi = true;
        i++;
        continue;
      }

      closeLists();

      // paragraph: collect until structural line
      let p = [line];
      i++;

      while (i < lines.length) {
        const next = lines[i];
        if (
          /^\s*$/.test(next) ||
          /^(#{1,6})\s+/.test(next) ||
          /^\s*>/.test(next) ||
          /^\s*[-+*]\s+/.test(next) ||
          /^\s*\d+\.\s+/.test(next) ||
          /^\u0000BLOCK\d+\u0000$/.test(next) ||
          /^\s*(---+|\*\*\*+|___+)\s*$/.test(next) ||
          parseTable(lines, i)
        ) break;
        p.push(next);
        i++;
      }

      out += '<p>' + inline(p.join('\n')).replace(/\n/g, '<br>') + '</p>';
    }

    closeLists();
    closeQuote();

    return out;
  }

  let mermaidReady = false;
  let mermaidTimer = null;

  function ensureMermaid() {
    if (mermaidReady || typeof mermaid === 'undefined') return mermaidReady;
    mermaid.initialize({
      startOnLoad: false,
      theme: 'dark',
      securityLevel: 'strict',
      fontFamily: 'Consolas, "Courier New", monospace',
      flowchart: {
        htmlLabels: true,
        curve: 'basis',
        padding: 8,
        nodeSpacing: 20,
        rankSpacing: 28,
        diagramPadding: 6,
        wrappingWidth: 220,
        subGraphTitleMargin: { top: 4, bottom: 4 }
      }
    });
    mermaidReady = true;
    return true;
  }

  // Disable Mermaid auto-start before the first render() inserts .mermaid nodes.
  ensureMermaid();

  async function runMermaid() {
    if (!ensureMermaid()) return;
    const nodes = preview.querySelectorAll('.mermaid:not([data-processed])');
    if (!nodes.length) return;
    try {
      await mermaid.run({ nodes: Array.from(nodes) });
    } catch (err) {
      console.warn('Mermaid render failed', err);
    }
  }

  function scheduleMermaid() {
    clearTimeout(mermaidTimer);
    mermaidTimer = setTimeout(runMermaid, 120);
  }

  function render() {
    preview.innerHTML = markdown(editor.value);
    localStorage.setItem('offline-markdown-content', editor.value);
    scheduleMermaid();
  }

  function setTextDir(dir) {
    if (dir !== 'rtl' && dir !== 'ltr') return;
    if (textDir === dir) return;
    textDir = dir;
    saveTextDir(textDir);
    applyTextDir();
    render();
  }

  if (dirRtlBtn) {
    dirRtlBtn.addEventListener('click', function () {
      setTextDir('rtl');
    });
  }
  if (dirLtrBtn) {
    dirLtrBtn.addEventListener('click', function () {
      setTextDir('ltr');
    });
  }

  preview.addEventListener('change', function (e) {
    const input = e.target;
    if (!(input instanceof HTMLInputElement) || input.type !== 'checkbox') return;
    const box = input.closest('.code-box');
    if (!box) return;
    const idx = box.getAttribute('data-code-index');
    if (idx == null) return;
    const st = getCodeBoxState(idx);
    const on = input.checked;

    if (input.classList.contains('code-opt-flip')) {
      st.flip = on;
      box.classList.toggle('is-flip-arrows', on);
    } else if (input.classList.contains('code-opt-vazirmatn')) {
      st.vazirmatn = on;
      box.classList.toggle('is-vazirmatn', on);
    } else if (input.classList.contains('code-opt-rtl')) {
      st.rtl = on;
      box.classList.toggle('is-rtl', on);
    }
  });

  preview.addEventListener('click', async function (e) {
    const btn = e.target.closest('.code-copy');
    if (!btn) return;
    const box = btn.closest('.code-box, .mermaid-box');
    const codeEl = box && (box.querySelector('code') || box.querySelector('.mermaid-source'));
    if (!codeEl) return;
    const label = btn.querySelector('.code-copy-label');
    try {
      await navigator.clipboard.writeText(codeEl.textContent);
      btn.classList.add('is-copied');
      if (label) label.textContent = 'Copied';
      clearTimeout(btn._copyTimer);
      btn._copyTimer = setTimeout(function () {
        btn.classList.remove('is-copied');
        if (label) label.textContent = 'Copy';
      }, 1400);
    } catch (err) {
      console.warn('Clipboard write failed', err);
    }
  });

  const saved = localStorage.getItem('offline-markdown-content');
  if (saved !== null) editor.value = saved;

  const MAX_HISTORY = 50;
  const history = [];
  let histIndex = -1;
  let applyingHistory = false;
  let historyTimer = null;

  function takeSnapshot() {
    return {
      value: editor.value,
      start: editor.selectionStart,
      end: editor.selectionEnd
    };
  }

  function updateHistoryButtons() {
    const cur = takeSnapshot();
    const canUndo = histIndex > 0 || (histIndex >= 0 && history[histIndex] && history[histIndex].value !== cur.value);
    const canRedo = histIndex < history.length - 1;
    undoBtn.disabled = !canUndo;
    redoBtn.disabled = !canRedo;
  }

  function pushHistory() {
    if (applyingHistory) return;
    const snap = takeSnapshot();
    if (histIndex >= 0 && history[histIndex].value === snap.value) {
      history[histIndex] = snap;
      updateHistoryButtons();
      return;
    }
    history.splice(histIndex + 1);
    history.push(snap);
    while (history.length > MAX_HISTORY) history.shift();
    histIndex = history.length - 1;
    updateHistoryButtons();
  }

  function scheduleHistory() {
    if (applyingHistory) return;
    clearTimeout(historyTimer);
    historyTimer = setTimeout(pushHistory, 350);
    updateHistoryButtons();
  }

  function restoreSnapshot(snap) {
    applyingHistory = true;
    editor.value = snap.value;
    const len = editor.value.length;
    const start = Math.min(snap.start, len);
    const end = Math.min(snap.end, len);
    editor.setSelectionRange(start, end);
    render();
    applyingHistory = false;
    updateHistoryButtons();
  }

  function undo() {
    clearTimeout(historyTimer);
    const cur = takeSnapshot();
    if (histIndex >= 0 && history[histIndex].value !== cur.value) {
      pushHistory();
    }
    if (histIndex <= 0) {
      updateHistoryButtons();
      return;
    }
    histIndex--;
    restoreSnapshot(history[histIndex]);
  }

  function redo() {
    clearTimeout(historyTimer);
    if (histIndex >= history.length - 1) {
      updateHistoryButtons();
      return;
    }
    histIndex++;
    restoreSnapshot(history[histIndex]);
  }

  pushHistory();
  undoBtn.addEventListener('click', undo);
  redoBtn.addEventListener('click', redo);

  function setEditorValue(value) {
    clearTimeout(historyTimer);
    pushHistory();
    editor.value = value;
    editor.setSelectionRange(0, 0);
    render();
    pushHistory();
    editor.focus();
  }

  clearEditor.addEventListener('click', function () {
    setEditorValue('');
  });

  async function readClipboardPayload() {
    let text = '';
    let html = '';
    try {
      if (navigator.clipboard && navigator.clipboard.read) {
        const items = await navigator.clipboard.read();
        for (const item of items) {
          if (!html && item.types.includes('text/html')) {
            html = await (await item.getType('text/html')).text();
          }
          if (!text && item.types.includes('text/plain')) {
            text = await (await item.getType('text/plain')).text();
          }
        }
      }
    } catch (err) {
      // Fall through to readText — common when HTML permission is denied.
    }
    if (!text) {
      try {
        text = await navigator.clipboard.readText();
      } catch (err) {
        console.warn('Clipboard read failed', err);
      }
    }
    return { text, html };
  }

  async function replaceFromClipboardAction() {
    const { text, html } = await readClipboardPayload();
    if (!text && !html) return;
    setEditorValue(clipboardTextToMarkdown(text, html));
  }

  replaceFromClipboard.addEventListener('click', replaceFromClipboardAction);

  editor.addEventListener('paste', function (e) {
    const html = e.clipboardData && e.clipboardData.getData('text/html');
    const text = (e.clipboardData && e.clipboardData.getData('text/plain')) || '';
    if (!html && !text.includes('\t') && !/<\s*table\b/i.test(text)) return;
    const converted = clipboardTextToMarkdown(text, html);
    if (!converted || converted === text) return;
    e.preventDefault();
    clearTimeout(historyTimer);
    pushHistory();
    const start = editor.selectionStart;
    const end = editor.selectionEnd;
    editor.value = editor.value.slice(0, start) + converted + editor.value.slice(end);
    const caret = start + converted.length;
    editor.setSelectionRange(caret, caret);
    render();
    pushHistory();
  });

  editor.addEventListener('input', function () {
    render();
    scheduleHistory();
  });

  // Physical key codes so Ctrl+Z / Ctrl+Shift+Z work with Persian (and other) layouts
  document.addEventListener('keydown', function (e) {
    if (e.code === 'F4' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) {
      e.preventDefault();
      replaceFromClipboardAction();
      return;
    }
    const mod = e.ctrlKey || e.metaKey;
    if (mod && !e.altKey && e.code === 'KeyZ') {
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
      return;
    }
    if (mod && !e.altKey && !e.shiftKey && e.code === 'KeyY') {
      e.preventDefault();
      redo();
    }
  });

  editor.addEventListener('keydown', function (e) {
    if (e.key === 'Tab' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      clearTimeout(historyTimer);
      pushHistory();
      const start = this.selectionStart;
      const end = this.selectionEnd;
      this.value = this.value.substring(0, start) + '    ' + this.value.substring(end);
      this.selectionStart = this.selectionEnd = start + 4;
      render();
      pushHistory();
    }
  });

  // Desktop bridge resets undo/redo when switching document tabs.
  window.__mdViewerResetHistory = function () {
    clearTimeout(historyTimer);
    history.length = 0;
    histIndex = -1;
    pushHistory();
  };

  render();
})();
