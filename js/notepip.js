// 便签悬浮窗：应用内可拖动/缩放小窗 + 桌面悬浮窗（Document PiP，弹窗回退），与主页便签实时同步
(function () {
  const RS = (window.RS = window.RS || {});

  let state = null;

  const STORE_KEY = 'rsdg_note_float';
  const MIN_W = 260;
  const MIN_H = 220;
  const MAX_SIZE = 720;

  const DESKTOP_CSS = [
    'html,body{height:100%;}',
    'body.note-desktop-body{margin:0;background:var(--bg,#eef4f2);color:var(--ink,#26332f);font-family:"Microsoft YaHei","PingFang SC","Segoe UI",system-ui,sans-serif;display:flex;overflow:hidden;}',
    '.note-float{--note-alpha:.86;flex:1;min-width:0;min-height:0;display:flex;flex-direction:column;padding:10px 12px 12px;background:rgba(250,252,251,var(--note-alpha));}',
    '.note-float-head{display:flex;align-items:center;gap:8px;flex-shrink:0;padding-bottom:8px;border-bottom:1px solid var(--line,rgba(38,60,54,.08));}',
    '.note-float-label{font-size:11.5px;letter-spacing:2.5px;color:var(--muted,#94a5a0);font-weight:600;}',
    '.note-float-hint{flex:1;min-width:0;font-size:10.5px;color:var(--faint,#a9b7b3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
    '.note-float-back{height:24px;padding:0 9px;border:1px solid var(--line,rgba(38,60,54,.12));border-radius:8px;background:rgba(255,255,255,.5);color:var(--ink-2,#5d6f69);font-size:10.5px;letter-spacing:1px;cursor:pointer;flex-shrink:0;}',
    '.note-float-back:hover{background:var(--accent-soft,#e6f4f1);}',
    '.note-float-close{width:24px;height:24px;border:none;border-radius:8px;background:transparent;color:var(--muted,#94a5a0);font-size:17px;line-height:1;cursor:pointer;flex-shrink:0;}',
    '.note-float-close:hover{background:rgba(38,60,54,.08);color:var(--ink,#26332f);}',
    '.note-float-content{flex:1;min-height:0;overflow-y:auto;outline:none;margin-top:8px;background:var(--card,rgba(255,255,255,.72));border:1px solid var(--line,rgba(255,255,255,.8));border-radius:12px;padding:10px 12px;font-size:14.5px;line-height:1.75;white-space:pre-wrap;overflow-wrap:anywhere;}',
    '.note-float-content:empty::before{content:attr(data-placeholder);color:var(--faint,#b9c7c3);pointer-events:none;}',
    '.note-float-foot{display:flex;align-items:center;gap:8px;flex-shrink:0;padding-top:8px;border-top:1px solid var(--line,rgba(38,60,54,.08));margin-top:8px;}',
    '.note-float-alpha-label{font-size:10.5px;color:var(--muted,#94a5a0);letter-spacing:1px;}',
    '.note-float-alpha{flex:1;min-width:0;height:14px;margin:0;accent-color:var(--accent,#2fa39b);cursor:pointer;}',
    '.note-float-alpha-val{width:34px;text-align:right;font-size:10.5px;color:var(--ink-2,#5d6f69);font-variant-numeric:tabular-nums;}',
    '[data-mode="night"] .note-float{background:rgba(24,32,38,var(--note-alpha));}',
    '[data-mode="night"] .note-float-back{background:rgba(255,255,255,.05);}',
    '[data-mode="night"] .note-float-content{background:var(--card,#1c252b);}'
  ].join('');

  function readSaved() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return {};
      const obj = JSON.parse(raw);
      return obj && typeof obj === 'object' ? obj : {};
    } catch (_) { return {}; }
  }

  function writeRaw(obj) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(obj)); } catch (_) { /* ignore */ }
  }

  function clamp(v, min, max) {
    return Math.min(Math.max(v, min), Math.max(min, max));
  }

  function saveState() {
    if (!state) return;
    const cur = {
      fixed: !!state.fixed,
      alpha: state.alpha,
      left: state.left || 0,
      top: state.top || 0,
      width: state.width || 0,
      height: state.height || 0
    };
    if (state.panel) {
      cur.left = parseFloat(state.panel.style.left) || cur.left;
      cur.top = parseFloat(state.panel.style.top) || cur.top;
      cur.width = state.panel.offsetWidth || cur.width;
      cur.height = state.panel.offsetHeight || cur.height;
    } else if (state.pipWin) {
      try {
        if (state.pipWin.innerWidth > 0) cur.width = state.pipWin.innerWidth;
        if (state.pipWin.innerHeight > 0) cur.height = state.pipWin.innerHeight;
      } catch (_) { /* ignore */ }
    }
    writeRaw(cur);
  }

  function isSupported() {
    return typeof document !== 'undefined';
  }

  function desktopSupported() {
    if (typeof window === 'undefined') return false;
    if (window.documentPictureInPicture && typeof window.documentPictureInPicture.requestWindow === 'function') return true;
    return typeof window.open === 'function';
  }

  function buildContent(doc, value, onInput, opts) {
    opts = opts || {};
    const head = doc.createElement('div');
    head.className = 'note-float-head';

    const label = doc.createElement('span');
    label.className = 'note-float-label';
    label.textContent = '便签';

    const hint = doc.createElement('span');
    hint.className = 'note-float-hint';
    hint.textContent = opts.hint || '拖动移动 · 实时同步';

    head.append(label, hint);

    let fixBtn = null;
    if (opts.onToggleFix) {
      fixBtn = doc.createElement('button');
      fixBtn.type = 'button';
      fixBtn.className = 'note-float-fix';
      fixBtn.title = '固定小窗位置';
      fixBtn.setAttribute('aria-label', '固定小窗位置');
      fixBtn.setAttribute('aria-pressed', 'false');
      fixBtn.textContent = '固定';
      fixBtn.addEventListener('click', opts.onToggleFix);
      head.append(fixBtn);
    }

    let backBtn = null;
    if (opts.onBack) {
      backBtn = doc.createElement('button');
      backBtn.type = 'button';
      backBtn.className = 'note-float-back';
      backBtn.title = '收回页面内小窗';
      backBtn.setAttribute('aria-label', '收回页面内小窗');
      backBtn.textContent = '回页面';
      backBtn.addEventListener('click', opts.onBack);
      head.append(backBtn);
    }

    let deskBtn = null;
    if (opts.onDesktop) {
      deskBtn = doc.createElement('button');
      deskBtn.type = 'button';
      deskBtn.className = 'note-float-desktop';
      deskBtn.title = '弹出为桌面悬浮窗，可拖动窗口边缘调整大小';
      deskBtn.setAttribute('aria-label', '弹出为桌面悬浮窗');
      deskBtn.textContent = '桌面';
      deskBtn.addEventListener('click', opts.onDesktop);
      head.append(deskBtn);
    }

    if (opts.onClose) {
      const close = doc.createElement('button');
      close.type = 'button';
      close.className = 'note-float-close';
      close.title = '关闭悬浮窗';
      close.setAttribute('aria-label', '关闭悬浮窗');
      close.textContent = '×';
      close.addEventListener('click', opts.onClose);
      head.append(close);
    }

    const root = doc.createElement('div');
    root.className = 'note-float-content';
    root.contentEditable = 'true';
    root.setAttribute('aria-label', '悬浮便签');
    root.setAttribute('data-placeholder', '记录当前需时刻提醒自己的事……');
    root.innerHTML = RS.richtext.render(value);

    root.addEventListener('input', function () {
      if (onInput) onInput(RS.richtext.toHtml(root));
    });
    root.addEventListener('paste', function (e) {
      e.preventDefault();
      const text = (e.clipboardData || window.clipboardData).getData('text/plain');
      doc.execCommand('insertText', false, text);
    });

    const wrap = doc.createElement('div');
    wrap.className = 'note-float';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-label', '便签悬浮窗');

    const foot = doc.createElement('div');
    foot.className = 'note-float-foot';
    const alphaLabel = doc.createElement('span');
    alphaLabel.className = 'note-float-alpha-label';
    alphaLabel.textContent = '透明';
    const alphaInput = doc.createElement('input');
    alphaInput.type = 'range';
    alphaInput.className = 'note-float-alpha';
    alphaInput.min = '35';
    alphaInput.max = '100';
    alphaInput.step = '1';
    alphaInput.value = String(opts.alpha == null ? 86 : opts.alpha);
    alphaInput.title = '调节悬浮窗透明度';
    alphaInput.setAttribute('aria-label', '悬浮窗透明度');
    const alphaVal = doc.createElement('span');
    alphaVal.className = 'note-float-alpha-val';
    alphaVal.textContent = alphaInput.value + '%';
    alphaInput.addEventListener('input', function () {
      alphaVal.textContent = alphaInput.value + '%';
      if (opts.onAlpha) opts.onAlpha(parseInt(alphaInput.value, 10));
    });
    foot.append(alphaLabel, alphaInput, alphaVal);

    const grip = doc.createElement('div');
    grip.className = 'note-float-resize';
    grip.title = '拖动调整小窗大小';
    grip.setAttribute('aria-label', '调整小窗大小');

    wrap.append(head, root, foot, grip);
    return {
      wrap: wrap, head: head, root: root, hint: hint, fixBtn: fixBtn,
      deskBtn: deskBtn, backBtn: backBtn, grip: grip,
      alphaInput: alphaInput, alphaVal: alphaVal
    };
  }

  function placeInitial(panel) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const w = panel.offsetWidth || 330;
    const h = panel.offsetHeight || 320;
    let left = vw - w - 24;
    let top = 80;

    const phone = document.getElementById('phone');
    if (phone) {
      const r = phone.getBoundingClientRect();
      const gap = 18;
      if (vw - r.right >= w + gap * 2) left = r.right + gap;
      else if (r.left >= w + gap * 2) left = r.left - w - gap;
      else left = r.right - w - 18;
      top = r.top + 64;
    }

    panel.style.left = clamp(left, 8, vw - w - 8) + 'px';
    panel.style.top = clamp(top, 8, vh - h - 8) + 'px';
  }

  function keepInView(panel) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const w = panel.offsetWidth || 0;
    const h = panel.offsetHeight || 0;
    const left = parseFloat(panel.style.left) || 0;
    const top = parseFloat(panel.style.top) || 0;
    panel.style.left = clamp(left, 8, vw - w - 8) + 'px';
    panel.style.top = clamp(top, 8, vh - h - 8) + 'px';
  }

  function enableDrag(panel, head, isLocked) {
    let drag = null;

    head.addEventListener('pointerdown', function (e) {
      if (e.target.closest('button')) return;
      if (isLocked && isLocked()) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      drag = {
        id: e.pointerId,
        sx: e.clientX, sy: e.clientY,
        left: parseFloat(panel.style.left) || 0,
        top: parseFloat(panel.style.top) || 0
      };
      panel.classList.add('dragging');
      try { head.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
      e.preventDefault();
    });

    head.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      const left = drag.left + e.clientX - drag.sx;
      const top = drag.top + e.clientY - drag.sy;
      const w = panel.offsetWidth || 0;
      const h = panel.offsetHeight || 0;
      panel.style.left = clamp(left, 8, window.innerWidth - w - 8) + 'px';
      panel.style.top = clamp(top, 8, window.innerHeight - h - 8) + 'px';
    });

    function stop(e) {
      if (!drag || e.pointerId !== drag.id) return;
      drag = null;
      panel.classList.remove('dragging');
      try { head.releasePointerCapture(e.pointerId); } catch (_) { /* ignore */ }
      saveState();
    }

    head.addEventListener('pointerup', stop);
    head.addEventListener('pointercancel', stop);
  }

  function enableResize(panel) {
    const grip = panel.querySelector('.note-float-resize');
    if (!grip) return;
    let rz = null;

    grip.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      rz = { id: e.pointerId, sx: e.clientX, sy: e.clientY, w: panel.offsetWidth || 0, h: panel.offsetHeight || 0 };
      panel.classList.add('resizing');
      try { grip.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
      e.preventDefault();
      e.stopPropagation();
    });

    grip.addEventListener('pointermove', function (e) {
      if (!rz || e.pointerId !== rz.id) return;
      const maxW = Math.min(MAX_SIZE, window.innerWidth - 16);
      const maxH = Math.min(MAX_SIZE, window.innerHeight - 16);
      const w = clamp(rz.w + e.clientX - rz.sx, MIN_W, maxW);
      const h = clamp(rz.h + e.clientY - rz.sy, MIN_H, maxH);
      panel.style.width = w + 'px';
      panel.style.height = h + 'px';
      keepInView(panel);
    });

    function stop(e) {
      if (!rz || e.pointerId !== rz.id) return;
      rz = null;
      panel.classList.remove('resizing');
      try { grip.releasePointerCapture(e.pointerId); } catch (_) { /* ignore */ }
      saveState();
    }

    grip.addEventListener('pointerup', stop);
    grip.addEventListener('pointercancel', stop);
  }

  function syncMain(html) {
    const root = document.querySelector('.note-editor .rt-content');
    if (!root || root === document.activeElement || root.contains(document.activeElement)) return;
    const next = RS.richtext.render(html);
    if (root.innerHTML !== next) root.innerHTML = next;
  }

  function applyFixedUI() {
    if (!state) return;
    const panel = state.panel;
    const ui = state.ui || {};
    if (!panel || !ui.fixBtn) return;
    panel.classList.toggle('fixed', !!state.fixed);
    if (ui.hint) ui.hint.textContent = state.fixed ? '已固定 · 位置锁定' : '拖动移动 · 实时同步';
    ui.fixBtn.textContent = state.fixed ? '已固定' : '固定';
    ui.fixBtn.classList.toggle('active', !!state.fixed);
    ui.fixBtn.setAttribute('aria-pressed', state.fixed ? 'true' : 'false');
    ui.fixBtn.title = state.fixed ? '取消固定，恢复拖动' : '固定小窗位置';
  }

  function setFixed(flag) {
    if (!state || !state.panel) return false;
    state.fixed = !!flag;
    applyFixedUI();
    saveState();
    return state.fixed;
  }

  function applyAlpha(pct, silent) {
    if (!state) return;
    pct = clamp(Math.round(pct), 35, 100);
    state.alpha = pct;
    const ui = state.ui;
    if (ui && ui.wrap) ui.wrap.style.setProperty('--note-alpha', (pct / 100).toFixed(2));
    if (ui && ui.alphaInput) ui.alphaInput.value = String(pct);
    if (ui && ui.alphaVal) ui.alphaVal.textContent = pct + '%';
    if (!silent) saveState();
  }

  function installDesktopShell(win) {
    const doc = win.document;
    try { doc.title = '便签 · 我要记点事'; } catch (_) { /* ignore */ }
    let head = doc.head;
    if (!head) {
      head = doc.createElement('head');
      doc.documentElement.insertBefore(head, doc.documentElement.firstChild);
    }
    if (!doc.getElementById('rsdg-note-desktop-style')) {
      const style = doc.createElement('style');
      style.id = 'rsdg-note-desktop-style';
      style.textContent = DESKTOP_CSS;
      head.append(style);
    }
    // 把当前皮肤变量与白天/夜间属性带入桌面小窗，使其与主界面同色
    try {
      if (RS.skin && RS.skin.applyTo) RS.skin.applyTo(doc.documentElement, RS.skin.state);
    } catch (_) { /* ignore */ }
    if (!doc.getElementById('rsdg-xingkai-font')) {
      const link = doc.createElement('link');
      link.id = 'rsdg-xingkai-font';
      link.rel = 'stylesheet';
      try { link.href = new URL('css/font-xingkai.css', document.baseURI).href; } catch (_) { /* ignore */ }
      head.append(link);
    }
    let body = doc.body;
    if (!body) {
      body = doc.createElement('body');
      doc.documentElement.append(body);
    }
    body.className = 'note-desktop-body';
  }

  function mountDesktop(app, win, opts) {
    opts = opts || {};
    installDesktopShell(win);
    const doc = win.document;
    const parts = buildContent(doc, app.db.note, function (html) {
      RS.model.setNote(app.db, html);
      app.save();
      syncMain(html);
    }, {
      hint: opts.hint || '桌面小窗 · 拖动窗口边缘调整大小',
      alpha: state ? state.alpha : 86,
      onAlpha: function (pct) { applyAlpha(pct); },
      onBack: opts.onBack === undefined ? function () { backToInline(); } : opts.onBack,
      onClose: function () { close(); }
    });

    doc.body.textContent = '';
    doc.body.append(parts.wrap);

    if (!state) {
      state = { app: app, fixed: false, alpha: 86, left: 0, top: 0, width: 0, height: 0 };
    }
    state.mode = 'desktop';
    state.pipWin = win;
    state.ui = parts;
    state.root = parts.root;
    applyAlpha(state.alpha, true);

    try {
      win.addEventListener('pagehide', function () { onDesktopClosed(win); });
    } catch (_) { /* ignore */ }
    try { win.focus(); } catch (_) { /* ignore */ }
    return parts.wrap;
  }

  function onDesktopClosed(win) {
    if (!state || state.mode !== 'desktop' || state.pipWin !== win) return;
    try {
      if (win.innerWidth > 0) state.width = win.innerWidth;
      if (win.innerHeight > 0) state.height = win.innerHeight;
    } catch (_) { /* ignore */ }
    close();
  }

  function detachInline() {
    if (!state || !state.panel) return;
    state.left = parseFloat(state.panel.style.left) || state.left || 0;
    state.top = parseFloat(state.panel.style.top) || state.top || 0;
    state.width = state.panel.offsetWidth || state.width;
    state.height = state.panel.offsetHeight || state.height;
    saveState();
    state.panel.remove();
    state.panel = null;
  }

  function switchToDesktop() {
    if (!state || state.mode !== 'inline') return Promise.resolve(false);
    const app = state.app;
    const w = clamp(Math.round(state.panel.offsetWidth || 330), MIN_W, 860);
    const h = clamp(Math.round(state.panel.offsetHeight || 320), MIN_H, 860);
    state.width = w;
    state.height = h;

    if (window.documentPictureInPicture && typeof window.documentPictureInPicture.requestWindow === 'function') {
      return window.documentPictureInPicture.requestWindow({ width: w, height: h }).then(function (win) {
        if (!state) { try { win.close(); } catch (_) { /* ignore */ } return false; }
        detachInline();
        mountDesktop(app, win);
        return true;
      }).catch(function () {
        return openDesktopPopup(app, w, h);
      });
    }
    return Promise.resolve(openDesktopPopup(app, w, h));
  }

  function openDesktopPopup(app, w, h) {
    let win = null;
    try {
      win = window.open('', 'rsdg-note-window', 'popup=yes,width=' + Math.round(w) + ',height=' + Math.round(h));
    } catch (_) { win = null; }
    if (!win) return false;
    try {
      win.document.open();
      win.document.write('<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><title>便签 · 我要记点事</title></head><body></body></html>');
      win.document.close();
    } catch (_) {
      try { win.close(); } catch (_) { /* ignore */ }
      return false;
    }
    detachInline();
    mountDesktop(app, win);
    return true;
  }

  function openDesktopIn(app, win) {
    if (!win || !win.document) return null;
    if (state && state.mode === 'inline') detachInline();
    return mountDesktop(app, win);
  }

  function backToInline() {
    if (!state || state.mode !== 'desktop') return null;
    const app = state.app;
    const wasFixed = !!state.fixed;
    close();
    const panel = open(app);
    if (wasFixed) setFixed(true);
    return panel;
  }

  function open(app) {
    if (state) {
      if (state.mode === 'inline' && state.panel && state.panel.isConnected) {
        state.panel.classList.remove('flash');
        void state.panel.offsetWidth;
        state.panel.classList.add('flash');
        return state.panel;
      }
      if (state.mode === 'desktop' && state.pipWin) {
        try { state.pipWin.focus(); } catch (_) { /* ignore */ }
        return state.ui ? state.ui.wrap : null;
      }
      close();
    }

    const parts = buildContent(document, app.db.note, function (html) {
      RS.model.setNote(app.db, html);
      app.save();
      syncMain(html);
    }, {
      onClose: close,
      onToggleFix: function () { setFixed(!(state && state.fixed)); },
      onDesktop: function () { switchToDesktop(); },
      onAlpha: function (pct) { applyAlpha(pct); }
    });

    document.body.append(parts.wrap);
    enableDrag(parts.wrap, parts.head, function () { return !!(state && state.fixed); });
    enableResize(parts.wrap);

    state = {
      app: app, mode: 'inline', panel: parts.wrap, pipWin: null,
      ui: parts, root: parts.root,
      fixed: false, alpha: 86, left: 0, top: 0, width: 0, height: 0
    };

    const saved = readSaved();
    if (saved.fixed) state.fixed = true;
    if (isFinite(saved.width) && saved.width >= MIN_W) parts.wrap.style.width = clamp(saved.width, MIN_W, MAX_SIZE) + 'px';
    if (isFinite(saved.height) && saved.height >= MIN_H) parts.wrap.style.height = clamp(saved.height, MIN_H, MAX_SIZE) + 'px';
    placeInitial(parts.wrap);
    applyFixedUI();
    if (isFinite(saved.alpha)) applyAlpha(saved.alpha, true);
    else applyAlpha(86, true);
    if (isFinite(saved.left) && isFinite(saved.top) && (saved.left || saved.top)) {
      state.panel.style.left = saved.left + 'px';
      state.panel.style.top = saved.top + 'px';
      keepInView(state.panel);
    }
    return parts.wrap;
  }

  function close() {
    if (!state) return;
    const cur = {
      alpha: state.alpha,
      left: state.left || 0,
      top: state.top || 0,
      width: state.width || 0,
      height: state.height || 0
    };
    if (state.panel) {
      cur.left = parseFloat(state.panel.style.left) || cur.left;
      cur.top = parseFloat(state.panel.style.top) || cur.top;
      cur.width = state.panel.offsetWidth || cur.width;
      cur.height = state.panel.offsetHeight || cur.height;
    } else if (state.pipWin) {
      try {
        if (state.pipWin.innerWidth > 0) cur.width = state.pipWin.innerWidth;
        if (state.pipWin.innerHeight > 0) cur.height = state.pipWin.innerHeight;
      } catch (_) { /* ignore */ }
    }
    const saved = Object.assign(readSaved(), cur);
    saved.fixed = false;
    writeRaw(saved);

    const panel = state.panel;
    const win = state.pipWin;
    state = null;
    if (panel) panel.remove();
    if (win) { try { win.close(); } catch (_) { /* ignore */ } }
  }

  function isOpen() {
    return !!(state && ((state.panel && state.panel.isConnected) || (state.pipWin && !state.pipWin.closed)));
  }

  function isFixed() {
    return isOpen() && !!state.fixed;
  }

  function restore(app) {
    const saved = readSaved();
    if (!saved.fixed) return false;
    if (state) {
      if (state.panel) state.panel.remove();
      if (state.pipWin) { try { state.pipWin.close(); } catch (_) { /* ignore */ } }
      state = null;
    }
    open(app);
    return isFixed();
  }

  function push(html) {
    if (!isOpen() || !state.root) return;
    const doc = state.root.ownerDocument;
    if (!doc) return;
    const active = doc.activeElement;
    if (active === state.root || state.root.contains(active)) return;
    if (doc !== document && doc.hasFocus && doc.hasFocus()) return;
    const next = RS.richtext.render(html);
    if (state.root.innerHTML !== next) state.root.innerHTML = next;
  }

  window.addEventListener('resize', function () {
    if (state && state.panel) keepInView(state.panel);
  });
  window.addEventListener('pagehide', function () {
    if (state) saveState();
  });

  RS.notePip = {
    isSupported: isSupported,
    desktopSupported: desktopSupported,
    buildContent: buildContent,
    open: open,
    openDesktopIn: openDesktopIn,
    close: close,
    isOpen: isOpen,
    isFixed: isFixed,
    setFixed: setFixed,
    restore: restore,
    push: push,
    STORE_KEY: STORE_KEY
  };
})();
