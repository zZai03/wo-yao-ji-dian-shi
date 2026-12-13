// 富文本：白名单净化 + 轻量编辑工具条（字体 / 字号 / 加粗 / 颜色）
(function () {
  const RS = (window.RS = window.RS || {});
  const el = RS.util.el;

  const ALLOWED = { B: 'b', STRONG: 'strong', I: 'i', EM: 'em', U: 'u', S: 's', SPAN: 'span', DIV: 'div', P: 'div', BR: 'br' };
  const DROP = { SCRIPT: 1, STYLE: 1, IFRAME: 1, OBJECT: 1, EMBED: 1, LINK: 1, META: 1, IMG: 1, SVG: 1, MATH: 1, INPUT: 1, TEXTAREA: 1, SELECT: 1, TEMPLATE: 1 };
  const FAMILIES = ['SimHei', 'SimSun', 'KaiTi', 'STXingkai', 'RSXingkai', 'FangSong', 'Microsoft YaHei', 'PingFang SC', 'Segoe UI'];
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
    ['KaiTi', '楷体'], ['RSXingkai', '行楷'], ['FangSong', '仿宋'], ['PingFang SC', '苹方']
  ];
  const SIZE_OPTIONS = [['14px', '默认'], ['12px', '12'], ['13px', '13'], ['15px', '15'], ['16px', '16'], ['18px', '18'], ['20px', '20'], ['24px', '24'], ['28px', '28']];
  const DEFAULT_FAMILY = FONT_OPTIONS[0][0];
  const DEFAULT_SIZE = SIZE_OPTIONS[0][0];
  const DEFAULT_COLOR = '#26332f';
  // 恢复默认样式时回到当前皮肤的文字色（夜间为浅色）；无皮肤变量时回退墨黑
  function themeInk() {
    try {
      const v = getComputedStyle(document.documentElement).getPropertyValue('--ink').trim();
      if (v) return v;
    } catch (_) {}
    return DEFAULT_COLOR;
  }
  const PALETTE = [
    ['#d64541', '红'], ['#e0782f', '橙'], ['#e3b23c', '黄'], ['#4f9e4f', '绿'], ['#3a9a95', '青'], ['#4a7fb5', '蓝'], ['#7a6bb0', '紫'],
    ['#9e3b3b', '酒红'], ['#8a5a3b', '棕'], ['#6b6b35', '橄榄'], ['#2f6b4f', '深绿'], ['#2f6360', '墨青'], ['#334f80', '藏蓝'], ['#553f7a', '深紫'],
    ['#d98a84', '浅红'], ['#dfa06b', '浅橙'], ['#cdb35c', '浅黄'], ['#8fbf8f', '浅绿'], ['#82b8b4', '浅青'], ['#8fadd1', '浅蓝'], ['#ab9dcc', '浅紫'],
    ['#26332f', '墨黑'], ['#4f5a56', '深灰'], ['#6b7673', '中灰'], ['#9aa5a1', '浅灰']
  ];

  function exec(cmd, value) {
    try {
      document.execCommand('styleWithCSS', false, true);
      document.execCommand(cmd, false, value == null ? null : value);
    } catch (_) { /* 浏览器不支持时忽略 */ }
  }

  // 依据光标处实际计算样式判断粗体：queryCommandState 在嵌套 span 覆盖场景下可能失真
  function effectiveBold(ed) {
    const sel = window.getSelection();
    if (!ed || !sel || !sel.rangeCount) return false;
    let node = sel.getRangeAt(0).startContainer;
    if (node.nodeType === Node.TEXT_NODE) node = node.parentElement;
    if (!node || !ed.contains(node)) return false;
    const w = getComputedStyle(node).fontWeight;
    if (w === 'bold' || w === 'bolder') return true;
    const n = parseInt(w, 10);
    return !isNaN(n) && n >= 600;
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
          if (r.collapsed) {
            on = effectiveBold(ed);
          } else {
            try { on = document.queryCommandState('bold'); } catch (_) { on = false; }
          }
        }
      }
      bold.classList.toggle('active', !!on);
      bold.setAttribute('aria-pressed', on ? 'true' : 'false');
    }

    // 折叠光标处累积样式：多次设置字体/字号/颜色/加粗时合并进同一个占位标记，
    // 避免 insertHTML 把新标记插成兄弟节点导致先前样式丢失
    function caretState(ed, marker) {
      const st = { color: '', fontSize: '', fontFamily: '', bold: false };
      if (marker) {
        st.color = marker.style.getPropertyValue('color').trim();
        const size = marker.style.getPropertyValue('font-size').trim();
        if (/^\d+(\.\d+)?px$/.test(size)) st.fontSize = size;
        st.fontFamily = canonFamily(marker.style.getPropertyValue('font-family'));
        const w = marker.style.getPropertyValue('font-weight').trim().toLowerCase();
        st.bold = w === 'bold' || (!w && effectiveBold(ed)) || parseInt(w, 10) >= 600;
        return st;
      }
      st.bold = effectiveBold(ed);
      const sel = window.getSelection();
      if (!sel || !sel.rangeCount) return st;
      let node = sel.getRangeAt(0).startContainer;
      if (node.nodeType === Node.TEXT_NODE) node = node.parentElement;
      while (node && node !== ed && ed.contains(node)) {
        const s = node.style;
        if (s) {
          if (!st.color) {
            const c = s.getPropertyValue('color').trim();
            if (c && COLOR_RE.test(c)) st.color = c;
          }
          if (!st.fontSize) {
            const m = s.getPropertyValue('font-size').trim().match(/^([\d.]+)px$/);
            if (m && parseFloat(m[1]) >= 9 && parseFloat(m[1]) <= 40) st.fontSize = m[1] + 'px';
          }
          if (!st.fontFamily) st.fontFamily = canonFamily(s.getPropertyValue('font-family'));
        }
        node = node.parentElement;
      }
      return st;
    }

    function applyCaretStyle(cmd, value, px) {
      const ed = getEditor();
      if (!ed) return;
      const sel = window.getSelection();
      if (!sel || !sel.rangeCount) return;
      let range = sel.getRangeAt(0);
      if (!range.collapsed || !ed.contains(range.commonAncestorContainer)) return;

      let node = range.startContainer;
      if (node.nodeType === Node.TEXT_NODE) node = node.parentElement;
      const near = node && node.closest ? node.closest('[data-rt-caret="1"]') : null;
      const marker = near && ed.contains(near) && !near.textContent.replace(/\u200b/g, '') ? near : null;

      const st = caretState(ed, marker);
      if (cmd === 'bold') {
        st.bold = !st.bold;
      } else if (cmd === 'fontName') {
        const fam = canonFamily(value);
        if (!fam) return;
        st.fontFamily = fam;
      } else if (cmd === 'foreColor') {
        const color = String(value || '').trim();
        if (!COLOR_RE.test(color)) return;
        st.color = color;
      } else if (cmd === 'fontSize') {
        const size = String(px || '').trim();
        if (!/^\d+(\.\d+)?px$/.test(size)) return;
        st.fontSize = size;
      } else if (cmd === 'reset') {
        st.color = themeInk();
        st.fontSize = DEFAULT_SIZE;
        st.fontFamily = DEFAULT_FAMILY;
        st.bold = false;
      }
      const parts = [];
      if (st.color) parts.push('color:' + st.color);
      if (st.fontSize) parts.push('font-size:' + st.fontSize);
      parts.push('font-weight:' + (st.bold ? 'bold' : 'normal'));
      if (st.fontFamily) parts.push('font-family:\'' + st.fontFamily + '\'');
      const style = parts.join(';');

      if (marker) {
        marker.setAttribute('style', style);
        range = document.createRange();
        range.selectNodeContents(marker);
        range.collapse(false);
        sel.removeAllRanges();
        sel.addRange(range);
        return;
      }
      for (const old of Array.from(ed.querySelectorAll('[data-rt-caret]'))) {
        if (old.textContent.replace(/\u200b/g, '')) old.removeAttribute('data-rt-caret');
        else old.remove();
      }
      const span = document.createElement('span');
      span.setAttribute('data-rt-caret', '1');
      span.setAttribute('style', style);
      span.textContent = '\u200b';
      range = sel.getRangeAt(0);
      range.insertNode(span);
      range.selectNodeContents(span);
      range.collapse(false);
      sel.removeAllRanges();
      sel.addRange(range);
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

    function applyReset() {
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
      if (collapsed) {
        applyCaretStyle('reset');
      } else {
        exec('removeFormat');
      }
      fontSel.value = DEFAULT_FAMILY;
      sizeSel.value = DEFAULT_SIZE;
      lastColor = themeInk();
      colorDot.style.background = lastColor;
      colorBtn.dataset.color = lastColor;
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

    let lastColor = themeInk();
    const colorWrap = el('div', { class: 'rt-color-wrap' });
    const colorDot = el('span', { class: 'rt-color-dot' });
    colorDot.style.background = lastColor;
    const colorBtn = el('button', {
      class: 'rt-btn rt-color-btn', type: 'button', title: '文字颜色', 'aria-label': '文字颜色',
      'aria-expanded': 'false', 'data-color': lastColor,
      onmousedown: function (e) { saveSel(); e.preventDefault(); },
      onclick: function () { togglePalette(); }
    }, colorDot);
    colorWrap.append(colorBtn);
    let palette = null;

    function closePalette() {
      if (!palette) return;
      palette.remove();
      palette = null;
      colorBtn.setAttribute('aria-expanded', 'false');
      document.removeEventListener('pointerdown', onDocDown, true);
    }

    function onDocDown(e) {
      if (!colorBtn.isConnected) {
        closePalette();
        return;
      }
      if (palette && !palette.contains(e.target) && !colorBtn.contains(e.target)) closePalette();
    }

    function togglePalette() {
      if (palette) {
        closePalette();
        return;
      }
      palette = el('div', { class: 'rt-palette', role: 'listbox', 'aria-label': '颜色盘' });
      for (const entry of PALETTE) {
        const swatch = el('button', {
          class: 'rt-swatch' + (entry[0] === lastColor ? ' active' : ''),
          type: 'button', title: entry[1], 'aria-label': entry[1], 'data-color': entry[0],
          style: { background: entry[0] },
          onmousedown: function (e) { e.preventDefault(); },
          onclick: function (e) {
            e.stopPropagation();
            lastColor = entry[0];
            colorDot.style.background = lastColor;
            colorBtn.dataset.color = lastColor;
            closePalette();
            apply('foreColor', lastColor);
          }
        });
        palette.append(swatch);
      }
      colorWrap.append(palette);
      colorBtn.setAttribute('aria-expanded', 'true');
      setTimeout(function () { document.addEventListener('pointerdown', onDocDown, true); }, 0);
    }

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

    const resetBtn = el('button', {
      class: 'rt-btn rt-reset-btn', type: 'button', title: '恢复默认样式（字体/字号/加粗/颜色）', 'aria-label': '恢复默认样式', text: '↺',
      onmousedown: function (e) { saveSel(); e.preventDefault(); },
      onclick: function () { applyReset(); }
    });

    return el('div', { class: 'rt-toolbar' + (opts.inline ? ' rt-toolbar-inline' : '') }, fontSel, sizeSel, bold, colorWrap, resetBtn);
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
