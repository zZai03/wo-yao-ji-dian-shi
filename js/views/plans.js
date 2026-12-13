(function () {
  const RS = (window.RS = window.RS || {});
  RS.views = RS.views || {};
  const el = RS.util.el;
  const ui = RS.ui;
  const model = RS.model;
  const comp = RS.components;

  let activeTab = 'table';

  // 单元格底色：低饱和浅色，避免与文字抢画面
  const CELL_BG = [
    ['#faf6ec', '米白'], ['#eef5ea', '浅绿'], ['#e9f3f1', '浅青'], ['#eaf1f7', '浅蓝'],
    ['#f0edf5', '浅紫'], ['#f8eeea', '浅粉'], ['#faf5e3', '浅黄'], ['#f1f3f2', '浅灰']
  ];

  function docRow(app, doc, kind, onMulti) {
    const open = function () {
      app.go(kind === 'table' ? 'plans-table' : 'plans-flow', { id: doc.id });
    };
    return el('div', { class: 'doc-row' + (doc.areaPinned ? ' pinned' : ''), 'data-id': doc.id, onclick: open },
      el('div', { class: 'type-icon type-' + (kind === 'table' ? 'table' : 'flowchart'), text: kind === 'table' ? '表' : '图' }),
      el('div', { class: 'doc-main' },
        el('div', { class: 'doc-name', text: doc.name }),
        el('div', { class: 'doc-meta', text: '更新于 ' + RS.util.fmtTime(doc.updatedAt) })
      ),
      el('div', { class: 'doc-actions' },
        comp.areaPinToggle(app, doc),
        comp.pinToggle(app, 'plans', kind, doc.id),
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
                  if (kind === 'table') model.deleteTable(app.db, doc.id);
                  else model.deleteFlowchart(app.db, doc.id);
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

  RS.views.plans = function (app) {
    const db = app.db;
    const view = el('section', { class: 'view list-view' });
    view.append(ui.viewHeader('计划表', { onBack: function () { app.home(); } }));

    const seg = el('div', { class: 'segmented' });
    const tabs = [['table', '表格'], ['flow', '流程图']];
    for (const t of tabs) {
      seg.append(el('button', {
        class: t[0] === activeTab ? 'active' : '',
        text: t[1],
        onclick: function () { activeTab = t[0]; app.rerender(); }
      }));
    }
    view.append(seg);

    const list = el('div', { class: 'doc-list' });
    const docs = activeTab === 'table' ? db.plans.tables : db.plans.flowcharts;
    let startMulti = function () {};
    if (!docs.length) {
      list.append(el('div', {
        class: 'empty',
        text: activeTab === 'table' ? '还没有表格\n点击下方按钮，创建第一张计划表' : '还没有流程图\n点击下方按钮，创建第一张流程图'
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
          if (activeTab === 'table') model.deleteTable(db, id);
          else model.deleteFlowchart(db, id);
        });
        app.save();
        app.rerender();
      }
    });
    startMulti = multi.enter;

    view.append(el('button', {
      class: 'primary-btn create-btn',
      text: activeTab === 'table' ? '＋ 新建表格' : '＋ 新建流程图',
      onclick: async function () {
        const isTable = activeTab === 'table';
        const base = isTable ? '表格' : '流程图';
        const name = await ui.promptDialog('新建' + base, {
          label: '文件名称',
          value: model.suggestName(isTable ? db.plans.tables : db.plans.flowcharts, base),
          okText: '完成'
        });
        if (name == null) return;
        const doc = isTable ? model.createTable(db) : model.createFlowchart(db);
        if (name.trim()) model.renameDoc(doc, name);
        app.save();
        app.rerender();
      }
    }));

    return view;
  };

  // ---------- 表格编辑器 ----------
  RS.views.plansTable = function (app, params) {
    const db = app.db;
    const t = model.findTable(db, params.id);
    if (!t) {
      ui.toast('该表格不存在或已被删除');
      app.back();
      return el('section', { class: 'view' });
    }

    const view = el('section', { class: 'view' });

    const nameInput = el('input', { class: 'title-input', type: 'text', value: t.name, 'aria-label': '表格名称' });
    nameInput.addEventListener('input', function () {
      t.name = nameInput.value;
      model.touch(t);
      app.save();
    });
    nameInput.addEventListener('blur', function () {
      if (!t.name.trim()) t.name = '未命名表格';
      nameInput.value = t.name;
      app.save();
    });

    const moreBtn = el('button', {
      class: 'icon-btn', html: ui.ICONS.more, title: '更多操作',
      onclick: function () {
        ui.moreMenu([
          {
            label: '删除表格', danger: true,
            onClick: async function () {
              const ok = await ui.confirmDialog('删除「' + t.name + '」？删除后无法恢复。', { danger: true, okText: '删除' });
              if (!ok) return;
              model.deleteTable(db, t.id);
              app.save();
              app.back();
            }
          }
        ]);
      }
    });

    view.append(el('header', { class: 'view-header' },
      el('button', { class: 'icon-btn back-btn', html: ui.ICONS.back, onclick: function () { app.back(); }, title: '返回' }),
      nameInput,
      el('div', { class: 'header-actions' },
        comp.pinToggle(app, 'plans', 'table', t.id),
        moreBtn
      )
    ));

    const meta = el('div', { class: 'meta-line' });
    function updateMeta() { meta.textContent = '更新于 ' + RS.util.fmtTime(t.updatedAt); }
    updateMeta();
    view.append(meta);

    const wrap = el('div', { class: 'sheet-wrap' });
    let tableEl = null;
    let zoomValue = 1;
    let lastTd = null;

    function commitCell(td) {
      if (!td || td.dataset.r == null) return;
      model.setCell(t, +td.dataset.r, +td.dataset.c, RS.richtext.toHtml(td));
      updateMeta();
      app.save();
    }

    function rebuildGrid() {
      wrap.innerHTML = '';
      lastTd = null;
      const table = el('table', { class: 'sheet' });
      table.style.zoom = zoomValue;
      const thead = el('thead');
      const headRow = el('tr');
      headRow.append(el('th', { class: 'row-num corner' }));
      for (let c = 0; c < t.cells[0].length; c++) {
        headRow.append(el('th', { class: 'col-num', text: RS.util.colLabel(c) }));
      }
      thead.append(headRow);
      table.append(thead);
      const tbody = el('tbody');
      t.cells.forEach(function (row, r) {
        const tr = el('tr');
        tr.append(el('th', { class: 'row-num', text: String(r + 1) }));
        row.forEach(function (v, c) {
          const td = el('td', { contenteditable: 'true', 'data-r': String(r), 'data-c': String(c) });
          td.innerHTML = RS.richtext.render(v);
          const bg = model.getCellBg(t, r, c);
          if (bg) td.style.backgroundColor = bg;
          td.addEventListener('pointerdown', function () { lastTd = td; paintCellDot(); });
          td.addEventListener('focus', function () { lastTd = td; paintCellDot(); });
          td.addEventListener('input', function () { commitCell(td); });
          td.addEventListener('paste', function (e) {
            e.preventDefault();
            const text = (e.clipboardData || window.clipboardData).getData('text/plain');
            document.execCommand('insertText', false, text);
          });
          tr.append(td);
        });
        tbody.append(tr);
      });
      table.append(tbody);
      tableEl = table;
      wrap.append(table);
    }
    rebuildGrid();

    function dimChange(mutate) {
      mutate();
      app.save();
      rebuildGrid();
      updateMeta();
    }

    let cellPalette = null;
    const cellDot = el('span', { class: 'cell-bg-dot' });
    const cellBtn = el('button', {
      class: 'tool-btn cell-bg-btn', type: 'button', title: '给选中单元格换底色', 'aria-expanded': 'false',
      onclick: function () { toggleCellPalette(); }
    }, cellDot, el('span', { text: '底色' }));
    const cellWrap = el('div', { class: 'cell-bg-wrap' }, cellBtn);

    function selectedCellBg() {
      if (!lastTd) return '';
      return model.getCellBg(t, +lastTd.dataset.r, +lastTd.dataset.c);
    }
    function paintCellDot() {
      const bg = selectedCellBg();
      cellDot.style.background = bg || '';
      cellDot.classList.toggle('is-blank', !bg);
    }
    function closeCellPalette() {
      if (!cellPalette) return;
      cellPalette.remove();
      cellPalette = null;
      cellBtn.setAttribute('aria-expanded', 'false');
      document.removeEventListener('pointerdown', onCellDocDown, true);
    }
    function onCellDocDown(e) {
      if (!cellBtn.isConnected) { closeCellPalette(); return; }
      if (cellPalette && !cellWrap.contains(e.target)) closeCellPalette();
    }
    function toggleCellPalette() {
      if (cellPalette) { closeCellPalette(); return; }
      if (!lastTd) { ui.toast('先点选一个单元格再换底色'); return; }
      const current = selectedCellBg();
      cellPalette = el('div', { class: 'cell-bg-palette', role: 'listbox', 'aria-label': '单元格底色' });
      for (const entry of [['', '默认']].concat(CELL_BG)) {
        cellPalette.append(el('button', {
          class: 'cell-bg-swatch' + (current === entry[0] ? ' active' : ''),
          type: 'button', title: entry[1], 'aria-label': entry[1], 'data-color': entry[0],
          style: { background: entry[0] || '#ffffff' },
          onclick: function (e) {
            e.stopPropagation();
            if (!lastTd) { closeCellPalette(); return; }
            const r = +lastTd.dataset.r, c = +lastTd.dataset.c;
            if (model.setCellBg(t, r, c, entry[0])) {
              lastTd.style.backgroundColor = entry[0] || '';
              paintCellDot();
              app.save();
              updateMeta();
            }
            closeCellPalette();
          }
        }));
      }
      cellWrap.append(cellPalette);
      cellBtn.setAttribute('aria-expanded', 'true');
      document.addEventListener('pointerdown', onCellDocDown, true);
    }
    paintCellDot();

    const toolbar = el('div', { class: 'toolbar' },
      el('button', { class: 'tool-btn', text: '＋ 行', title: '在底部添加一行', onclick: function () { dimChange(function () { model.addRow(t); }); } }),
      el('button', { class: 'tool-btn', text: '－ 行', title: '删除最后一行', onclick: function () { dimChange(function () { model.removeRow(t); }); } }),
      el('button', { class: 'tool-btn', text: '＋ 列', title: '在右侧添加一列', onclick: function () { dimChange(function () { model.addCol(t); }); } }),
      el('button', { class: 'tool-btn', text: '－ 列', title: '删除最后一列', onclick: function () { dimChange(function () { model.removeCol(t); }); } }),
      cellWrap,
      el('button', { class: 'tool-btn', text: '导出 PDF', title: '生成 PDF 图片，可选择下载', onclick: function () { RS.printers.exportTable(t); } }),
      comp.zoomControls({
        onChange: function (z) {
          zoomValue = z;
          if (tableEl) tableEl.style.zoom = z;
        },
        getFitScale: function () {
          if (!tableEl) return 1;
          tableEl.style.zoom = 1;
          const tw = tableEl.offsetWidth, th = tableEl.offsetHeight;
          const cw = Math.max(0, wrap.clientWidth - 12), ch = Math.max(0, wrap.clientHeight - 12);
          if (!tw || !th || !cw || !ch) return 1;
          return Math.min(cw / tw, ch / th, 1);
        }
      })
    );
    view.append(toolbar);

    const richBar = RS.richtext.toolbar({
      inline: true,
      getEditor: function () { return lastTd; },
      onChange: commitCell
    });
    view.append(el('div', { class: 'rt-toolbar-row' },
      richBar,
      el('span', { class: 'rt-hint', text: '点选单元格文字后设置样式' })
    ));

    view.append(wrap);

    return view;
  };

  // ---------- 流程图编辑器 ----------
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const ARROW_MARKER = '<defs><marker id="fg-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#8fb8b2"/></marker></defs>';

  RS.views.plansFlow = function (app, params) {
    const db = app.db;
    const fc = model.findFlowchart(db, params.id);
    if (!fc) {
      ui.toast('该流程图不存在或已被删除');
      app.back();
      return el('section', { class: 'view' });
    }

    const view = el('section', { class: 'view' });
    const nodeEls = {};
    let selected = null;
    let connectMode = false;
    let connectSource = null;

    const nameInput = el('input', { class: 'title-input', type: 'text', value: fc.name, 'aria-label': '流程图名称' });
    nameInput.addEventListener('input', function () {
      fc.name = nameInput.value;
      model.touch(fc);
      app.save();
    });
    nameInput.addEventListener('blur', function () {
      if (!fc.name.trim()) fc.name = '未命名流程图';
      nameInput.value = fc.name;
      app.save();
    });

    const moreBtn = el('button', {
      class: 'icon-btn', html: ui.ICONS.more, title: '更多操作',
      onclick: function () {
        ui.moreMenu([
          {
            label: '删除流程图', danger: true,
            onClick: async function () {
              const ok = await ui.confirmDialog('删除「' + fc.name + '」？删除后无法恢复。', { danger: true, okText: '删除' });
              if (!ok) return;
              model.deleteFlowchart(db, fc.id);
              app.save();
              app.back();
            }
          }
        ]);
      }
    });

    view.append(el('header', { class: 'view-header' },
      el('button', { class: 'icon-btn back-btn', html: ui.ICONS.back, onclick: function () { app.back(); }, title: '返回' }),
      nameInput,
      el('div', { class: 'header-actions' },
        comp.pinToggle(app, 'plans', 'flowchart', fc.id),
        moreBtn
      )
    ));

    const meta = el('div', { class: 'meta-line', text: '更新于 ' + RS.util.fmtTime(fc.updatedAt) });
    view.append(meta);
    function updateMeta() { meta.textContent = '更新于 ' + RS.util.fmtTime(fc.updatedAt); }

    const selBar = el('div', { class: 'selection-bar', style: { display: 'none' } });

    let nodePalette = null;
    let nodePaletteWrap = null;
    function closeNodePalette() {
      if (!nodePalette) return;
      nodePalette.remove();
      nodePalette = null;
      nodePaletteWrap = null;
      document.removeEventListener('pointerdown', onNodePaletteDoc, true);
    }
    function onNodePaletteDoc(e) {
      if (!nodePalette) return;
      if (nodePaletteWrap && nodePaletteWrap.contains(e.target)) return;
      closeNodePalette();
    }

    function nodeBgControl(n) {
      const dot = el('span', { class: 'cell-bg-dot' + (n.bg ? '' : ' is-blank') });
      if (n.bg) dot.style.background = n.bg;
      const btn = el('button', {
        class: 'soft-btn cell-bg-btn', type: 'button', title: '给选中框换底色', 'aria-expanded': 'false'
      }, dot, el('span', { text: '底色' }));
      const wrapEl = el('div', { class: 'cell-bg-wrap' }, btn);
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        if (nodePalette) { closeNodePalette(); return; }
        nodePalette = el('div', { class: 'cell-bg-palette', role: 'listbox', 'aria-label': '框底色' });
        for (const entry of [['', '默认']].concat(CELL_BG)) {
          nodePalette.append(el('button', {
            class: 'cell-bg-swatch' + (n.bg === entry[0] ? ' active' : ''),
            type: 'button', title: entry[1], 'aria-label': entry[1], 'data-color': entry[0],
            style: { background: entry[0] || '#ffffff' },
            onclick: function (ev) {
              ev.stopPropagation();
              if (model.setNodeBg(fc, n.id, entry[0])) {
                const nodeEl = nodeEls[n.id];
                if (nodeEl) nodeEl.style.background = entry[0] || '';
                app.save();
                updateMeta();
                updateSelBar();
              }
            }
          }));
        }
        wrapEl.append(nodePalette);
        nodePaletteWrap = wrapEl;
        btn.setAttribute('aria-expanded', 'true');
        document.addEventListener('pointerdown', onNodePaletteDoc, true);
      });
      return wrapEl;
    }

    let canvas = null;
    let fitScroll = null;

    const toolbar = el('div', { class: 'toolbar' },
      el('button', { class: 'tool-btn', text: '＋ 框', onclick: function () { addNewNode(); } }),
      el('button', { class: 'tool-btn', text: '导出 PDF', title: '生成 PDF 图片，可选择下载', onclick: function () { RS.printers.exportFlowchart(fc); } }),
      comp.zoomControls({
        onChange: function (z) {
          if (canvas) canvas.style.zoom = z;
        },
        getFitScale: function () {
          if (!fc.nodes.length) return 1;
          let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
          for (const n of fc.nodes) {
            minX = Math.min(minX, n.x); minY = Math.min(minY, n.y);
            maxX = Math.max(maxX, n.x + n.w); maxY = Math.max(maxY, n.y + n.h);
          }
          const w = Math.max(maxX - minX + 80, 200);
          const h = Math.max(maxY - minY + 80, 150);
          const cw = Math.max(0, wrap.clientWidth - 24), ch = Math.max(0, wrap.clientHeight - 24);
          if (!cw || !ch) return 1;
          const z = Math.max(0.3, Math.min(cw / w, ch / h, 1));
          fitScroll = { x: Math.max(0, (minX - 40) * z), y: Math.max(0, (minY - 40) * z) };
          return z;
        },
        afterFit: function () {
          if (fitScroll) {
            wrap.scrollLeft = fitScroll.x;
            wrap.scrollTop = fitScroll.y;
            fitScroll = null;
          }
        }
      })
    );
    view.append(toolbar);

    const hint = el('div', { class: 'hint' });
    function updateHint() {
      hint.textContent = fc.nodes.length
        ? '点击框可选中；拖动框可移动位置；选中后可改文字或拉出箭头。'
        : '点击「＋ 框」添加第一个阶段框，选中框后可连箭头。';
    }
    updateHint();
    view.append(hint);

    const wrap = el('div', { class: 'flow-wrap' });
    canvas = el('div', { class: 'flow-canvas' });
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', 'flow-svg');
    canvas.append(svg);
    wrap.append(canvas);

    view.append(selBar);
    view.append(wrap);

    function drawEdges() {
      svg.innerHTML = ARROW_MARKER;
      for (const e of fc.edges) {
        const a = model.findNode(fc, e.from);
        const b = model.findNode(fc, e.to);
        if (!a || !b) continue;
        const seg = RS.flowgeom.clipSegment(a, b);
        const g = document.createElementNS(SVG_NS, 'g');
        g.setAttribute('class', 'flow-edge' + (selected && selected.type === 'edge' && selected.id === e.id ? ' selected' : ''));
        const hit = document.createElementNS(SVG_NS, 'line');
        hit.setAttribute('x1', seg.x1); hit.setAttribute('y1', seg.y1);
        hit.setAttribute('x2', seg.x2); hit.setAttribute('y2', seg.y2);
        hit.setAttribute('class', 'edge-hit');
        hit.addEventListener('click', function (ev) {
          ev.stopPropagation();
          selected = { type: 'edge', id: e.id };
          applyClasses();
        });
        const line = document.createElementNS(SVG_NS, 'line');
        line.setAttribute('x1', seg.x1); line.setAttribute('y1', seg.y1);
        line.setAttribute('x2', seg.x2); line.setAttribute('y2', seg.y2);
        line.setAttribute('class', 'flow-edge-line');
        line.setAttribute('marker-end', 'url(#fg-arrow)');
        g.append(hit, line);
        if (e.label) {
          const mid = RS.flowgeom.midPoint(seg.x1, seg.y1, seg.x2, seg.y2);
          const lines = e.label.split(/\r?\n/);
          const text = document.createElementNS(SVG_NS, 'text');
          text.setAttribute('x', mid.x);
          text.setAttribute('y', mid.y - 6 - (lines.length - 1) * 7.5);
          text.setAttribute('class', 'flow-edge-label');
          lines.forEach(function (line, i) {
            const span = document.createElementNS(SVG_NS, 'tspan');
            span.setAttribute('x', mid.x);
            span.setAttribute('dy', i === 0 ? 0 : 15);
            span.textContent = line === '' ? ' ' : line;
            text.append(span);
          });
          g.append(text);
        }
        svg.append(g);
      }
    }

    function applyClasses() {
      for (const n of fc.nodes) {
        const nodeEl = nodeEls[n.id];
        if (!nodeEl) continue;
        nodeEl.classList.toggle('selected', !!selected && selected.type === 'node' && selected.id === n.id);
        nodeEl.classList.toggle('connect-src', connectMode && connectSource && connectSource.id === n.id);
        nodeEl.classList.toggle('connect-target', connectMode && (!connectSource || n.id !== connectSource.id));
      }
      drawEdges();
      updateSelBar();
    }

    function measureNode(n) {
      const nodeEl = nodeEls[n.id];
      if (!nodeEl) return;
      nodeEl.style.height = 'auto';
      const h = Math.max(58, Math.ceil(nodeEl.offsetHeight));
      n.h = h;
      nodeEl.style.height = h + 'px';
    }

    function onNodeClick(n) {
      if (connectMode) {
        if (connectSource && n.id === connectSource.id) {
          connectMode = false; connectSource = null;
          applyClasses();
          return;
        }
        const src = connectSource;
        connectMode = false; connectSource = null;
        (async function () {
          const label = await ui.textareaDialog('箭头上的文字（过程 / 方法 / 途径，可留空）', {
            value: '', placeholder: '例如：审批通过后'
          });
          if (label != null) {
            const e = model.addEdge(fc, src.id, n.id, label.trim());
            if (!e) ui.toast('该连线已存在，无法重复添加');
            app.save();
            updateMeta();
          }
          selected = null;
          applyClasses();
        })();
        return;
      }
      selected = { type: 'node', id: n.id };
      applyClasses();
    }

    function buildNodeEl(n) {
      const nodeEl = el('div', { class: 'flow-node', style: { left: n.x + 'px', top: n.y + 'px', width: n.w + 'px' } });
      if (n.bg) nodeEl.style.background = n.bg;
      nodeEl.textContent = n.text;
      nodeEls[n.id] = nodeEl;
      let dragging = false, moved = false;
      let startX = 0, startY = 0, origX = 0, origY = 0;
      nodeEl.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        dragging = true; moved = false;
        startX = e.clientX; startY = e.clientY;
        origX = n.x; origY = n.y;
        try { nodeEl.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
      });
      nodeEl.addEventListener('pointermove', function (e) {
        if (!dragging) return;
        const z = parseFloat(canvas.style.zoom) || 1;
        const dx = (e.clientX - startX) / z, dy = (e.clientY - startY) / z;
        if (!moved && Math.abs(dx) + Math.abs(dy) < 5) return;
        moved = true;
        nodeEl.classList.add('dragging');
        model.moveNode(fc, n.id, origX + dx, origY + dy);
        nodeEl.style.left = n.x + 'px';
        nodeEl.style.top = n.y + 'px';
        drawEdges();
      });
      nodeEl.addEventListener('pointerup', function (e) {
        if (!dragging) return;
        dragging = false;
        nodeEl.classList.remove('dragging');
        try { nodeEl.releasePointerCapture(e.pointerId); } catch (_) { /* ignore */ }
        if (moved) {
          app.save();
          updateMeta();
        } else {
          onNodeClick(n);
        }
      });
      nodeEl.addEventListener('pointercancel', function () {
        dragging = false;
        nodeEl.classList.remove('dragging');
      });
      nodeEl.addEventListener('click', function (e) { e.stopPropagation(); });
      canvas.append(nodeEl);
      measureNode(n);
      return nodeEl;
    }

    function addNewNode() {
      const idx = fc.nodes.length;
      const z = parseFloat(canvas.style.zoom) || 1;
      const x = wrap.scrollLeft / z + 60 + (idx % 6) * 30;
      const y = wrap.scrollTop / z + 60 + (idx % 6) * 26;
      const n = model.addNode(fc, x, y, '新阶段');
      buildNodeEl(n);
      selected = { type: 'node', id: n.id };
      app.save();
      updateMeta();
      updateHint();
      applyClasses();
    }

    async function editNodeText(n) {
      const v = await ui.textareaDialog('编辑框内文字', { value: n.text, placeholder: '写下这个阶段或状态' });
      if (v == null) return;
      model.setNodeText(fc, n.id, v);
      const nodeEl = nodeEls[n.id];
      nodeEl.textContent = v;
      measureNode(n);
      app.save();
      updateMeta();
      drawEdges();
      updateSelBar();
    }

    function removeNode(n) {
      (async function () {
        const ok = await ui.confirmDialog('删除这个框？与它相连的箭头也会一并删除。', { danger: true, okText: '删除' });
        if (!ok) return;
        model.deleteNode(fc, n.id);
        if (nodeEls[n.id]) { nodeEls[n.id].remove(); delete nodeEls[n.id]; }
        selected = null;
        connectMode = false;
        connectSource = null;
        app.save();
        updateMeta();
        updateHint();
        applyClasses();
      })();
    }

    async function editEdgeLabel(e) {
      const v = await ui.textareaDialog('编辑箭头文字', { value: e.label, placeholder: '过程 / 方法 / 途径（可留空）' });
      if (v == null) return;
      model.setEdgeLabel(fc, e.id, v.trim());
      app.save();
      updateMeta();
      drawEdges();
      updateSelBar();
    }

    function removeEdge(e) {
      (async function () {
        const ok = await ui.confirmDialog('删除这条箭头？', { danger: true, okText: '删除' });
        if (!ok) return;
        model.deleteEdge(fc, e.id);
        selected = null;
        app.save();
        updateMeta();
        applyClasses();
      })();
    }

    function updateSelBar() {
      closeNodePalette();
      selBar.innerHTML = '';
      if (!selected) {
        selBar.style.display = 'none';
        return;
      }
      if (selected.type === 'node') {
        const n = model.findNode(fc, selected.id);
        if (!n) { selected = null; updateSelBar(); return; }
        selBar.style.display = 'flex';
        selBar.append(
          el('button', { class: 'soft-btn', text: '改文字', onclick: function () { editNodeText(n); } }),
          nodeBgControl(n),
          el('button', {
            class: 'soft-btn', text: '连箭头',
            onclick: function () {
              connectMode = true;
              connectSource = n;
              selected = null;
              applyClasses();
            }
          }),
          el('button', { class: 'soft-btn danger-text', text: '删除框', onclick: function () { removeNode(n); } }),
          el('span', { class: 'sel-hint', text: '已选中：' + RS.util.snippet(n.text, 12) })
        );
      } else {
        const e = fc.edges.find(function (x) { return x.id === selected.id; });
        if (!e) { selected = null; updateSelBar(); return; }
        selBar.style.display = 'flex';
        selBar.append(
          el('button', { class: 'soft-btn', text: '改文字', onclick: function () { editEdgeLabel(e); } }),
          el('button', { class: 'soft-btn danger-text', text: '删除箭头', onclick: function () { removeEdge(e); } }),
          el('span', { class: 'sel-hint', text: e.label ? '箭头：' + RS.util.snippet(e.label, 12) : '箭头（无文字）' })
        );
      }
    }

    wrap.addEventListener('click', function (e) {
      if (e.target === wrap || e.target === canvas || e.target === svg) {
        selected = null;
        connectMode = false;
        connectSource = null;
        applyClasses();
      }
    });

    for (const n of fc.nodes) buildNodeEl(n);
    applyClasses();

    return view;
  };
})();
