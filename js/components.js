(function () {
  const RS = (window.RS = window.RS || {});
  const el = RS.util.el;
  const ui = RS.ui;
  const model = RS.model;

  function pinToggle(app, area, kind, docId) {
    const btn = el('button', { class: 'icon-btn pin-btn' });
    function paint() {
      const on = model.isPinned(app.db, area, kind, docId);
      btn.classList.toggle('active', on);
      btn.dataset.icon = on ? 'pin-fill' : 'pin';
      btn.innerHTML = on ? ui.ICONS.pinFill : ui.ICONS.pin;
      btn.title = on ? '取消置顶' : '置顶到主页';
    }
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (model.isPinned(app.db, area, kind, docId)) model.unpinDoc(app.db, area, kind, docId);
      else model.pinDoc(app.db, area, kind, docId);
      app.save();
      paint();
    });
    paint();
    return btn;
  }

  function areaPinToggle(app, doc) {
    const btn = el('button', { class: 'icon-btn area-pin-btn' });
    function paint() {
      const on = !!doc.areaPinned;
      btn.classList.toggle('active', on);
      btn.dataset.icon = on ? 'star-fill' : 'star';
      btn.innerHTML = on ? ui.ICONS.starFill : ui.ICONS.star;
      btn.title = on ? '取消区内置顶' : '区内置顶';
    }
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      model.setAreaPin(doc, !doc.areaPinned);
      app.save();
      app.rerender();
    });
    paint();
    return btn;
  }

  function zoomControls(opts) {
    opts = opts || {};
    let zoom = 1;
    const label = el('span', { class: 'zoom-label', text: '100%' });
    function apply(z, isFit) {
      zoom = Math.max(0.3, Math.min(2, Math.round(z * 100) / 100));
      label.textContent = Math.round(zoom * 100) + '%';
      if (opts.onChange) opts.onChange(zoom);
      if (isFit && opts.afterFit) opts.afterFit(zoom);
    }
    const dec = el('button', { class: 'tool-btn zoom-btn', text: '－', title: '缩小', onclick: function () { apply(zoom - 0.1); } });
    const inc = el('button', { class: 'tool-btn zoom-btn', text: '＋', title: '放大', onclick: function () { apply(zoom + 0.1); } });
    const fit = el('button', { class: 'tool-btn', text: '适应', title: '缩放到适合窗口', onclick: function () { apply(opts.getFitScale ? opts.getFitScale() : 1, true); } });
    const box = el('div', { class: 'zoom-group' }, dec, label, inc, fit);
    apply(1);
    return box;
  }

  const URL_RE = /https?:\/\/[^\s<>"'，。；！？、（）【】「」《》\u4e00-\u9fff]+/i;
  const BARE_RE = /[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:[\/?#][^\s<>"'，。；！？、（）【】「」《》\u4e00-\u9fff]*)?/i;

  function normUrl(u) {
    let s = String(u || '').trim();
    if (!s) return '';
    const withProto = s.match(URL_RE);
    if (withProto) {
      s = withProto[0];
    } else {
      const bare = s.match(BARE_RE);
      if (!bare) return '';
      s = 'https://' + bare[0];
    }
    s = s.replace(/[.,;:!?'")\]}>，。；：！？、）】」》”’]+$/, '');
    try {
      const parsed = new URL(s);
      if (!parsed.hostname || parsed.hostname.indexOf('.') < 0) return '';
      if (!/^https?:$/.test(parsed.protocol)) return '';
      return s;
    } catch (e) {
      return '';
    }
  }

  function multiSelect(app, view, list, opts) {
    opts = opts || {};
    let active = false;
    let bar = null;
    let countLabel = null;
    let deleteBtn = null;
    const selected = new Set();

    function rows() {
      return Array.prototype.slice.call(list.querySelectorAll('.doc-row'));
    }

    function syncRows() {
      rows().forEach(function (row) {
        row.classList.toggle('selected', selected.has(row.dataset.id));
      });
      if (countLabel) countLabel.textContent = '已选 ' + selected.size + ' 项';
      if (deleteBtn) deleteBtn.disabled = selected.size === 0;
    }

    function toggleRow(row) {
      const id = row.dataset.id;
      if (!id) return;
      if (selected.has(id)) selected.delete(id);
      else selected.add(id);
      syncRows();
    }

    function selectAll() {
      const all = rows();
      if (selected.size === all.length) selected.clear();
      else all.forEach(function (row) { if (row.dataset.id) selected.add(row.dataset.id); });
      syncRows();
    }

    function exit() {
      if (!active) return;
      active = false;
      list.classList.remove('select-mode');
      view.classList.remove('selecting');
      rows().forEach(function (row) { row.classList.remove('selected'); });
      Array.prototype.forEach.call(list.querySelectorAll('.select-check'), function (n) { n.remove(); });
      if (bar) bar.remove();
      bar = countLabel = deleteBtn = null;
      selected.clear();
    }

    function removeSelected() {
      if (!selected.size) return;
      const ids = Array.from(selected);
      ui.confirmDialog('删除选中的 ' + ids.length + ' 个文件？删除后无法恢复。', { danger: true, okText: '删除' }).then(function (ok) {
        if (!ok) return;
        exit();
        if (opts.onDelete) opts.onDelete(ids);
      });
    }

    function enter() {
      if (active || !rows().length) return;
      active = true;
      selected.clear();
      list.classList.add('select-mode');
      view.classList.add('selecting');
      rows().forEach(function (row) {
        row.classList.remove('selected');
        if (!row.querySelector('.select-check')) row.insertBefore(el('span', { class: 'select-check', 'aria-hidden': 'true' }), row.firstChild);
      });
      countLabel = el('span', { class: 'multi-count', text: '已选 0 项' });
      deleteBtn = el('button', { class: 'primary-btn multi-delete', text: '删除', disabled: true, onclick: removeSelected });
      bar = el('div', { class: 'multi-bar' },
        countLabel,
        el('div', { class: 'multi-bar-actions' },
          el('button', { class: 'tool-btn', text: '全选', onclick: selectAll }),
          deleteBtn,
          el('button', { class: 'tool-btn', text: '取消', onclick: exit })
        )
      );
      view.append(bar);
      syncRows();
    }

    list.addEventListener('click', function (e) {
      if (!active) return;
      const row = e.target.closest ? e.target.closest('.doc-row') : null;
      if (!row || row.parentElement !== list) return;
      e.preventDefault();
      e.stopPropagation();
      toggleRow(row);
    }, true);

    return {
      enter: enter,
      exit: exit,
      isActive: function () { return active; }
    };
  }

  // 各区列表共用的一行：类型图标 + 名称/摘要 + 区内置顶/置顶/更多菜单
  function docRow(app, doc, opts, onMulti) {
    return el('div', { class: 'doc-row' + (doc.areaPinned ? ' pinned' : ''), 'data-id': doc.id, onclick: function () { app.go(opts.route, { id: doc.id }); } },
      el('div', { class: 'type-icon ' + opts.typeClass, text: opts.typeText }),
      el('div', { class: 'doc-main' },
        el('div', { class: 'doc-name', text: doc.name }),
        el('div', { class: 'doc-meta', text: opts.meta })
      ),
      el('div', { class: 'doc-actions' },
        areaPinToggle(app, doc),
        pinToggle(app, opts.area, opts.kind, doc.id),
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
                  opts.remove(app.db, doc.id);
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

  // 各区详情页标题输入：实时写回、失焦时空名回退
  function bindTitle(app, doc, input, fallback) {
    input.addEventListener('input', function () {
      doc.name = input.value;
      model.touch(doc);
      app.save();
    });
    input.addEventListener('blur', function () {
      if (!doc.name.trim()) doc.name = typeof fallback === 'function' ? fallback(doc) : fallback;
      input.value = doc.name;
      app.save();
    });
    return input;
  }

  function attachmentsEditor(app, doc, label) {
    const box = el('div', { class: 'panel' });

    function build() {
      box.innerHTML = '';
      box.append(el('div', { class: 'field-label', text: label || '附件（图片 / 链接）' }));
      const list = el('div', { class: 'attach-list' });
      if (!doc.attachments.length) {
        list.append(el('div', { class: 'hint', text: '暂无附件，可添加图片或链接。' }));
      }
      for (const a of doc.attachments) list.append(attachRow(a));
      box.append(list);
      const row = el('div', { class: 'attach-add-row' });
      row.append(el('button', { class: 'soft-btn', text: '＋ 图片', onclick: pickImage }));
      row.append(el('button', { class: 'soft-btn', text: '＋ 链接', onclick: addLink }));
      box.append(row);
    }

    function attachRow(a) {
      if (a.type === 'image') {
        const img = el('img', { class: 'attach-thumb', src: a.dataUrl, alt: a.fileName || '图片' });
        img.addEventListener('click', function () {
          ui.openModal({
            title: '图片预览',
            body: el('div', { class: 'img-preview' }, el('img', { src: a.dataUrl, alt: a.fileName || '图片' })),
            actions: [{ label: '关闭' }]
          });
        });
        return el('div', { class: 'attach-row' },
          img,
          el('div', { class: 'attach-name' },
            el('div', { class: 'attach-title', text: a.fileName || '图片' }),
            el('div', { class: 'attach-sub', text: '图片' })
          ),
          el('div', { class: 'attach-actions' }, renameBtn(a), delBtn(a))
        );
      }
      const link = el('a', {
        class: 'attach-link attach-title',
        href: a.url, target: '_blank', rel: 'noopener noreferrer',
        text: a.label || a.url
      });
      return el('div', { class: 'attach-row' },
        el('div', { class: 'attach-icon', text: '链' }),
        el('div', { class: 'attach-name' }, link, el('div', { class: 'attach-sub', text: a.url })),
        el('div', { class: 'attach-actions' }, delBtn(a))
      );
    }

    function renameBtn(a) {
      return el('button', {
        class: 'icon-btn', html: ui.ICONS.edit, title: '重命名图片',
        onclick: async function () {
          const v = await ui.promptDialog('重命名图片', { label: '图片名称', value: a.fileName || '图片' });
          if (v == null || !v.trim()) return;
          if (model.renameAttachment(doc, a.id, v)) {
            app.save();
            build();
          }
        }
      });
    }

    function delBtn(a) {
      return el('button', {
        class: 'icon-btn', html: ui.ICONS.close, title: '删除附件',
        onclick: async function () {
          if (await ui.confirmDialog('删除此附件？', { danger: true, okText: '删除' })) {
            model.removeAttachment(doc, a.id);
            app.save();
            build();
          }
        }
      });
    }

    function pickImage() {
      const inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = 'image/*';
      inp.addEventListener('change', async function () {
        const f = inp.files && inp.files[0];
        if (!f) return;
        try {
          ui.toast('正在处理图片…');
          const dataUrl = await RS.images.compressImage(f);
          model.addAttachment(doc, { type: 'image', dataUrl: dataUrl, fileName: f.name });
          app.save();
          build();
        } catch (e) {
          ui.toast('图片添加失败：' + (e.message || '未知错误'));
        }
      });
      inp.click();
    }

    function addLink() {
      const urlInput = el('input', { class: 'text-input', type: 'text', placeholder: '粘贴网址或整段分享文字' });
      const labelInput = el('input', { class: 'text-input', type: 'text', placeholder: '给链接起个名字（可留空）' });
      const body = el('div', null,
        el('div', { class: 'field-label', text: '链接地址' }), urlInput,
        el('div', { class: 'field-label', text: '链接名称' }), labelInput
      );
      ui.openModal({
        title: '添加链接',
        body: body,
        actions: [
          { label: '取消' },
          {
            label: '添加', kind: 'primary',
            onClick: function (close) {
              const url = normUrl(urlInput.value);
              if (!url) { ui.toast('未识别到有效链接，可粘贴整段分享文字'); return; }
              model.addAttachment(doc, { type: 'link', url: url, label: labelInput.value.trim() || url });
              app.save();
              close();
              build();
            }
          }
        ]
      });
      setTimeout(function () { urlInput.focus(); }, 60);
    }

    build();
    return box;
  }

  async function createNamed(app, opts) {
    const name = await ui.promptDialog(opts.title, {
      label: '文件名称',
      value: model.suggestName(opts.list, opts.base),
      okText: '完成'
    });
    if (name == null) return null;
    const doc = opts.create(name);
    if (opts.rename !== false && name.trim()) model.renameDoc(doc, name);
    app.save();
    app.rerender();
    return { doc: doc, name: name };
  }

  RS.components = {
    pinToggle: pinToggle,
    areaPinToggle: areaPinToggle,
    zoomControls: zoomControls,
    multiSelect: multiSelect,
    docRow: docRow,
    bindTitle: bindTitle,
    attachmentsEditor: attachmentsEditor,
    createNamed: createNamed,
    normUrl: normUrl
  };
})();
