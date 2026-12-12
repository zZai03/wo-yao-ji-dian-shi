(function () {
  const RS = (window.RS = window.RS || {});

  function rowsOf(listEl, rowClass) {
    return Array.prototype.filter.call(listEl.children, function (n) {
      return n.classList && n.classList.contains(rowClass);
    });
  }

  function captureRects(listEl, skip, rowClass) {
    const map = new Map();
    for (const r of rowsOf(listEl, rowClass)) {
      if (r !== skip) map.set(r, r.getBoundingClientRect());
    }
    return map;
  }

  // FLIP：换位前记录位置，换位后用弹性缓动把被挤开的行滑回新位置
  function playMoveAnimation(listEl, before, skip, rowClass) {
    for (const r of rowsOf(listEl, rowClass)) {
      if (r === skip) continue;
      const b = before.get(r);
      if (!b) continue;
      const dy = b.top - r.getBoundingClientRect().top;
      if (Math.abs(dy) < 1 || typeof r.animate !== 'function') continue;
      r.animate(
        [{ transform: 'translateY(' + dy + 'px)' }, { transform: 'translateY(0)' }],
        { duration: 300, easing: 'cubic-bezier(.34, 1.56, .64, 1)' }
      );
    }
  }

  function attach(listEl, opts) {
    opts = opts || {};
    const touchHold = opts.hold || 350;
    const rowClass = opts.rowClass || 'doc-row';
    const groupClass = opts.groupClass || 'pinned';
    let timer = null;
    let dragRow = null;
    let startX = 0;
    let startY = 0;
    let active = false;
    let isMouse = false;
    let pointerId = null;
    let justDragged = false;

    function cancelTimer() {
      if (timer) { clearTimeout(timer); timer = null; }
    }

    function sameGroup(a, b) {
      return a.classList.contains(groupClass) === b.classList.contains(groupClass);
    }

    function unbindDocument() {
      document.removeEventListener('pointermove', onDocMove, true);
      document.removeEventListener('pointerup', onDocUp, true);
      document.removeEventListener('pointercancel', onDocCancel, true);
    }

    function reset() {
      cancelTimer();
      unbindDocument();
      if (dragRow) dragRow.classList.remove('drag-active');
      listEl.classList.remove('sorting');
      dragRow = null;
      active = false;
      pointerId = null;
    }

    function activate() {
      if (active || !dragRow) return;
      cancelTimer();
      active = true;
      dragRow.classList.add('drag-active');
      listEl.classList.add('sorting');
      try { dragRow.setPointerCapture(pointerId); } catch (_) { /* 合成事件可能无捕获 */ }
      if (opts.onStart) opts.onStart();
    }

    function onDocMove(e) {
      if (pointerId == null || e.pointerId !== pointerId) return;
      if (!active) {
        if (!dragRow) return;
        const dist = Math.abs(e.clientX - startX) + Math.abs(e.clientY - startY);
        if (isMouse && dist > 8) activate();
        else if (!isMouse) {
          if (dist > 10) reset();
          return;
        }
        if (!active) return;
      }
      e.preventDefault();
      const y = e.clientY;
      const rows = rowsOf(listEl, rowClass);
      let ref = null;
      for (const r of rows) {
        if (r === dragRow || !sameGroup(r, dragRow)) continue;
        const box = r.getBoundingClientRect();
        if (y < box.top + box.height / 2) { ref = r; break; }
      }
      let before = null;
      if (ref) {
        if (dragRow.nextElementSibling !== ref) {
          before = captureRects(listEl, dragRow, rowClass);
          listEl.insertBefore(dragRow, ref);
        }
      } else {
        let lastSame = null;
        for (const r of rows) {
          if (r !== dragRow && sameGroup(r, dragRow)) lastSame = r;
        }
        if (lastSame && lastSame.nextElementSibling !== dragRow) {
          before = captureRects(listEl, dragRow, rowClass);
          listEl.insertBefore(dragRow, lastSame.nextElementSibling);
        }
      }
      if (before) playMoveAnimation(listEl, before, dragRow, rowClass);
      const lb = listEl.getBoundingClientRect();
      if (y < lb.top + 28) listEl.scrollTop -= 12;
      else if (y > lb.bottom - 28) listEl.scrollTop += 12;
    }

    function onDocUp(e) {
      if (pointerId == null || e.pointerId !== pointerId) return;
      if (!active || !dragRow) { reset(); return; }
      const row = dragRow;
      dragRow = null;
      active = false;
      cancelTimer();
      unbindDocument();
      row.classList.remove('drag-active');
      listEl.classList.remove('sorting');
      if (typeof row.animate === 'function') {
        row.animate([{ transform: 'scale(1.012)' }, { transform: 'scale(1)' }], { duration: 180, easing: 'ease-out' });
      }
      try { row.releasePointerCapture(e.pointerId); } catch (_) { /* ignore */ }
      pointerId = null;
      justDragged = true;
      setTimeout(function () { justDragged = false; }, 300);
      if (opts.onDrop) opts.onDrop(rowsOf(listEl, rowClass));
    }

    function onDocCancel(e) {
      if (pointerId == null || e.pointerId !== pointerId) return;
      reset();
    }

    listEl.addEventListener('pointerdown', function (e) {
      if (listEl.classList.contains('select-mode')) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const row = e.target.closest ? e.target.closest('.' + rowClass) : null;
      if (!row || row.parentElement !== listEl) return;
      if (e.target.closest('button, a, input, textarea, [contenteditable="true"], .select-check')) return;
      reset();
      dragRow = row;
      startX = e.clientX;
      startY = e.clientY;
      pointerId = e.pointerId;
      isMouse = e.pointerType === 'mouse';
      if (!isMouse) timer = setTimeout(activate, touchHold);
      document.addEventListener('pointermove', onDocMove, true);
      document.addEventListener('pointerup', onDocUp, true);
      document.addEventListener('pointercancel', onDocCancel, true);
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
