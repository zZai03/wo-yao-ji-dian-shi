(function () {
  const RS = (window.RS = window.RS || {});
  RS.views = RS.views || {};
  const el = RS.util.el;
  const ui = RS.ui;
  const model = RS.model;
  const comp = RS.components;

  function moveDialog(app, node) {
    const db = app.db;
    const targets = [];
    for (const id of Object.keys(db.favorites.nodes)) {
      if (!model.canMoveFavNode(db, node.id, id)) continue;
      const path = model.favPath(db, id).map(function (p) { return p.name; }).join(' / ');
      targets.push({ id: id, name: db.favorites.nodes[id].name, path: path });
    }
    if (!targets.length) {
      ui.toast('没有可移动到的收藏夹');
      return;
    }
    targets.sort(function (a, b) { return a.path.localeCompare(b.path, 'zh'); });
    const body = el('div', { class: 'move-list' });
    let m = null;
    for (const t of targets) {
      body.append(el('button', {
        class: 'menu-item', text: t.path, title: '移动到「' + t.name + '」',
        onclick: function () {
          m.close();
          if (model.moveFavNode(db, node.id, t.id)) {
            app.save();
            app.rerender();
            ui.toast('已移动到「' + t.name + '」');
          }
        }
      }));
    }
    m = ui.openModal({ title: '移动到收藏夹', body: body, actions: [{ label: '取消' }] });
  }

  function childMenu(app, node, onMulti) {
    const db = app.db;
    const items = [
      {
        label: '重命名',
        onClick: async function () {
          const v = await ui.promptDialog('重命名', { label: '名称', value: node.name });
          if (v != null && v.trim()) {
            model.renameFavNode(db, node.id, v);
            app.save();
            app.rerender();
          }
        }
      },
      { label: '移动到…', onClick: function () { moveDialog(app, node); } }
    ];
    if (onMulti) items.push({ label: '多选', onClick: onMulti });
    items.push({
      label: '删除' + (node.type === 'collection' ? '收藏夹（含全部内容）' : '收藏'),
      danger: true,
      onClick: async function () {
        const ok = await ui.confirmDialog(
          node.type === 'collection'
            ? '删除「' + node.name + '」及其内部全部内容？删除后无法恢复。'
            : '删除「' + node.name + '」？删除后无法恢复。',
          { danger: true, okText: '删除' }
        );
        if (!ok) return;
        model.deleteFavNode(db, node.id);
        app.save();
        app.rerender();
      }
    });
    return ui.moreMenu(items);
  }

  function childRow(app, node, onMulti) {
    const db = app.db;
    const isCol = node.type === 'collection';
    const count = isCol ? model.favChildren(db, node.id).length : 0;
    return el('div', { class: 'doc-row' + (node.areaPinned ? ' pinned' : ''), 'data-id': node.id, onclick: function () { app.go('favorites-node', { id: node.id }); } },
      el('div', { class: 'type-icon type-' + (isCol ? 'collection' : 'item'), text: isCol ? '夹' : '藏' }),
      el('div', { class: 'doc-main' },
        el('div', { class: 'doc-name', text: node.name }),
        el('div', { class: 'doc-meta', text: isCol ? ('收藏夹 · ' + count + ' 项') : (RS.util.snippet(RS.richtext.plain(node.topic), 40) || '暂无内容') })
      ),
      el('div', { class: 'doc-actions' },
        comp.areaPinToggle(app, node),
        comp.pinToggle(app, 'favorites', 'node', node.id),
        el('button', {
          class: 'icon-btn', html: ui.ICONS.more, title: '更多操作',
          onclick: function (e) { e.stopPropagation(); childMenu(app, node, onMulti); }
        })
      )
    );
  }

  function crumbBar(app, id) {
    const db = app.db;
    const path = model.favPath(db, id);
    const crumb = el('div', { class: 'breadcrumb' });
    path.forEach(function (p, i) {
      const last = i === path.length - 1;
      if (!last) {
        crumb.append(el('span', {
          class: 'crumb', text: p.name,
          onclick: function () { app.go('favorites-node', { id: p.id }); }
        }));
        crumb.append(el('span', { class: 'sep', text: '/' }));
      } else {
        crumb.append(el('span', { class: 'crumb-cur', text: p.name }));
      }
    });
    return crumb;
  }

  function collectionView(app, node, isRoot) {
    const db = app.db;
    const view = el('section', { class: 'view list-view' });

    const actions = [];
    if (!isRoot) {
      actions.push(comp.pinToggle(app, 'favorites', 'node', node.id));
      actions.push(el('button', {
        class: 'icon-btn', html: ui.ICONS.more, title: '更多操作',
        onclick: function () { childMenu(app, node); }
      }));
    }

    view.append(el('header', { class: 'view-header' },
      el('button', {
        class: 'icon-btn back-btn', html: ui.ICONS.back, title: '返回',
        onclick: function () { if (isRoot) app.home(); else app.back(); }
      }),
      el('div', { class: 'view-title', text: node.name }),
      el('div', { class: 'header-actions' }, actions)
    ));
    view.append(crumbBar(app, node.id));

    const children = model.areaSorted(model.favChildren(db, node.id));
    const list = el('div', { class: 'doc-list' });
    let startMulti = function () {};
    if (!children.length) {
      list.append(el('div', { class: 'empty', text: '这里还没有内容\n可新建收藏夹或收藏条目' }));
    } else {
      for (const c of children) list.append(childRow(app, c, function () { startMulti(); }));
      RS.sortable.attach(list, {
        onDrop: function (rows) {
          const ids = rows.map(function (r) { return r.dataset.id; });
          if (ids.length === node.children.length) {
            node.children = ids;
            model.touch(node);
            app.save();
          }
        }
      });
    }
    view.append(list);
    const multi = comp.multiSelect(app, view, list, {
      onDelete: function (ids) {
        ids.forEach(function (id) { model.deleteFavNode(db, id); });
        app.save();
        app.rerender();
      }
    });
    startMulti = multi.enter;

    const addRow = el('div', { class: 'toolbar', style: { marginTop: '14px' } });
    addRow.append(el('button', {
      class: 'primary-btn', style: { flex: '1', width: 'auto' }, text: '＋ 收藏夹',
      onclick: async function () {
        const name = await ui.promptDialog('新建收藏夹', {
          label: '文件名称',
          value: model.suggestName(model.favChildren(db, node.id), '收藏夹'),
          okText: '完成'
        });
        if (name == null) return;
        const n = model.createCollection(db, node.id, name);
        app.save();
        app.rerender();
        if (n && !name.trim()) ui.toast('已创建收藏夹，可在「⋯」中重命名');
      }
    }));
    addRow.append(el('button', {
      class: 'primary-btn', style: { flex: '1', width: 'auto' }, text: '＋ 收藏',
      onclick: async function () {
        const name = await ui.promptDialog('新建收藏', {
          label: '文件名称',
          value: model.suggestName(model.favChildren(db, node.id), '新收藏'),
          okText: '完成'
        });
        if (name == null) return;
        model.createItem(db, node.id, name);
        app.save();
        app.rerender();
      }
    }));
    view.append(addRow);

    return view;
  }

  function itemView(app, node, isRoot) {
    const db = app.db;
    const view = el('section', { class: 'view' });

    const moreBtn = el('button', {
      class: 'icon-btn', html: ui.ICONS.more, title: '更多操作',
      onclick: function () {
        ui.moreMenu([
          { label: '移动到…', onClick: function () { moveDialog(app, node); } },
          {
            label: '删除收藏', danger: true,
            onClick: async function () {
              const ok = await ui.confirmDialog('删除「' + node.name + '」？删除后无法恢复。', { danger: true, okText: '删除' });
              if (!ok) return;
              model.deleteFavNode(db, node.id);
              app.save();
              app.back();
            }
          }
        ]);
      }
    });

    view.append(el('header', { class: 'view-header' },
      el('button', {
        class: 'icon-btn back-btn', html: ui.ICONS.back, title: '返回',
        onclick: function () { if (isRoot) app.home(); else app.back(); }
      }),
      el('div', { class: 'view-title', text: '收藏详情' }),
      el('div', { class: 'header-actions' },
        comp.pinToggle(app, 'favorites', 'node', node.id),
        moreBtn
      )
    ));
    view.append(crumbBar(app, node.id));

    const nameField = el('div', { class: 'panel' },
      el('div', { class: 'field-label', text: '名称' }),
      el('input', {
        class: 'title-input', type: 'text', value: node.name, 'aria-label': '收藏名称',
        oninput: function (e) { node.name = e.target.value; model.touch(node); app.save(); },
        onblur: function (e) {
          if (!node.name.trim()) { node.name = '未命名收藏'; e.target.value = node.name; app.save(); }
        }
      })
    );
    view.append(nameField);

    const topicBox = RS.richtext.editor({
      value: node.topic,
      placeholder: '写下主要内容……',
      ariaLabel: '书与笔',
      onChange: function (html) {
        node.topic = html;
        model.touch(node);
        app.save();
      }
    });
    view.append(el('div', { class: 'panel' },
      el('div', { class: 'field-label', text: '书与笔' }),
      topicBox
    ));

    view.append(comp.attachmentsEditor(app, node));

    view.append(el('div', { class: 'meta-line', text: '更新于 ' + RS.util.fmtTime(node.updatedAt) }));

    return view;
  }

  function nodeView(app, id, isRoot) {
    const db = app.db;
    const node = model.getFavNode(db, id);
    if (!node) {
      ui.toast('该内容不存在或已被删除');
      app.home();
      return el('section', { class: 'view' });
    }
    return node.type === 'collection' ? collectionView(app, node, isRoot) : itemView(app, node, isRoot);
  }

  RS.views.favorites = function (app) {
    return nodeView(app, app.db.favorites.rootId, true);
  };

  RS.views.favoritesNode = function (app, params) {
    return nodeView(app, params.id, params.id === app.db.favorites.rootId);
  };
})();
