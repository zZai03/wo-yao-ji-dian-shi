(function () {
  const RS = (window.RS = window.RS || {});
  const el = RS.util.el;

  const ICONS = {
    back: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
    star: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 3.5l2.6 5.3 5.9.9-4.2 4.1 1 5.8-5.3-2.8-5.3 2.8 1-5.8L3.5 9.7l5.9-.9z"/></svg>',
    starFill: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"><path d="M12 3.5l2.6 5.3 5.9.9-4.2 4.1 1 5.8-5.3-2.8-5.3 2.8 1-5.8L3.5 9.7l5.9-.9z"/></svg>',
    more: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><circle cx="5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="19" cy="12" r="1.7"/></svg>',
    close: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    edit: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3z"/><path d="M13.5 6.5l3 3"/></svg>',
    pin: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4h6l-.8 6 3 3H6.8l3-3L9 4z"/><path d="M12 13v7"/></svg>',
    pinFill: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4h6l-.8 6 3 3H6.8l3-3L9 4z"/><path d="M12 13v7" fill="none" stroke-width="1.8"/></svg>'
  };

  const modalStack = [];

  function openModal(opts) {
    opts = opts || {};
    const layer = document.getElementById('modal-layer');
    const sheet = el('div', { class: 'modal-sheet' + (opts.sheetClass ? ' ' + opts.sheetClass : '') });
    if (opts.title) sheet.append(el('div', { class: 'modal-title', text: opts.title }));
    if (opts.body) sheet.append(opts.body);
    let closed = false;
    function close() {
      if (closed) return;
      closed = true;
      const idx = modalStack.indexOf(handle);
      if (idx >= 0) modalStack.splice(idx, 1);
      sheet.remove();
      if (!layer.children.length) layer.style.display = 'none';
      if (opts.onClose) opts.onClose();
    }
    const actions = opts.actions || [];
    if (actions.length) {
      const actBox = el('div', { class: 'modal-actions' });
      for (const a of actions) {
        actBox.append(el('button', {
          class: 'modal-btn ' + (a.kind || 'ghost'),
          text: a.label,
          onclick: function () { if (a.onClick) a.onClick(close); else close(); }
        }));
      }
      sheet.append(actBox);
    }
    layer.style.display = 'flex';
    layer.append(sheet);
    layer.onclick = function (e) { if (e.target === layer) close(); };
    const handle = { close: close };
    modalStack.push(handle);
    return handle;
  }

  function closeTopModal() {
    const top = modalStack[modalStack.length - 1];
    if (top) top.close();
  }

  function confirmDialog(message, opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      let settled = false;
      function done(v) { if (!settled) { settled = true; resolve(v); } }
      const m = openModal({
        title: opts.title || '请确认',
        body: el('p', { class: 'modal-msg', text: message }),
        actions: [
          { label: opts.cancelText || '取消', onClick: function (c) { done(false); c(); } },
          {
            label: opts.okText || '确定',
            kind: opts.danger ? 'danger' : 'primary',
            onClick: function (c) { done(true); c(); }
          }
        ],
        onClose: function () { done(false); }
      });
      void m;
    });
  }

  function promptDialog(title, opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      let settled = false;
      function done(v) { if (!settled) { settled = true; resolve(v); } }
      const input = el('input', {
        class: 'text-input', type: 'text',
        value: opts.value || '',
        placeholder: opts.placeholder || ''
      });
      const body = el('div', null,
        opts.label ? el('div', { class: 'field-label', text: opts.label }) : null,
        input
      );
      openModal({
        title: title,
        body: body,
        actions: [
          { label: opts.cancelText || '取消', onClick: function (c) { done(null); c(); } },
          {
            label: opts.okText || '确定', kind: 'primary',
            onClick: function (c) { done(input.value); c(); }
          }
        ],
        onClose: function () { done(null); }
      });
      setTimeout(function () { input.focus(); input.select(); }, 60);
      input.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          const v = input.value;
          done(v);
          closeTopModal();
        }
      });
    });
  }

  function textareaDialog(title, opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      let settled = false;
      function done(v) { if (!settled) { settled = true; resolve(v); } }
      const ta = el('textarea', {
        class: 'text-area', placeholder: opts.placeholder || ''
      });
      ta.value = opts.value || '';
      openModal({
        title: title,
        body: ta,
        actions: [
          { label: '取消', onClick: function (c) { done(null); c(); } },
          { label: '确定', kind: 'primary', onClick: function (c) { done(ta.value); c(); } }
        ],
        onClose: function () { done(null); }
      });
      setTimeout(function () { ta.focus(); }, 60);
    });
  }

  function toast(msg) {
    const layer = document.getElementById('toast-layer');
    const t = el('div', { class: 'toast', text: msg });
    layer.append(t);
    setTimeout(function () { t.classList.add('leaving'); }, 2100);
    setTimeout(function () { t.remove(); }, 2500);
  }

  function viewHeader(title, opts) {
    opts = opts || {};
    const head = el('header', { class: 'view-header' });
    if (opts.onBack) {
      head.append(el('button', { class: 'icon-btn back-btn', html: ICONS.back, onclick: opts.onBack, title: '返回' }));
    }
    head.append(el('div', { class: 'view-title', text: title }));
    const actionsBox = el('div', { class: 'header-actions' });
    for (const a of (opts.actions || [])) actionsBox.append(a);
    head.append(actionsBox);
    return head;
  }

  function moreMenu(items) {
    const body = el('div');
    let m = null;
    for (const it of items) {
      body.append(el('button', {
        class: 'menu-item' + (it.danger ? ' danger-text' : ''),
        text: it.label,
        onclick: function () { if (m) m.close(); it.onClick(); }
      }));
    }
    m = openModal({ title: '操作', body: body, actions: [{ label: '取消' }] });
    return m;
  }

  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && modalStack.length) closeTopModal();
  });

  RS.ui = {
    ICONS: ICONS,
    openModal: openModal,
    closeTopModal: closeTopModal,
    confirmDialog: confirmDialog,
    promptDialog: promptDialog,
    textareaDialog: textareaDialog,
    toast: toast,
    viewHeader: viewHeader,
    moreMenu: moreMenu
  };
})();
