(function () {
  const RS = (window.RS = window.RS || {});
  const uid = RS.util.uid;
  const now = function () { return Date.now(); };

  function touch(doc) { doc.updatedAt = now(); }

  function uniqueName(list, base) {
    const names = new Set(list.map(function (d) { return d.name; }));
    let i = 1;
    while (names.has(base + ' ' + i)) i++;
    return base + ' ' + i;
  }

  // ---------- 便签 ----------
  function setNote(db, text) {
    db.note = typeof text === 'string' ? text : '';
  }

  // ---------- 座右铭 ----------
  function setMotto(db, text) {
    db.motto = typeof text === 'string' ? text.trim() : '';
  }

  // ---------- 计划表 · 表格 ----------
  function createTable(db, rows, cols) {
    rows = rows || 6; cols = cols || 4;
    const t = {
      id: uid(),
      name: uniqueName(db.plans.tables, '表格'),
      cellBg: {},
      cells: Array.from({ length: rows }, function () {
        return Array.from({ length: cols }, function () { return ''; });
      }),
      createdAt: now(), updatedAt: now()
    };
    db.plans.tables.unshift(t);
    return t;
  }

  function findTable(db, id) {
    return db.plans.tables.find(function (x) { return x.id === id; }) || null;
  }

  function deleteTable(db, id) {
    const i = db.plans.tables.findIndex(function (x) { return x.id === id; });
    if (i < 0) return false;
    db.plans.tables.splice(i, 1);
    removePinsFor(db, 'plans', id);
    return true;
  }

  function setCell(t, r, c, v) {
    if (!t.cells[r] || c < 0 || c >= t.cells[r].length) return false;
    t.cells[r][c] = v == null ? '' : String(v);
    touch(t);
    return true;
  }

  function setCellBg(t, r, c, color) {
    if (!t || !t.cells[r] || c < 0 || c >= t.cells[r].length) return false;
    const v = String(color == null ? '' : color).trim();
    if (v && !/^#[0-9a-fA-F]{6}$/.test(v)) return false;
    if (!t.cellBg) t.cellBg = {};
    const key = r + ':' + c;
    if (v) t.cellBg[key] = v.toLowerCase();
    else delete t.cellBg[key];
    touch(t);
    return true;
  }

  function getCellBg(t, r, c) {
    if (!t || !t.cellBg) return '';
    const v = t.cellBg[r + ':' + c];
    return typeof v === 'string' ? v : '';
  }

  function pruneCellBg(t) {
    if (!t || !t.cellBg) return;
    const out = {};
    for (const key of Object.keys(t.cellBg)) {
      const m = key.match(/^(\d+):(\d+)$/);
      if (!m) continue;
      const r = +m[1], c = +m[2];
      if (t.cells[r] && c < t.cells[r].length) out[key] = t.cellBg[key];
    }
    t.cellBg = out;
  }

  function addRow(t) {
    const cols = t.cells.length ? t.cells[0].length : 1;
    t.cells.push(Array.from({ length: cols }, function () { return ''; }));
    touch(t);
  }

  function addCol(t) {
    if (!t.cells.length) t.cells.push([]);
    for (const row of t.cells) row.push('');
    touch(t);
  }

  function removeRow(t) {
    if (t.cells.length <= 1) return false;
    t.cells.pop();
    pruneCellBg(t);
    touch(t);
    return true;
  }

  function removeCol(t) {
    if (!t.cells.length || t.cells[0].length <= 1) return false;
    for (const row of t.cells) row.pop();
    pruneCellBg(t);
    touch(t);
    return true;
  }

  // ---------- 计划表 · 流程图 ----------
  function createFlowchart(db) {
    const f = {
      id: uid(),
      name: uniqueName(db.plans.flowcharts, '流程图'),
      nodes: [], edges: [],
      createdAt: now(), updatedAt: now()
    };
    db.plans.flowcharts.unshift(f);
    return f;
  }

  function findFlowchart(db, id) {
    return db.plans.flowcharts.find(function (x) { return x.id === id; }) || null;
  }

  function deleteFlowchart(db, id) {
    const i = db.plans.flowcharts.findIndex(function (x) { return x.id === id; });
    if (i < 0) return false;
    db.plans.flowcharts.splice(i, 1);
    removePinsFor(db, 'plans', id);
    return true;
  }

  function addNode(fc, x, y, text) {
    const n = {
      id: uid(),
      x: Math.max(0, Math.round(x == null ? 40 : x)),
      y: Math.max(0, Math.round(y == null ? 40 : y)),
      w: 150, h: 58,
      text: text == null ? '新阶段' : String(text),
      bg: ''
    };
    fc.nodes.push(n);
    touch(fc);
    return n;
  }

  function findNode(fc, id) {
    return fc.nodes.find(function (n) { return n.id === id; }) || null;
  }

  function moveNode(fc, id, x, y) {
    const n = findNode(fc, id);
    if (!n) return false;
    n.x = Math.max(0, Math.round(x));
    n.y = Math.max(0, Math.round(y));
    touch(fc);
    return true;
  }

  function setNodeText(fc, id, text) {
    const n = findNode(fc, id);
    if (!n) return false;
    n.text = text == null ? '' : String(text);
    touch(fc);
    return true;
  }

  function setNodeBg(fc, id, color) {
    const n = findNode(fc, id);
    if (!n) return false;
    const v = String(color == null ? '' : color).trim();
    if (v && !/^#[0-9a-fA-F]{6}$/.test(v)) return false;
    n.bg = v ? v.toLowerCase() : '';
    touch(fc);
    return true;
  }

  function getNodeBg(fc, id) {
    const n = findNode(fc, id);
    return n && typeof n.bg === 'string' ? n.bg : '';
  }

  function deleteNode(fc, id) {
    const i = fc.nodes.findIndex(function (n) { return n.id === id; });
    if (i < 0) return false;
    fc.nodes.splice(i, 1);
    fc.edges = fc.edges.filter(function (e) { return e.from !== id && e.to !== id; });
    touch(fc);
    return true;
  }

  function addEdge(fc, from, to, label) {
    if (!from || !to || from === to) return null;
    if (!findNode(fc, from) || !findNode(fc, to)) return null;
    const dup = fc.edges.some(function (e) { return e.from === from && e.to === to; });
    if (dup) return null;
    const e = { id: uid(), from: from, to: to, label: label == null ? '' : String(label) };
    fc.edges.push(e);
    touch(fc);
    return e;
  }

  function setEdgeLabel(fc, id, label) {
    const e = fc.edges.find(function (x) { return x.id === id; });
    if (!e) return false;
    e.label = label == null ? '' : String(label);
    touch(fc);
    return true;
  }

  function deleteEdge(fc, id) {
    const i = fc.edges.findIndex(function (e) { return e.id === id; });
    if (i < 0) return false;
    fc.edges.splice(i, 1);
    touch(fc);
    return true;
  }

  // ---------- 通用文档改名 ----------
  function renameDoc(doc, name) {
    const t = String(name == null ? '' : name).trim();
    if (t) doc.name = t;
    touch(doc);
  }

  // ---------- 列表排序 ----------
  function reorderByIds(list, ids) {
    if (!Array.isArray(list) || !Array.isArray(ids)) return false;
    const byId = new Map(list.map(function (d) { return [d.id, d]; }));
    const out = [];
    const used = new Set();
    for (const id of ids) {
      const d = byId.get(id);
      if (d && !used.has(id)) { out.push(d); used.add(id); }
    }
    for (const d of list) if (!used.has(d.id)) out.push(d);
    if (out.length !== list.length) return false;
    list.splice.apply(list, [0, list.length].concat(out));
    return true;
  }

  function pinKey(p) {
    return p ? p.area + '|' + p.kind + '|' + p.docId : '';
  }

  function reorderPins(db, keys) {
    if (!db || !Array.isArray(db.pins) || !Array.isArray(keys)) return false;
    const byKey = new Map(db.pins.map(function (p) { return [pinKey(p), p]; }));
    const out = [];
    const used = new Set();
    for (const k of keys) {
      const p = byKey.get(k);
      if (p && !used.has(k)) { out.push(p); used.add(k); }
    }
    for (const p of db.pins) {
      const k = pinKey(p);
      if (!used.has(k)) { out.push(p); used.add(k); }
    }
    if (out.length !== db.pins.length) return false;
    db.pins.splice.apply(db.pins, [0, db.pins.length].concat(out));
    return true;
  }

  // ---------- 区内置顶（小置顶） ----------
  function setAreaPin(doc, on) {
    if (!doc) return false;
    doc.areaPinned = !!on;
    touch(doc);
    return true;
  }

  // 稳定排序：区内置顶的文档排在最前，其余保持原相对顺序
  function areaSorted(list) {
    return list.slice().sort(function (a, b) {
      return (b.areaPinned ? 1 : 0) - (a.areaPinned ? 1 : 0);
    });
  }

  // ---------- 收藏夹 ----------
  function getFavNode(db, id) {
    return db.favorites.nodes[id] || null;
  }

  function favChildren(db, id) {
    const n = getFavNode(db, id);
    if (!n || n.type !== 'collection') return [];
    return n.children.map(function (cid) { return db.favorites.nodes[cid]; }).filter(Boolean);
  }

  function createCollection(db, parentId, name) {
    const parent = getFavNode(db, parentId);
    if (!parent || parent.type !== 'collection') return null;
    const node = {
      id: uid(), type: 'collection', name: String(name || '').trim() || uniqueName(favChildren(db, parentId), '收藏夹'),
      parentId: parentId, children: [],
      createdAt: now(), updatedAt: now()
    };
    db.favorites.nodes[node.id] = node;
    parent.children.push(node.id);
    touch(parent);
    return node;
  }

  function createItem(db, parentId, name) {
    const parent = getFavNode(db, parentId);
    if (!parent || parent.type !== 'collection') return null;
    const node = {
      id: uid(), type: 'item', name: String(name || '').trim() || uniqueName(favChildren(db, parentId), '新收藏'),
      parentId: parentId, topic: '', attachments: [],
      createdAt: now(), updatedAt: now()
    };
    db.favorites.nodes[node.id] = node;
    parent.children.push(node.id);
    touch(parent);
    return node;
  }

  function renameFavNode(db, id, name) {
    const n = getFavNode(db, id);
    if (!n) return false;
    renameDoc(n, name);
    return true;
  }

  function favPath(db, id) {
    const path = [];
    const seen = new Set();
    let cur = getFavNode(db, id);
    while (cur && !seen.has(cur.id)) {
      path.unshift(cur);
      seen.add(cur.id);
      cur = cur.parentId ? getFavNode(db, cur.parentId) : null;
    }
    return path.length ? path : [];
  }

  function deleteFavNode(db, id) {
    if (id === db.favorites.rootId) return false;
    const node = getFavNode(db, id);
    if (!node) return false;
    const toDelete = [];
    (function collect(nid) {
      const n = db.favorites.nodes[nid];
      if (!n) return;
      toDelete.push(nid);
      if (n.type === 'collection') n.children.forEach(collect);
    })(id);
    const parent = node.parentId ? getFavNode(db, node.parentId) : null;
    if (parent && parent.type === 'collection') {
      parent.children = parent.children.filter(function (c) { return c !== id; });
      touch(parent);
    }
    for (const did of toDelete) {
      delete db.favorites.nodes[did];
      removePinsFor(db, 'favorites', did);
    }
    return true;
  }

  function canMoveFavNode(db, id, newParentId) {
    if (id === db.favorites.rootId) return false;
    const node = getFavNode(db, id);
    const target = getFavNode(db, newParentId);
    if (!node || !target || target.type !== 'collection') return false;
    if (node.parentId === newParentId) return false;
    let cur = target;
    const seen = new Set();
    while (cur && !seen.has(cur.id)) {
      if (cur.id === id) return false;
      seen.add(cur.id);
      cur = cur.parentId ? getFavNode(db, cur.parentId) : null;
    }
    return true;
  }

  function moveFavNode(db, id, newParentId) {
    if (!canMoveFavNode(db, id, newParentId)) return false;
    const node = getFavNode(db, id);
    const oldParent = node.parentId ? getFavNode(db, node.parentId) : null;
    const target = getFavNode(db, newParentId);
    if (oldParent && oldParent.type === 'collection') {
      oldParent.children = oldParent.children.filter(function (c) { return c !== id; });
      touch(oldParent);
    }
    target.children.push(id);
    node.parentId = newParentId;
    touch(node);
    touch(target);
    return true;
  }

  // ---------- 附件 ----------
  function addAttachment(doc, att) {
    if (!doc || !Array.isArray(doc.attachments) || !att) return null;
    if (att.type === 'image') {
      if (!att.dataUrl) return null;
      const a = { id: uid(), type: 'image', dataUrl: att.dataUrl, fileName: att.fileName || '图片' };
      doc.attachments.push(a); touch(doc);
      return a;
    }
    if (att.type === 'link') {
      if (!att.url) return null;
      const a = { id: uid(), type: 'link', url: att.url, label: att.label || att.url };
      doc.attachments.push(a); touch(doc);
      return a;
    }
    return null;
  }

  function removeAttachment(doc, attId) {
    if (!doc || !Array.isArray(doc.attachments)) return false;
    const i = doc.attachments.findIndex(function (a) { return a.id === attId; });
    if (i < 0) return false;
    doc.attachments.splice(i, 1);
    touch(doc);
    return true;
  }

  function renameAttachment(doc, attId, name) {
    if (!doc || !Array.isArray(doc.attachments)) return false;
    const a = doc.attachments.find(function (x) { return x.id === attId; });
    if (!a || a.type !== 'image') return false;
    const t = String(name == null ? '' : name).trim();
    if (!t) return false;
    a.fileName = t;
    touch(doc);
    return true;
  }

  // ---------- 省记本 ----------
  function createLesson(db) {
    const doc = { id: uid(), name: uniqueName(db.study.lessons, '吃一堑'), topic: '', attachments: [], createdAt: now(), updatedAt: now() };
    db.study.lessons.unshift(doc);
    return doc;
  }

  function findLesson(db, id) {
    return db.study.lessons.find(function (d) { return d.id === id; }) || null;
  }

  function deleteLesson(db, id) {
    const i = db.study.lessons.findIndex(function (d) { return d.id === id; });
    if (i < 0) return false;
    db.study.lessons.splice(i, 1);
    removePinsFor(db, 'study', id);
    return true;
  }

  function createQa(db) {
    const doc = { id: uid(), name: uniqueName(db.study.qas, '惑与解'), question: '', answer: '', attachments: [], createdAt: now(), updatedAt: now() };
    db.study.qas.unshift(doc);
    return doc;
  }

  function findQa(db, id) {
    return db.study.qas.find(function (d) { return d.id === id; }) || null;
  }

  function deleteQa(db, id) {
    const i = db.study.qas.findIndex(function (d) { return d.id === id; });
    if (i < 0) return false;
    db.study.qas.splice(i, 1);
    removePinsFor(db, 'study', id);
    return true;
  }

  // ---------- 感悟集 ----------
  function createFeeling(db) {
    const doc = { id: uid(), name: uniqueName(db.feelings, '感悟集'), topic: '', attachments: [], createdAt: now(), updatedAt: now() };
    db.feelings.unshift(doc);
    return doc;
  }

  function findFeeling(db, id) {
    return db.feelings.find(function (d) { return d.id === id; }) || null;
  }

  function deleteFeeling(db, id) {
    const i = db.feelings.findIndex(function (d) { return d.id === id; });
    if (i < 0) return false;
    db.feelings.splice(i, 1);
    removePinsFor(db, 'feelings', id);
    return true;
  }

  // ---------- 置顶 ----------
  const AREA_LABELS = { plans: '计划表', favorites: '收藏夹', study: '省记本', feelings: '感悟集' };
  const TYPE_LABELS = {
    table: '表格', flowchart: '流程图',
    collection: '收藏夹', item: '收藏',
    lesson: '吃一堑', qa: '惑与解',
    feeling: '感悟集'
  };
  const AREA_KINDS = {
    plans: ['table', 'flowchart'],
    favorites: ['node'],
    study: ['lesson', 'qa'],
    feelings: ['feeling']
  };

  function pinDoc(db, area, kind, docId) {
    if (!AREA_KINDS[area] || AREA_KINDS[area].indexOf(kind) < 0) return false;
    if (!docId) return false;
    const exists = db.pins.some(function (p) { return p.area === area && p.kind === kind && p.docId === docId; });
    if (exists) return false;
    db.pins.push({ area: area, kind: kind, docId: docId, createdAt: now() });
    return true;
  }

  function unpinDoc(db, area, kind, docId) {
    const i = db.pins.findIndex(function (p) { return p.area === area && p.kind === kind && p.docId === docId; });
    if (i < 0) return false;
    db.pins.splice(i, 1);
    return true;
  }

  function isPinned(db, area, kind, docId) {
    return db.pins.some(function (p) { return p.area === area && p.kind === kind && p.docId === docId; });
  }

  function removePinsFor(db, area, docId) {
    const before = db.pins.length;
    db.pins = db.pins.filter(function (p) { return !(p.area === area && p.docId === docId); });
    return before - db.pins.length;
  }

  function resolvePin(db, pin) {
    if (!pin) return null;
    if (pin.area === 'plans') {
      const doc = pin.kind === 'table' ? findTable(db, pin.docId) : pin.kind === 'flowchart' ? findFlowchart(db, pin.docId) : null;
      const typeKey = pin.kind === 'table' ? 'table' : pin.kind === 'flowchart' ? 'flowchart' : '';
      return doc && typeKey ? { title: doc.name, areaLabel: AREA_LABELS.plans, typeKey: typeKey, typeLabel: TYPE_LABELS[typeKey] } : null;
    }
    if (pin.area === 'favorites' && pin.kind === 'node') {
      const n = getFavNode(db, pin.docId);
      if (!n) return null;
      const typeKey = n.type === 'collection' ? 'collection' : 'item';
      return { title: n.name, areaLabel: AREA_LABELS.favorites, typeKey: typeKey, typeLabel: TYPE_LABELS[typeKey] };
    }
    if (pin.area === 'study') {
      const doc = pin.kind === 'lesson' ? findLesson(db, pin.docId) : pin.kind === 'qa' ? findQa(db, pin.docId) : null;
      const typeKey = pin.kind === 'lesson' ? 'lesson' : pin.kind === 'qa' ? 'qa' : '';
      return doc && typeKey ? { title: doc.name, areaLabel: AREA_LABELS.study, typeKey: typeKey, typeLabel: TYPE_LABELS[typeKey] } : null;
    }
    if (pin.area === 'feelings' && pin.kind === 'feeling') {
      const doc = findFeeling(db, pin.docId);
      return doc ? { title: doc.name, areaLabel: AREA_LABELS.feelings, typeKey: 'feeling', typeLabel: TYPE_LABELS.feeling } : null;
    }
    return null;
  }

  function resolvedPins(db) {
    const out = [];
    for (const p of db.pins) {
      const r = resolvePin(db, p);
      if (r) out.push({ pin: p, title: r.title, areaLabel: r.areaLabel, typeKey: r.typeKey, typeLabel: r.typeLabel });
    }
    return out;
  }

  function cleanupPins(db) {
    const before = db.pins.length;
    db.pins = db.pins.filter(function (p) { return !!resolvePin(db, p); });
    return before - db.pins.length;
  }

  RS.model = {
    AREA_LABELS: AREA_LABELS,
    TYPE_LABELS: TYPE_LABELS,
    touch: touch,
    setNote: setNote,
    setMotto: setMotto,
    reorderByIds: reorderByIds,
    pinKey: pinKey, reorderPins: reorderPins,
    createTable: createTable, findTable: findTable, deleteTable: deleteTable,
    setCell: setCell, addRow: addRow, addCol: addCol, removeRow: removeRow, removeCol: removeCol,
    setCellBg: setCellBg, getCellBg: getCellBg,
    createFlowchart: createFlowchart, findFlowchart: findFlowchart, deleteFlowchart: deleteFlowchart,
    addNode: addNode, findNode: findNode, moveNode: moveNode, setNodeText: setNodeText, setNodeBg: setNodeBg, getNodeBg: getNodeBg, deleteNode: deleteNode,
    addEdge: addEdge, setEdgeLabel: setEdgeLabel, deleteEdge: deleteEdge,
    renameDoc: renameDoc, suggestName: uniqueName,
    setAreaPin: setAreaPin, areaSorted: areaSorted,
    getFavNode: getFavNode, favChildren: favChildren, createCollection: createCollection, createItem: createItem,
    renameFavNode: renameFavNode, favPath: favPath, deleteFavNode: deleteFavNode,
    canMoveFavNode: canMoveFavNode, moveFavNode: moveFavNode,
    addAttachment: addAttachment, removeAttachment: removeAttachment, renameAttachment: renameAttachment,
    createLesson: createLesson, findLesson: findLesson, deleteLesson: deleteLesson,
    createQa: createQa, findQa: findQa, deleteQa: deleteQa,
    createFeeling: createFeeling, findFeeling: findFeeling, deleteFeeling: deleteFeeling,
    pinDoc: pinDoc, unpinDoc: unpinDoc, isPinned: isPinned, removePinsFor: removePinsFor,
    resolvePin: resolvePin, resolvedPins: resolvedPins, cleanupPins: cleanupPins
  };
})();
