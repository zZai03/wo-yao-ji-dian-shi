(function () {
  const RS = (window.RS = window.RS || {});

  function rowsOf(listEl) {
    return Array.prototype.filter.call(listEl.children, function (n) {
      return n.classList && n.classList.contains('doc-row');
    });
  }

  function attach(listEl, opts) {
    opts = opts || {};
    const hold = opts.hold || 350;
    let timer = null;
    let dragRow = null;
    let startX = 0;
    let startY = 0;
    let active = false;
    let justDragged = false;

    function cancelTimer() {
      if (timer) { clearTimeout(timer); timer = null; }
    }

    function sameGroup(a, b) {
      return a.classList.contains('pinned') === b.classList.contains('pinned');
    }

    listEl.addEventListener('pointerdown', function (e) {
      if (listEl.classList.contains('select-mode')) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const row = e.target.closest ? e.target.closest('.doc-row') : null;
      if (!row || row.parentElement !== listEl) return;
      if (e.target.closest('button, a, input, textarea, [contenteditable="true"]')) return;
      cancelTimer();
      dragRow = row;
      startX = e.clientX;
      startY = e.clientY;
      active = false;
      timer = setTimeout(function () {
        timer = null;
        if (!dragRow) return;
        active = true;
        dragRow.classList.add('drag-active');
        listEl.classList.add('sorting');
        try { dragRow.setPointerCapture(e.pointerId); } catch (_) { /* 合成事件可能无捕获 */ }
        if (opts.onStart) opts.onStart();
      }, hold);
    });

    listEl.addEventListener('pointermove', function (e) {
      if (timer) {
        if (Math.abs(e.clientX - startX) + Math.abs(e.clientY - startY) > 8) cancelTimer();
        return;
      }
      if (!active || !dragRow) return;
      e.preventDefault();
      const y = e.clientY;
      const rows = rowsOf(listEl);
      let ref = null;
      for (const r of rows) {
        if (r === dragRow || !sameGroup(r, dragRow)) continue;
        const box = r.getBoundingClientRect();
        if (y < box.top + box.height / 2) { ref = r; break; }
      }
      if (ref) {
        if (dragRow.nextElementSibling !== ref) listEl.insertBefore(dragRow, ref);
      } else {
        let lastSame = null;
        for (const r of rows) {
          if (r !== dragRow && sameGroup(r, dragRow)) lastSame = r;
        }
        if (lastSame && lastSame.nextElementSibling !== dragRow) {
          listEl.insertBefore(dragRow, lastSame.nextElementSibling);
        }
      }
      const lb = listEl.getBoundingClientRect();
      if (y < lb.top + 28) listEl.scrollTop -= 12;
      else if (y > lb.bottom - 28) listEl.scrollTop += 12;
    });

    function finish(e) {
      cancelTimer();
      if (!active || !dragRow) { dragRow = null; return; }
      const row = dragRow;
      dragRow = null;
      active = false;
      row.classList.remove('drag-active');
      listEl.classList.remove('sorting');
      try { row.releasePointerCapture(e.pointerId); } catch (_) { /* ignore */ }
      justDragged = true;
      setTimeout(function () { justDragged = false; }, 300);
      if (opts.onDrop) opts.onDrop(rowsOf(listEl));
    }
    listEl.addEventListener('pointerup', finish);
    listEl.addEventListener('pointercancel', function () {
      cancelTimer();
      if (dragRow) dragRow.classList.remove('drag-active');
      dragRow = null;
      active = false;
      listEl.classList.remove('sorting');
    });

    // 拖拽结束后拦截紧随其后的 click，避免误触打开文档
    listEl.addEventListener('click', function (e) {
      if (justDragged) {
        e.stopPropagation();
        e.preventDefault();
      }
    }, true);
  }

  RS.sortable = { attach: attach };
})();
