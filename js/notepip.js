// 便签悬浮窗：手动开启的置顶小窗（Document PiP，回退普通弹窗），与主页便签实时同步
(function () {
  const RS = (window.RS = window.RS || {});

  const PIP_CSS = [
    'html,body{height:100%;}',
    'body.pip-body{margin:0;background:#f6f9f8;color:#26332f;font-family:"Microsoft YaHei","PingFang SC","Segoe UI",system-ui,sans-serif;display:flex;overflow:hidden;}',
    '.pip-wrap{flex:1;min-height:0;display:flex;flex-direction:column;padding:10px 12px 12px;}',
    '.pip-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:8px;flex-shrink:0;}',
    '.pip-label{font-size:11.5px;letter-spacing:2.5px;color:#94a5a0;font-weight:600;}',
    '.pip-hint{font-size:10.5px;color:#94a5a0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
    '.pip-content{flex:1;min-height:0;overflow-y:auto;outline:none;background:#fff;border:1px solid #e3ebe8;border-radius:12px;padding:10px 12px;font-size:14.5px;line-height:1.75;white-space:pre-wrap;overflow-wrap:anywhere;}',
    '.pip-content:empty::before{content:attr(data-placeholder);color:#b9c7c3;pointer-events:none;}'
  ].join('');

  let state = null;

  function isSupported() {
    return !!(window.documentPictureInPicture && typeof window.documentPictureInPicture.requestWindow === 'function');
  }

  function buildContent(doc, value, onInput) {
    const head = doc.createElement('div');
    head.className = 'pip-head';
    head.innerHTML = '<span class="pip-label">便签</span><span class="pip-hint">改动实时同步主页</span>';

    const root = doc.createElement('div');
    root.className = 'pip-content';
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
    wrap.className = 'pip-wrap';
    wrap.append(head, root);
    return { wrap: wrap, root: root };
  }

  function installShell(win) {
    const doc = win.document;
    try {
      doc.title = '便签 · 人生底稿';
      doc.documentElement.lang = 'zh-CN';
    } catch (_) { /* ignore */ }
    let head = doc.head;
    if (!head) {
      head = doc.createElement('head');
      doc.documentElement.insertBefore(head, doc.documentElement.firstChild);
    }
    if (!doc.getElementById('rsdg-pip-style')) {
      const style = doc.createElement('style');
      style.id = 'rsdg-pip-style';
      style.textContent = PIP_CSS;
      head.append(style);
    }
    if (!doc.body) doc.documentElement.append(doc.createElement('body'));
    doc.body.className = 'pip-body';
  }

  function syncMain(html) {
    const root = document.querySelector('.note-editor .rt-content');
    if (!root || root === document.activeElement) return;
    const next = RS.richtext.render(html);
    if (root.innerHTML !== next) root.innerHTML = next;
  }

  function mount(app, win) {
    installShell(win);
    const doc = win.document;
    const parts = buildContent(doc, app.db.note, function (html) {
      RS.model.setNote(app.db, html);
      app.save();
      syncMain(html);
    });
    doc.body.innerHTML = '';
    doc.body.append(parts.wrap);
    state = { app: app, win: win, root: parts.root };

    const cleanup = function () {
      if (state && state.win === win) state = null;
    };
    try { win.addEventListener('pagehide', cleanup); } catch (_) { /* ignore */ }
    const timer = setInterval(function () {
      if (!state || state.win !== win || win.closed) {
        clearInterval(timer);
        cleanup();
      }
    }, 800);
    try { win.focus(); } catch (_) { /* ignore */ }
  }

  function openPopup(app) {
    const win = window.open('', 'rsdg-note-pip', 'popup=yes,width=340,height=320');
    if (!win) {
      RS.ui.toast('当前环境不支持便签悬浮窗');
      return;
    }
    try {
      win.document.open();
      win.document.write('<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><title>便签 · 人生底稿</title></head><body></body></html>');
      win.document.close();
    } catch (_) { /* ignore */ }
    mount(app, win);
  }

  function open(app) {
    if (state && state.win && !state.win.closed) {
      try { state.win.focus(); } catch (_) { /* ignore */ }
      return;
    }
    state = null;
    if (isSupported()) {
      window.documentPictureInPicture.requestWindow({ width: 320, height: 300 })
        .then(function (win) { mount(app, win); })
        .catch(function () { openPopup(app); });
    } else {
      openPopup(app);
    }
  }

  function push(html) {
    if (!state || !state.win || state.win.closed || !state.root) return;
    const doc = state.root.ownerDocument;
    if (doc.hasFocus && doc.hasFocus()) return;
    const next = RS.richtext.render(html);
    if (state.root.innerHTML !== next) state.root.innerHTML = next;
  }

  RS.notePip = {
    isSupported: isSupported,
    buildContent: buildContent,
    open: open,
    push: push
  };
})();
