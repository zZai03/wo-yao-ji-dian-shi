(function () {
  const RS = (window.RS = window.RS || {});
  RS.views = RS.views || {};
  const el = RS.util.el;
  const ui = RS.ui;
  const model = RS.model;
  const comp = RS.components;

  function docRow(app, doc, onMulti) {
    const db = app.db;
    return el('div', { class: 'doc-row' + (doc.areaPinned ? ' pinned' : ''), 'data-id': doc.id, onclick: function () { app.go('feelings-doc', { id: doc.id }); } },
      el('div', { class: 'type-icon type-feeling', text: '悟' }),
      el('div', { class: 'doc-main' },
        el('div', { class: 'doc-name', text: doc.name }),
        el('div', { class: 'doc-meta', text: RS.util.snippet(RS.richtext.plain(doc.topic), 40) || '暂无内容' })
      ),
      el('div', { class: 'doc-actions' },
        comp.areaPinToggle(app, doc),
        comp.pinToggle(app, 'feelings', 'feeling', doc.id),
        el('button', {
          class: 'icon-btn', html: ui.ICONS.more, title: '更多操作',
          onclick: function (e) {
            e.stopPropagation();
            ui.moreMenu([
              {
                label: '重命名',
                onClick: async function () {
                  const v = await ui.promptDialog('重命名', { label: '名称', value: doc.name });
                  if (v != null && v.trim()) { model.renameDoc(doc, v); app.save(); app.rerender(); }
                }
              },
              {
                label: '多选',
                onClick: function () { if (onMulti) onMulti(); }
              },
              {
                label: '删除', danger: true,
                onClick: async function () {
                  const ok = await ui.confirmDialog('删除「' + doc.name + '」？删除后无法恢复。', { danger: true, okText: '删除' });
                  if (!ok) return;
                  model.deleteFeeling(db, doc.id);
                  app.save();
                  app.rerender();
                }
              }
            ]);
          }
        })
      )
    );
  }

  RS.views.feelings = function (app) {
    const db = app.db;
    const view = el('section', { class: 'view list-view' });
    view.append(ui.viewHeader('感悟集', { onBack: function () { app.home(); } }));

    const list = el('div', { class: 'doc-list' });
    let startMulti = function () {};
    if (!db.feelings.length) {
      list.append(el('div', { class: 'empty', text: '还没有记录\n点击下方按钮，写下第一条感悟' }));
    } else {
      for (const d of model.areaSorted(db.feelings)) list.append(docRow(app, d, function () { startMulti(); }));
      RS.sortable.attach(list, {
        onDrop: function (rows) {
          model.reorderByIds(db.feelings, rows.map(function (r) { return r.dataset.id; }));
          app.save();
        }
      });
    }
    view.append(list);
    const multi = comp.multiSelect(app, view, list, {
      onDelete: function (ids) {
        ids.forEach(function (id) { model.deleteFeeling(db, id); });
        app.save();
        app.rerender();
      }
    });
    startMulti = multi.enter;

    view.append(el('button', {
      class: 'primary-btn create-btn', text: '＋ 新建感悟集',
      onclick: async function () {
        const name = await ui.promptDialog('新建感悟集', {
          label: '文件名称',
          value: model.suggestName(db.feelings, '感悟集'),
          okText: '完成'
        });
        if (name == null) return;
        const d = model.createFeeling(db);
        if (name.trim()) model.renameDoc(d, name);
        app.save();
        app.rerender();
      }
    }));

    return view;
  };

  RS.views.feelingsDoc = function (app, params) {
    const db = app.db;
    const doc = model.findFeeling(db, params.id);
    if (!doc) {
      ui.toast('该内容不存在或已被删除');
      app.home();
      return el('section', { class: 'view' });
    }

    const view = el('section', { class: 'view' });
    view.append(el('header', { class: 'view-header' },
      el('button', {
        class: 'icon-btn back-btn', html: ui.ICONS.back, title: '返回',
        onclick: function () { app.back(); }
      }),
      el('div', { class: 'view-title', text: '感悟集' }),
      el('div', { class: 'header-actions' },
        comp.pinToggle(app, 'feelings', 'feeling', doc.id),
        el('button', {
          class: 'icon-btn', html: ui.ICONS.more, title: '更多操作',
          onclick: function () {
            ui.moreMenu([{
              label: '删除感悟集', danger: true,
              onClick: async function () {
                const ok = await ui.confirmDialog('删除「' + doc.name + '」？删除后无法恢复。', { danger: true, okText: '删除' });
                if (!ok) return;
                model.deleteFeeling(db, doc.id);
                app.save();
                app.back();
              }
            }]);
          }
        })
      )
    ));

    view.append(el('div', { class: 'panel' },
      el('div', { class: 'field-label', text: '名称' }),
      el('input', {
        class: 'title-input', type: 'text', value: doc.name, 'aria-label': '文件名称',
        oninput: function (e) { doc.name = e.target.value; model.touch(doc); app.save(); },
        onblur: function (e) {
          if (!doc.name.trim()) {
            doc.name = RS.util.snippet(RS.richtext.plain(doc.topic), 12) || '未命名感悟集';
            e.target.value = doc.name;
            app.save();
          }
        }
      })
    ));

    const topicBox = RS.richtext.editor({
      value: doc.topic,
      placeholder: '写下事件、感触与收获……',
      ariaLabel: '书与笔内容',
      onChange: function (html) {
        doc.topic = html;
        model.touch(doc);
        app.save();
      }
    });
    view.append(el('div', { class: 'panel' },
      el('div', { class: 'field-label', text: '书与笔' }),
      topicBox
    ));

    view.append(comp.attachmentsEditor(app, doc));
    view.append(el('div', { class: 'meta-line', text: '更新于 ' + RS.util.fmtTime(doc.updatedAt) }));

    return view;
  };
})();
