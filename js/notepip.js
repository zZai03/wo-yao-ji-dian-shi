// 便签悬浮窗：应用内可拖动小窗，无浏览器边框，与主页便签实时同步
(function () {
  const RS = (window.RS = window.RS || {});

  let state = null;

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
    wrap.append(head, root);
    return { wrap: wrap, head: head, root: root };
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

  function enableDrag(panel, head) {
    let drag = null;

    head.addEventListener('pointerdown', function (e) {
      if (e.target.closest('button')) return;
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
    }, { onClose: close });

    document.body.append(parts.wrap);
    placeInitial(parts.wrap);
    enableDrag(parts.wrap, parts.head);
    state = { app: app, panel: parts.wrap, root: parts.root };
    return parts.wrap;
  }

  function close() {
    if (!state) return;
    if (state.panel) state.panel.remove();
    state = null;
  }

  function isOpen() {
    return !!(state && state.panel && state.panel.isConnected);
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

  RS.notePip = {
    isSupported: isSupported,
    buildContent: buildContent,
    open: open,
    close: close,
    isOpen: isOpen,
    push: push
  };
})();
