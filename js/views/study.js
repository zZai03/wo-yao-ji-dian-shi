(function () {
  const RS = (window.RS = window.RS || {});
  RS.views = RS.views || {};
  const el = RS.util.el;
  const ui = RS.ui;
  const model = RS.model;
  const comp = RS.components;

  let activeTab = 'lesson';

  function docRow(app, doc, kind, onMulti) {
    const db = app.db;
    const isLesson = kind === 'lesson';
    const open = function () {
      app.go(isLesson ? 'study-lesson' : 'study-qa', { id: doc.id });
    };
    return el('div', { class: 'doc-row' + (doc.areaPinned ? ' pinned' : ''), 'data-id': doc.id, onclick: open },
      el('div', { class: 'type-icon type-' + (isLesson ? 'lesson' : 'qa'), text: isLesson ? '堑' : '惑' }),
      el('div', { class: 'doc-main' },
        el('div', { class: 'doc-name', text: doc.name }),
        el('div', {
          class: 'doc-meta',
          text: isLesson ? (RS.util.snippet(RS.richtext.plain(doc.topic), 40) || '暂无内容') : (RS.util.snippet(RS.richtext.plain(doc.question), 40) || '暂无疑问')
        })
      ),
      el('div', { class: 'doc-actions' },
        comp.areaPinToggle(app, doc),
        comp.pinToggle(app, 'study', kind, doc.id),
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
                  if (isLesson) model.deleteLesson(db, doc.id);
                  else model.deleteQa(db, doc.id);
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

  RS.views.study = function (app) {
    const db = app.db;
    const view = el('section', { class: 'view list-view' });
    view.append(ui.viewHeader('省记本', { onBack: function () { app.home(); } }));

    const seg = el('div', { class: 'segmented' });
    const tabs = [['lesson', '吃一堑'], ['qa', '惑与解']];
    for (const t of tabs) {
      seg.append(el('button', {
        class: t[0] === activeTab ? 'active' : '',
        text: t[1],
        onclick: function () { activeTab = t[0]; app.rerender(); }
      }));
    }
    view.append(seg);

    const list = el('div', { class: 'doc-list' });
    const docs = activeTab === 'lesson' ? db.study.lessons : db.study.qas;
    let startMulti = function () {};
    if (!docs.length) {
      list.append(el('div', {
        class: 'empty',
        text: activeTab === 'lesson'
          ? '还没有吃一堑\n点击下方按钮，记下第一条经验'
          : '还没有惑与解\n点击下方按钮，记下第一个困惑'
      }));
    } else {
      for (const d of model.areaSorted(docs)) list.append(docRow(app, d, activeTab, function () { startMulti(); }));
      RS.sortable.attach(list, {
        onDrop: function (rows) {
          model.reorderByIds(docs, rows.map(function (r) { return r.dataset.id; }));
          app.save();
        }
      });
    }
    view.append(list);
    const multi = comp.multiSelect(app, view, list, {
      onDelete: function (ids) {
        ids.forEach(function (id) {
          if (activeTab === 'lesson') model.deleteLesson(db, id);
          else model.deleteQa(db, id);
        });
        app.save();
        app.rerender();
      }
    });
    startMulti = multi.enter;

    view.append(el('button', {
      class: 'primary-btn create-btn',
      text: activeTab === 'lesson' ? '＋ 新建吃一堑' : '＋ 新建惑与解',
      onclick: async function () {
        const isLesson = activeTab === 'lesson';
        const base = isLesson ? '吃一堑' : '惑与解';
        const name = await ui.promptDialog('新建' + base, {
          label: '文件名称',
          value: model.suggestName(isLesson ? db.study.lessons : db.study.qas, base),
          okText: '完成'
        });
        if (name == null) return;
        const doc = isLesson ? model.createLesson(db) : model.createQa(db);
        if (name.trim()) model.renameDoc(doc, name);
        app.save();
        app.rerender();
      }
    }));

    return view;
  };

  function nameField(app, doc) {
    return el('div', { class: 'panel' },
      el('div', { class: 'field-label', text: '名称' }),
      el('input', {
        class: 'title-input', type: 'text', value: doc.name, 'aria-label': '文件名称',
        oninput: function (e) { doc.name = e.target.value; model.touch(doc); app.save(); },
        onblur: function (e) {
          if (!doc.name.trim()) {
            doc.name = RS.util.snippet(RS.richtext.plain(doc.topic || doc.question) || '未命名', 12) || '未命名';
            e.target.value = doc.name;
            app.save();
          }
        }
      })
    );
  }

  function boundRich(app, doc, field, placeholder, label, ariaLabel) {
    const box = RS.richtext.editor({
      value: doc[field],
      placeholder: placeholder,
      ariaLabel: ariaLabel || label,
      onChange: function (html) {
        doc[field] = html;
        model.touch(doc);
        app.save();
      }
    });
    return el('div', { class: 'panel' },
      el('div', { class: 'field-label', text: label }),
      box
    );
  }

  function missing(app, what) {
    ui.toast(what + '不存在或已被删除');
    app.home();
    return el('section', { class: 'view' });
  }

  function deleteAction(app, doc, kind) {
    return {
      label: '删除' + (kind === 'lesson' ? '吃一堑' : '惑与解'), danger: true,
      onClick: async function () {
        const ok = await ui.confirmDialog('删除「' + doc.name + '」？删除后无法恢复。', { danger: true, okText: '删除' });
        if (!ok) return;
        if (kind === 'lesson') model.deleteLesson(app.db, doc.id);
        else model.deleteQa(app.db, doc.id);
        app.save();
        app.back();
      }
    };
  }

  RS.views.studyLesson = function (app, params) {
    const doc = model.findLesson(app.db, params.id);
    if (!doc) return missing(app, '该记录');

    const view = el('section', { class: 'view' });
    view.append(el('header', { class: 'view-header' },
      el('button', {
        class: 'icon-btn back-btn', html: ui.ICONS.back, title: '返回',
        onclick: function () { app.back(); }
      }),
      el('div', { class: 'view-title', text: '吃一堑' }),
      el('div', { class: 'header-actions' },
        comp.pinToggle(app, 'study', 'lesson', doc.id),
        el('button', {
          class: 'icon-btn', html: ui.ICONS.more, title: '更多操作',
          onclick: function () { ui.moreMenu([deleteAction(app, doc, 'lesson')]); }
        })
      )
    ));

    view.append(nameField(app, doc));
    view.append(boundRich(app, doc, 'topic', '写下感悟、教训与反思……', '书与笔', '书与笔内容'));
    view.append(comp.attachmentsEditor(app, doc));
    view.append(el('div', { class: 'meta-line', text: '更新于 ' + RS.util.fmtTime(doc.updatedAt) }));

    return view;
  };

  RS.views.studyQa = function (app, params) {
    const doc = model.findQa(app.db, params.id);
    if (!doc) return missing(app, '该记录');

    const view = el('section', { class: 'view' });
    view.append(el('header', { class: 'view-header' },
      el('button', {
        class: 'icon-btn back-btn', html: ui.ICONS.back, title: '返回',
        onclick: function () { app.back(); }
      }),
      el('div', { class: 'view-title', text: '惑与解' }),
      el('div', { class: 'header-actions' },
        comp.pinToggle(app, 'study', 'qa', doc.id),
        el('button', {
          class: 'icon-btn', html: ui.ICONS.more, title: '更多操作',
          onclick: function () { ui.moreMenu([deleteAction(app, doc, 'qa')]); }
        })
      )
    ));

    view.append(nameField(app, doc));
    view.append(boundRich(app, doc, 'question', '写下你的疑问……', '疑问', '疑问内容'));
    view.append(boundRich(app, doc, 'answer', '写下答案与思考……', '答案', '答案内容'));
    view.append(comp.attachmentsEditor(app, doc, '答案附件（图片 / 链接）'));
    view.append(el('div', { class: 'meta-line', text: '更新于 ' + RS.util.fmtTime(doc.updatedAt) }));

    return view;
  };
})();
