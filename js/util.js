(function () {
  const RS = (window.RS = window.RS || {});

  function el(tag, props, ...children) {
    const node = document.createElement(tag);
    if (props) {
      for (const key of Object.keys(props)) {
        const v = props[key];
        if (v == null || v === false) continue;
        if (key === 'class') node.className = v;
        else if (key === 'text') node.textContent = v;
        else if (key === 'html') node.innerHTML = v;
        else if (key === 'style' && typeof v === 'object') Object.assign(node.style, v);
        else if (key === 'dataset' && typeof v === 'object') Object.assign(node.dataset, v);
        else if (key.startsWith('on') && typeof v === 'function') node.addEventListener(key.slice(2).toLowerCase(), v);
        else if (key in node) { try { node[key] = v; } catch (_) { node.setAttribute(key, v); } }
        else node.setAttribute(key, v);
      }
    }
    for (const c of children.flat(Infinity)) {
      if (c == null || c === false) continue;
      node.append(c.nodeType ? c : document.createTextNode(String(c)));
    }
    return node;
  }

  let uidSeq = 0;
  function uid() {
    uidSeq = (uidSeq + 1) % 100000;
    return Date.now().toString(36) + uidSeq.toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function pad2(n) { return String(n).padStart(2, '0'); }

  function fmtTime(ts) {
    if (!ts) return '';
    const d = new Date(ts);
    return `${d.getFullYear()}/${pad2(d.getMonth() + 1)}/${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  }

  function downloadBlob(filename, blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 3000);
  }

  function downloadText(filename, text, mime) {
    downloadBlob(filename, new Blob([text], { type: mime || 'application/json' }));
  }

  function snippet(text, n) {
    const s = String(text || '').replace(/\s+/g, ' ').trim();
    return s.length > n ? s.slice(0, n) + '…' : s;
  }

  function colLabel(i) {
    let n = Math.max(0, Math.floor(i));
    let s = '';
    do {
      s = String.fromCharCode(65 + (n % 26)) + s;
      n = Math.floor(n / 26) - 1;
    } while (n >= 0);
    return s;
  }

  // iOS 键盘弹出时 Safari 会滚动根文档去露出光标，键盘收起后往往不回弹，
  // 导致整个界面永久上移（body 已 position:fixed 让根文档不可滚，这里兜底复位）。
  function resetRootScroll() {
    if (window.scrollY || window.scrollX) window.scrollTo(0, 0);
    const de = document.documentElement;
    if (de && de.scrollTop) de.scrollTop = 0;
    if (document.body && document.body.scrollTop) document.body.scrollTop = 0;
  }

  function lockTouchRootScroll() {
    if (!window.matchMedia || !window.matchMedia('(max-width: 519px) and (pointer: coarse)').matches) return;
    window.addEventListener('scroll', resetRootScroll, { passive: true });
    document.addEventListener('focusout', function () {
      setTimeout(resetRootScroll, 50);
      setTimeout(resetRootScroll, 350);
    });
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', function () {
        if (window.visualViewport.height >= window.innerHeight - 2) resetRootScroll();
      });
    }
  }

  RS.util = { el, uid, fmtTime, downloadBlob, downloadText, snippet, pad2, colLabel, resetRootScroll, lockTouchRootScroll };
})();
