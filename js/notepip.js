// 便签悬浮窗：应用内可拖动小窗，无浏览器边框，与主页便签实时同步
(function () {
  const RS = (window.RS = window.RS || {});

  let state = null;

  const STORE_KEY = 'rsdg_note_float';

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

  function saveState() {
    if (!state || !state.panel) return;
    writeRaw({
      fixed: !!state.fixed,
      left: parseFloat(state.panel.style.left) || 0,
      top: parseFloat(state.panel.style.top) || 0,
      alpha: state.alpha
    });
  }

  function isSupported() {
    return typeof document !== 'undefined';
  }

  function clamp(v, min, max) {
    return Math.min(Math.max(v, min), Math.max(min, max));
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
    root.setAttribute('data-placeholder', '记录当前的任务、注意事项……');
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

    wrap.append(head, root, foot);
    return {
      wrap: wrap, head: head, root: root, hint: hint, fixBtn: fixBtn,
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

  function syncMain(html) {
    const root = document.querySelector('.note-editor .rt-content');
    if (!root || root === document.activeElement || root.contains(document.activeElement)) return;
    const next = RS.richtext.render(html);
    if (root.innerHTML !== next) root.innerHTML = next;
  }

  function applyFixedUI() {
    if (!state) return;
    const panel = state.panel;
    panel.classList.toggle('fixed', !!state.fixed);
    state.hint.textContent = state.fixed ? '已固定 · 位置锁定' : '拖动移动 · 实时同步';
    if (state.fixBtn) {
      state.fixBtn.textContent = state.fixed ? '已固定' : '固定';
      state.fixBtn.classList.toggle('active', !!state.fixed);
      state.fixBtn.setAttribute('aria-pressed', state.fixed ? 'true' : 'false');
      state.fixBtn.title = state.fixed ? '取消固定，恢复拖动' : '固定小窗位置';
    }
  }

  function setFixed(flag) {
    if (!state || !state.panel) return false;
    state.fixed = !!flag;
    applyFixedUI();
    saveState();
    return state.fixed;
  }

  function applyAlpha(pct, silent) {
    if (!state || !state.panel) return;
    pct = clamp(Math.round(pct), 35, 100);
    state.alpha = pct;
    state.panel.style.setProperty('--note-alpha', (pct / 100).toFixed(2));
    if (state.alphaInput) state.alphaInput.value = String(pct);
    if (state.alphaVal) state.alphaVal.textContent = pct + '%';
    if (!silent) saveState();
  }

  function open(app) {
    if (state && state.panel && state.panel.isConnected) {
      state.panel.classList.remove('flash');
      void state.panel.offsetWidth;
      state.panel.classList.add('flash');
      return state.panel;
    }
    close();

    const parts = buildContent(document, app.db.note, function (html) {
      RS.model.setNote(app.db, html);
      app.save();
      syncMain(html);
    }, {
      onClose: close,
      onToggleFix: function () { setFixed(!(state && state.fixed)); },
      onAlpha: function (pct) { applyAlpha(pct); }
    });

    document.body.append(parts.wrap);
    placeInitial(parts.wrap);
    enableDrag(parts.wrap, parts.head, function () { return !!(state && state.fixed); });
    state = {
      app: app, panel: parts.wrap, root: parts.root,
      hint: parts.hint, fixBtn: parts.fixBtn,
      alphaInput: parts.alphaInput, alphaVal: parts.alphaVal,
      fixed: false, alpha: 86
    };

    const saved = readSaved();
    if (saved.fixed) state.fixed = true;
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
    const cur = state.panel ? {
      left: parseFloat(state.panel.style.left) || 0,
      top: parseFloat(state.panel.style.top) || 0,
      alpha: state.alpha
    } : {};
    const saved = Object.assign(readSaved(), cur);
    saved.fixed = false;
    writeRaw(saved);
    if (state.panel) state.panel.remove();
    state = null;
  }

  function isOpen() {
    return !!(state && state.panel && state.panel.isConnected);
  }

  function isFixed() {
    return isOpen() && !!state.fixed;
  }

  function restore(app) {
    const saved = readSaved();
    if (!saved.fixed) return false;
    if (state) {
      if (state.panel) state.panel.remove();
      state = null;
    }
    open(app);
    return isFixed();
  }

  function push(html) {
    if (!isOpen() || !state.root) return;
    if (state.root === document.activeElement || state.root.contains(document.activeElement)) return;
    const next = RS.richtext.render(html);
    if (state.root.innerHTML !== next) state.root.innerHTML = next;
  }

  window.addEventListener('resize', function () {
    if (isOpen()) keepInView(state.panel);
  });
  window.addEventListener('pagehide', function () {
    if (isOpen()) saveState();
  });

  RS.notePip = {
    isSupported: isSupported,
    buildContent: buildContent,
    open: open,
    close: close,
    isOpen: isOpen,
    isFixed: isFixed,
    setFixed: setFixed,
    restore: restore,
    push: push,
    STORE_KEY: STORE_KEY
  };
})();
