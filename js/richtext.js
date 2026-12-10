// 富文本：白名单净化 + 轻量编辑工具条（字体 / 字号 / 加粗 / 颜色）
(function () {
  const RS = (window.RS = window.RS || {});
  const el = RS.util.el;

  const ALLOWED = { B: 'b', STRONG: 'strong', I: 'i', EM: 'em', U: 'u', S: 's', SPAN: 'span', DIV: 'div', P: 'div', BR: 'br' };
  const DROP = { SCRIPT: 1, STYLE: 1, IFRAME: 1, OBJECT: 1, EMBED: 1, LINK: 1, META: 1, IMG: 1, SVG: 1, MATH: 1, INPUT: 1, TEXTAREA: 1, SELECT: 1, TEMPLATE: 1 };
  const FAMILIES = ['SimHei', 'SimSun', 'KaiTi', 'STXingkai', 'FangSong', 'Microsoft YaHei', 'PingFang SC', 'Segoe UI'];
  const COLOR_RE = /^(#[0-9a-fA-F]{3,8}|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(?:,\s*(?:0|1|0?\.\d+)\s*)?\)|[a-zA-Z]{3,20})$/;
  const TAG_RE = /<\/?(b|strong|i|em|u|s|span|br|div|p)\b/i;

  function isHtml(value) {
    return TAG_RE.test(String(value == null ? '' : value));
  }

  function canonFamily(raw) {
    let s = String(raw || '').trim();
    if (!s || s.indexOf(',') >= 0) return '';
    s = s.replace(/^["']+|["']+$/g, '').trim();
    const hit = FAMILIES.find(function (f) { return f.toLowerCase() === s.toLowerCase(); });
    return hit || '';
  }

  function cleanStyle(node) {
    const st = node.style;
    if (!st) return '';
    const out = [];
    const color = st.getPropertyValue('color').trim();
    if (color && COLOR_RE.test(color)) out.push('color:' + color);
    const size = st.getPropertyValue('font-size').trim();
    const sm = size.match(/^([\d.]+)px$/);
    if (sm) {
      const n = parseFloat(sm[1]);
      if (n >= 9 && n <= 40) out.push('font-size:' + n + 'px');
    }
    const weight = st.getPropertyValue('font-weight').trim().toLowerCase();
    if (/^(normal|bold|[1-9]00)$/.test(weight)) out.push('font-weight:' + weight);
    const fam = canonFamily(st.getPropertyValue('font-family'));
    if (fam) out.push('font-family:\'' + fam + '\'');
    const fstyle = st.getPropertyValue('font-style').trim().toLowerCase();
    if (fstyle === 'italic' || fstyle === 'normal') out.push('font-style:' + fstyle);
    const deco = (st.getPropertyValue('text-decoration-line') + ' ' + st.getPropertyValue('text-decoration')).toLowerCase();
    if (deco.indexOf('underline') >= 0) out.push('text-decoration:underline');
    else if (deco.indexOf('line-through') >= 0) out.push('text-decoration:line-through');
    return out.join(';');
  }

  function sanitize(input) {
    const tpl = document.createElement('template');
    tpl.innerHTML = String(input == null ? '' : input);
    const out = document.createElement('div');

    function walk(node, parent) {
      for (const child of Array.from(node.childNodes)) {
        if (child.nodeType === Node.TEXT_NODE) {
          const text = child.nodeValue.replace(/\u200b/g, '');
          if (text) parent.append(document.createTextNode(text));
          continue;
        }
        if (child.nodeType !== Node.ELEMENT_NODE) continue;
        const tag = child.tagName;
        if (DROP[tag]) continue;
        if (tag === 'BR') {
          parent.append(document.createElement('br'));
          continue;
        }
        const name = ALLOWED[tag];
        if (!name) {
          walk(child, parent);
          continue;
        }
        const clean = document.createElement(name);
        const style = cleanStyle(child);
        if (style) clean.setAttribute('style', style);
        if (name !== 'br') walk(child, clean);
        if (name === 'span' && !style) {
          while (clean.firstChild) parent.append(clean.firstChild);
        } else if (name !== 'br' && name !== 'div' && !clean.firstChild) {
          // 空的内联格式标签（如输入占位标记）直接丢弃
        } else {
          parent.append(clean);
        }
      }
    }

    walk(tpl.content, out);
    return out.innerHTML;
  }

  function plain(value) {
    const s = String(value == null ? '' : value);
    if (!isHtml(s)) return s;
    const div = document.createElement('div');
    div.innerHTML = sanitize(s);
    return (div.textContent || '').replace(/\u00a0/g, ' ');
  }

  function escapeHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function render(value) {
    const s = String(value == null ? '' : value);
    if (!isHtml(s)) return escapeHtml(s).replace(/\r?\n/g, '<br>');
    return sanitize(s);
  }

  function toHtml(root) {
    if (!root) return '';
    const html = sanitize(root.innerHTML);
    if (!plain(html).trim()) return '';
    return html;
  }

  // ---------- 编辑工具条 ----------
  const FONT_OPTIONS = [
    ['Microsoft YaHei', '默认'], ['SimHei', '黑体'], ['SimSun', '宋体'],
    ['KaiTi', '楷体'], ['STXingkai', '行楷'], ['FangSong', '仿宋'], ['PingFang SC', '苹方']
  ];
  const SIZE_OPTIONS = [['14px', '默认'], ['12px', '12'], ['13px', '13'], ['15px', '15'], ['16px', '16'], ['18px', '18'], ['20px', '20'], ['24px', '24'], ['28px', '28']];

  function exec(cmd, value) {
    try {
      document.execCommand('styleWithCSS', false, true);
      document.execCommand(cmd, false, value == null ? null : value);
    } catch (_) { /* 浏览器不支持时忽略 */ }
  }

  const KEYWORD_SIZE = { 'xx-small': 1, 'x-small': 1, 'small': 1, 'medium': 1, 'large': 1, 'x-large': 1, 'xx-large': 1, 'xxx-large': 1 };

  function convertFontSize(root, px) {
    const fonts = Array.from(root.querySelectorAll('font[size="7"]'));
    for (const f of fonts) {
      const span = document.createElement('span');
      span.style.fontSize = px;
      while (f.firstChild) span.append(f.firstChild);
      f.replaceWith(span);
    }
    for (const span of Array.from(root.querySelectorAll('span'))) {
      if (KEYWORD_SIZE[span.style.fontSize]) span.style.fontSize = px;
    }
  }

  function toolbar(opts) {
    opts = opts || {};
    const getEditor = opts.getEditor || function () { return null; };
    let savedRange = null;

    function saveSel() {
      const ed = getEditor();
      const sel = window.getSelection();
      if (!ed || !sel || !sel.rangeCount) return;
      const r = sel.getRangeAt(0);
      if (ed.contains(r.commonAncestorContainer)) savedRange = r.cloneRange();
    }

    function restoreSel() {
      if (!savedRange) return;
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(savedRange);
    }

    function afterChange() {
      const ed = getEditor();
      if (ed && opts.onChange) opts.onChange(ed);
    }

    function updateBoldState() {
      const ed = getEditor();
      const sel = window.getSelection();
      let on = false;
      if (ed && sel && sel.rangeCount) {
        const r = sel.getRangeAt(0);
        if (ed.contains(r.commonAncestorContainer)) {
          try { on = document.queryCommandState('bold'); } catch (_) { on = false; }
        }
      }
      bold.classList.toggle('active', !!on);
      bold.setAttribute('aria-pressed', on ? 'true' : 'false');
    }

    function applyCaretStyle(cmd, value, px) {
      const ed = getEditor();
      if (!ed) return;
      const ZW = '\u200b';
      let html = '';
      if (cmd === 'bold') {
        let on = false;
        try { on = document.queryCommandState('bold'); } catch (_) { on = false; }
        html = on
          ? '<span data-rt-caret="1" style="font-weight:normal">' + ZW + '</span>'
          : '<b data-rt-caret="1">' + ZW + '</b>';
      } else if (cmd === 'fontName') {
        const fam = canonFamily(value);
        if (!fam) return;
        html = '<span data-rt-caret="1" style="font-family:\'' + fam + '\'">' + ZW + '</span>';
      } else if (cmd === 'foreColor') {
        const color = String(value || '').trim();
        if (!COLOR_RE.test(color)) return;
        html = '<span data-rt-caret="1" style="color:' + color + '">' + ZW + '</span>';
      } else if (cmd === 'fontSize') {
        const size = String(px || '').trim();
        if (!/^\d+(\.\d+)?px$/.test(size)) return;
        html = '<span data-rt-caret="1" style="font-size:' + size + '">' + ZW + '</span>';
      }
      if (!html) return;
      for (const old of Array.from(ed.querySelectorAll('[data-rt-caret]'))) old.removeAttribute('data-rt-caret');
      exec('insertHTML', html);
      const marker = ed.querySelector('[data-rt-caret="1"]');
      if (!marker) return;
      const r = document.createRange();
      r.selectNodeContents(marker);
      r.collapse(false);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(r);
    }

    function apply(cmd, value, px) {
      const ed = getEditor();
      if (!ed) return;
      saveSel();
      ed.focus();
      restoreSel();
      const sel = window.getSelection();
      let collapsed = false;
      if (sel && sel.rangeCount) {
        const r = sel.getRangeAt(0);
        collapsed = r.collapsed && ed.contains(r.commonAncestorContainer);
      }
      if (collapsed && (cmd === 'bold' || cmd === 'fontName' || cmd === 'foreColor' || cmd === 'fontSize')) {
        applyCaretStyle(cmd, value, px);
      } else {
        exec(cmd, value);
        if (cmd === 'fontSize' && px) convertFontSize(ed, px);
      }
      afterChange();
      updateBoldState();
    }

    const fontSel = el('select', { class: 'rt-select', title: '字体', 'aria-label': '字体' });
    for (const f of FONT_OPTIONS) fontSel.append(el('option', { value: f[0], text: f[1] }));
    fontSel.addEventListener('focus', saveSel);
    fontSel.addEventListener('change', function () { apply('fontName', fontSel.value); });

    const sizeSel = el('select', { class: 'rt-select', title: '字号', 'aria-label': '字号' });
    for (const s of SIZE_OPTIONS) sizeSel.append(el('option', { value: s[0], text: s[1] }));
    sizeSel.addEventListener('focus', saveSel);
    sizeSel.addEventListener('change', function () { apply('fontSize', '7', sizeSel.value); });

    const bold = el('button', {
      class: 'rt-btn', type: 'button', title: '加粗', text: 'B', 'aria-label': '加粗',
      onmousedown: function (e) { saveSel(); e.preventDefault(); },
      onclick: function () { apply('bold'); }
    });

    const color = el('input', {
      class: 'rt-color', type: 'color', value: '#26332f', title: '文字颜色', 'aria-label': '文字颜色'
    });
    color.addEventListener('focus', saveSel);
    color.addEventListener('mousedown', saveSel);
    color.addEventListener('change', function () { apply('foreColor', color.value); });

    const ed = getEditor();
    if (ed) {
      ['focus', 'mouseup', 'keyup', 'input'].forEach(function (evt) {
        ed.addEventListener(evt, updateBoldState);
      });
    }
    function onSelectionChange() {
      if (!bold.isConnected) {
        document.removeEventListener('selectionchange', onSelectionChange);
        return;
      }
      updateBoldState();
    }
    document.addEventListener('selectionchange', onSelectionChange);
    updateBoldState();

    return el('div', { class: 'rt-toolbar' + (opts.inline ? ' rt-toolbar-inline' : '') }, fontSel, sizeSel, bold, color);
  }

  function editor(opts) {
    opts = opts || {};
    const root = el('div', {
      class: 'rt-content', contenteditable: 'true',
      'aria-label': opts.ariaLabel || opts.label || '内容'
    });
    root.dataset.placeholder = opts.placeholder || '';
    if (opts.minHeight) root.style.minHeight = opts.minHeight;
    root.innerHTML = render(opts.value);

    function emit() {
      if (opts.onChange) opts.onChange(toHtml(root));
    }

    root.addEventListener('input', function () {
      if (!plain(root.innerHTML).trim() && !root.querySelector('span,b,strong,i,em,u,s')) root.innerHTML = '';
      emit();
    });
    root.addEventListener('paste', function (e) {
      e.preventDefault();
      const text = (e.clipboardData || window.clipboardData).getData('text/plain');
      document.execCommand('insertText', false, text);
    });

    const bar = toolbar({ getEditor: function () { return root; }, onChange: emit });
    return el('div', { class: 'rt-box' }, bar, root);
  }

  RS.richtext = {
    isHtml: isHtml,
    sanitize: sanitize,
    plain: plain,
    render: render,
    toHtml: toHtml,
    toolbar: toolbar,
    editor: editor
  };
})();
