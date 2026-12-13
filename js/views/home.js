(function () {
  const RS = (window.RS = window.RS || {});
  RS.views = RS.views || {};
  const el = RS.util.el;
  const ui = RS.ui;
  const model = RS.model;

  const AREA_BUTTONS = [
    { view: 'plans', name: '计划表', ico: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M3 14.5h18M9 4v16M15 4v16"/></svg>' },
    { view: 'favorites', name: '收藏夹', ico: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1z"/><path d="M9.5 8.5h5"/></svg>' },
    { view: 'study', name: '省记本', ico: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 6c-1.8-1.6-4.2-2-7-2v14c2.8 0 5.2.4 7 2 1.8-1.6 4.2-2 7-2V4c-2.8 0-5.2.4-7 2z"/><path d="M12 6v14"/></svg>' },
    { view: 'feelings', name: '感悟集', ico: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21c0-6 0-9 0-11"/><path d="M12 10C12 6 9 3 4 3c0 5 3 8 8 8z"/><path d="M12 13c0-3.5 2.6-6 7-6 0 4.4-2.6 7-7 7z"/></svg>' }
  ];

  function openPin(app, pin) {
    if (pin.area === 'plans') app.go(pin.kind === 'table' ? 'plans-table' : 'plans-flow', { id: pin.docId });
    else if (pin.area === 'favorites') app.go('favorites-node', { id: pin.docId });
    else if (pin.area === 'study') app.go(pin.kind === 'lesson' ? 'study-lesson' : 'study-qa', { id: pin.docId });
    else if (pin.area === 'feelings') app.go('feelings-doc', { id: pin.docId });
  }

  function pinMenu(app, r) {
    ui.moreMenu([
      { label: '打开', onClick: function () { openPin(app, r.pin); } },
      {
        label: '取消置顶', danger: true,
        onClick: function () {
          model.unpinDoc(app.db, r.pin.area, r.pin.kind, r.pin.docId);
          app.save();
          app.rerender();
        }
      }
    ]);
  }

  function pinRow(app, r) {
    let suppressClick = false;
    let timer = null;
    let sx = 0, sy = 0;

    const row = el('div', {
      class: 'pin-item',
      onclick: function () {
        if (suppressClick) { suppressClick = false; return; }
        openPin(app, r.pin);
      }
    },
      el('span', {
        class: 'pin-item-area type-' + r.typeKey,
        text: r.typeLabel,
        title: r.areaLabel + ' · ' + r.typeLabel
      }),
      el('span', { class: 'pin-item-title', text: r.title })
    );
    row.dataset.pinKey = model.pinKey(r.pin);

    function cancel() {
      if (timer) { clearTimeout(timer); timer = null; }
    }

    row.addEventListener('contextmenu', function (e) {
      e.preventDefault();
      cancel();
      pinMenu(app, r);
    });
    row.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      sx = e.clientX; sy = e.clientY;
      cancel();
      timer = setTimeout(function () {
        suppressClick = true;
        pinMenu(app, r);
      }, 550);
    });
    row.addEventListener('pointermove', function (e) {
      if (timer && Math.abs(e.clientX - sx) + Math.abs(e.clientY - sy) > 8) cancel();
    });
    row.addEventListener('pointerup', cancel);
    row.addEventListener('pointercancel', cancel);
    row.addEventListener('pointerleave', cancel);

    return row;
  }

  function exportBackup(app) {
    app.saveNow().then(function () {
      RS.util.downloadText(RS.backup.backupFilename(), RS.backup.makeBackupJson(app.db));
      ui.toast('备份文件已导出');
    });
  }

  function importBackupPick(app) {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = '.json,application/json';
    inp.addEventListener('change', function () {
      const f = inp.files && inp.files[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = async function () {
        const r = RS.backup.parseBackup(String(reader.result));
        if (!r.ok) { ui.toast(r.error); return; }
        const yes = await ui.confirmDialog('导入将覆盖当前全部数据，且无法撤销。是否继续？', { danger: true, okText: '覆盖导入' });
        if (!yes) return;
        for (const k of Object.keys(app.db)) delete app.db[k];
        Object.assign(app.db, r.db);
        await app.saveNow();
        app.home();
        ui.toast('备份导入成功');
      };
      reader.readAsText(f);
    });
    inp.click();
  }

  function openBackup(app) {
    let m = null;
    const body = el('div');
    body.append(el('button', {
      class: 'menu-item', text: '导出备份文件',
      onclick: function () { m.close(); exportBackup(app); }
    }));
    body.append(el('button', {
      class: 'menu-item', text: '导入备份文件（会覆盖当前数据）',
      onclick: function () { m.close(); importBackupPick(app); }
    }));
    body.append(el('button', {
      class: 'menu-item', text: '云存档（网页版登录同步）',
      onclick: function () { m.close(); RS.sync.openPanel(app); }
    }));
    body.append(el('div', {
      class: 'hint',
      text: '数据保存在本机浏览器中。建议定期导出备份，防止清除浏览器数据或更换设备时丢失。'
    }));
    m = ui.openModal({ title: '数据备份', body: body, actions: [{ label: '关闭' }] });
  }

  RS.views.home = function (app) {
    const db = app.db;
    model.cleanupPins(db);

    const view = el('section', { class: 'view home-view' });

    async function editMotto() {
      const v = await ui.promptDialog('编辑座右铭', { label: '座右铭', value: db.motto, placeholder: '写一句给自己的话' });
      if (v == null) return;
      model.setMotto(db, v);
      app.save();
      app.rerender();
    }

    const motto = el('p', {
      class: 'sub motto' + (db.motto ? '' : ' motto-empty'),
      text: db.motto || '点击设置座右铭',
      title: '点击编辑座右铭',
      onclick: editMotto
    });

    view.append(el('header', { class: 'home-head' },
      el('div', { class: 'head-left' },
        el('h1', { text: '我要记点事' }),
        motto
      ),
      el('div', { class: 'head-actions' },
        el('button', { class: 'ghost-btn skin-btn', text: '皮肤', title: '更换皮肤与白天/夜间模式', onclick: function () { RS.skin.openPanel(app); } }),
        el('button', { class: 'ghost-btn', text: '备份', onclick: function () { openBackup(app); } })
      )
    ));

    const noteBox = RS.richtext.editor({
      value: db.note,
      placeholder: '记录当前需时刻提醒自己的事……',
      ariaLabel: '便签',
      onChange: function (html) {
        model.setNote(db, html);
        app.save();
        RS.notePip.push(html);
      }
    });
    noteBox.classList.add('note-editor');

    const pinsList = el('div', { class: 'pins-list' });
    const resolved = model.resolvedPins(db);
    if (!resolved.length) {
      pinsList.append(el('div', {
        class: 'pins-empty',
        text: '暂无置顶内容。\n在各区域点击星标，即可置顶到这里。'
      }));
    } else {
      for (const r of resolved) pinsList.append(pinRow(app, r));
      if (resolved.length > 1) {
        RS.sortable.attach(pinsList, {
          rowClass: 'pin-item',
          hold: 1e9,
          onDrop: function (rows) {
            const keys = rows.map(function (row) { return row.dataset.pinKey; });
            if (model.reorderPins(db, keys)) app.save();
          }
        });
      }
    }

    view.append(el('div', { class: 'top-zone' },
      el('div', { class: 'note-pane' },
        el('div', { class: 'pane-head' },
          el('div', { class: 'pane-label', text: '便签' }),
          el('button', {
            class: 'note-pip-btn', type: 'button', text: '悬浮',
            title: '打开置顶便签小窗（手动开启）',
            onclick: function () { RS.notePip.open(app); }
          })
        ),
        noteBox
      ),
      el('div', { class: 'pins-pane' },
        el('div', { class: 'pane-label', text: '置顶' }),
        pinsList
      )
    ));

    const grid = el('div', { class: 'area-grid' });
    for (const b of AREA_BUTTONS) {
      const ico = el('span', { class: 'area-ico', 'aria-hidden': 'true' });
      ico.innerHTML = b.ico;
      grid.append(el('button', {
        class: 'area-btn',
        onclick: function () { app.go(b.view); }
      },
        ico,
        el('span', { class: 'area-name', text: b.name }),
        el('span', { class: 'area-dot' })
      ));
    }
    view.append(grid);
    view.append(el('div', { class: 'home-blank', 'aria-hidden': 'true' }));

    return view;
  };
})();
