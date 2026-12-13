// 阶段1：存储层测试
const S = RS.storage;

test('makeDefaultDb 返回完整默认结构', function () {
  const db = S.makeDefaultDb();
  assert.equal(db.version, 1);
  assert.equal(db.note, '');
  assert.ok(Array.isArray(db.pins));
  assert.ok(Array.isArray(db.plans.tables));
  assert.ok(Array.isArray(db.plans.flowcharts));
  assert.ok(db.favorites.nodes.root, '必须存在根收藏夹');
  assert.equal(db.favorites.nodes.root.type, 'collection');
  assert.ok(Array.isArray(db.study.lessons));
  assert.ok(Array.isArray(db.study.qas));
  assert.ok(Array.isArray(db.feelings));
});

test('normalizeDb(null/垃圾输入) 回退为默认结构', function () {
  for (const bad of [null, undefined, 42, 'x', [], true]) {
    const db = S.normalizeDb(bad);
    assert.equal(db.note, '');
    assert.ok(db.favorites.nodes.root);
    assert.deep(db.pins, []);
  }
});

test('normalizeDb 合并便签与置顶，过滤非法与重复置顶', function () {
  const db = S.normalizeDb({
    note: '今天要完成报告',
    pins: [
      { area: 'plans', kind: 'table', docId: 't1' },
      { area: 'plans', kind: 'table', docId: 't1' },
      { area: '', kind: 'x', docId: 'y' },
      { bad: true },
      { area: 'study', kind: 'lesson', docId: 'l1' }
    ]
  });
  assert.equal(db.note, '今天要完成报告');
  assert.equal(db.pins.length, 2, '重复置顶应被去重，非法项应被过滤');
  assert.equal(db.pins[0].area, 'plans');
  assert.equal(db.pins[1].docId, 'l1');
});

test('normalizeDb 修复收藏夹：悬空子节点挂回根、清理幽灵引用', function () {
  const db = S.normalizeDb({
    favorites: {
      nodes: {
        root: { id: 'root', type: 'collection', name: '收藏夹', parentId: null, children: ['c1', 'ghost'] },
        c1: { id: 'c1', type: 'collection', name: '子夹', parentId: 'root', children: [] },
        orphan: { id: 'orphan', type: 'item', name: '孤儿', parentId: 'not-exist', topic: 'hi' }
      }
    }
  });
  const nodes = db.favorites.nodes;
  assert.ok(!nodes.ghost, '幽灵子引用应被清理');
  assert.ok(nodes.orphan, '孤儿节点应保留');
  assert.equal(nodes.orphan.parentId, 'root', '孤儿应挂回根');
  assert.ok(nodes.root.children.indexOf('orphan') >= 0);
  assert.equal(nodes.c1.parentId, 'root');
});

test('normalizeDb 修复非矩形表格并保留内容', function () {
  const db = S.normalizeDb({
    plans: {
      tables: [{
        id: 'tb1', name: '行程',
        cells: [['a'], ['b', 'c', 'd'], []]
      }]
    }
  });
  const t = db.plans.tables[0];
  assert.equal(t.cells.length, 3, '行数保留');
  assert.equal(t.cells[0].length, 3, '列数取最大并补齐');
  assert.deep(t.cells[0], ['a', '', '']);
  assert.deep(t.cells[1], ['b', 'c', 'd']);
  assert.deep(t.cells[2], ['', '', '']);
});

test('normalizeDb 修复流程图：丢弃悬空箭头、自环与重复箭头', function () {
  const db = S.normalizeDb({
    plans: {
      flowcharts: [{
        id: 'f1', name: '流程',
        nodes: [{ id: 'a', x: 0, y: 0, text: '开始' }, { id: 'b', x: 200, y: 0, text: '结束' }],
        edges: [
          { from: 'a', to: 'b', label: '走' },
          { from: 'a', to: 'b', label: '重复' },
          { from: 'a', to: 'ghost' },
          { from: 'a', to: 'a' }
        ]
      }]
    }
  });
  const f = db.plans.flowcharts[0];
  assert.equal(f.nodes.length, 2);
  assert.equal(f.edges.length, 1);
  assert.equal(f.edges[0].label, '走');
});

test('内存后端：保存后可原样读回', async function () {
  const backend = S.createMemoryBackend();
  const db = S.makeDefaultDb();
  db.note = '持久化测试';
  await backend.save(JSON.stringify(db));
  const loaded = await S.loadDb(backend);
  assert.equal(loaded.corrupted, false);
  assert.equal(loaded.db.note, '持久化测试');
});

test('loadDb：损坏的 JSON 标记 corrupted 并回退默认', async function () {
  const backend = S.createMemoryBackend('{ 这不是合法 JSON !!!');
  const loaded = await S.loadDb(backend);
  assert.equal(loaded.corrupted, true);
  assert.equal(loaded.db.note, '');
  assert.ok(loaded.db.favorites.nodes.root);
});

test('autoSaver：防抖合并写盘，flush 落最后状态', async function () {
  const backend = S.createMemoryBackend();
  const saver = S.createAutoSaver(backend, { delay: 20, mirror: false });
  const db = S.makeDefaultDb();
  saver.schedule(db);
  db.note = '第一次';
  saver.schedule(db);
  db.note = '第二次';
  saver.schedule(db);
  await new Promise(function (r) { setTimeout(r, 60); });
  const loaded = await S.loadDb(backend);
  assert.equal(loaded.db.note, '第二次');
});

test('autoSaver：写盘失败时保留待写数据并触发错误回调', async function () {
  const failing = {
    kind: 'failing',
    load: function () { return Promise.resolve(null); },
    save: function () { return Promise.reject(new Error('空间不足')); }
  };
  const saver = S.createAutoSaver(failing, { delay: 10, mirror: false });
  let errMsg = '';
  saver.setErrorHandler(function (e) { errMsg = e.message; });
  saver.schedule(S.makeDefaultDb());
  await saver.flush();
  assert.equal(errMsg, '空间不足');
  assert.ok(saver.hasPending(), '失败后应保留待写数据以便重试');
});

test('autoSaver：flush(当前数据) 在没有待写内容时也会强制保存（导入场景回归）', async function () {
  const backend = S.createMemoryBackend();
  const saver = S.createAutoSaver(backend, { delay: 10, mirror: false });
  const db = S.makeDefaultDb();
  db.note = '保存一次';
  saver.schedule(db);
  await saver.flush();
  db.note = '导入后直接改内存再强制保存';
  db.pins = [];
  await saver.flush(db);
  const loaded = await S.loadDb(backend);
  assert.equal(loaded.db.note, '导入后直接改内存再强制保存');
});

test('autoSaver：flush(当前数据) 修复 pagehide 兜底保存', async function () {
  const backend = S.createMemoryBackend();
  const saver = S.createAutoSaver(backend, { delay: 5000, mirror: false });
  const db = S.makeDefaultDb();
  db.note = '页面关闭前的最后输入';
  await saver.flush(db);
  const loaded = await S.loadDb(backend);
  assert.equal(loaded.db.note, '页面关闭前的最后输入');
  assert.equal(saver.hasPending(), false, 'flush 后无残留待写');
});

test('localStorage 后端：若可用则读写一致（Windows 浏览器 file:// 场景）', async function () {
  if (typeof localStorage === 'undefined') return;
  const key = '__rsdg_test_' + Date.now();
  let backend;
  try {
    backend = S.createLocalStorageBackend(key);
    const db = S.makeDefaultDb();
    db.note = 'localStorage 测试';
    await backend.save(JSON.stringify(db));
    const loaded = await S.loadDb(backend);
    assert.equal(loaded.db.note, 'localStorage 测试');
  } finally {
    try { localStorage.removeItem(key); } catch (e) { /* ignore */ }
  }
});

test('数据契约：normalizeDb 幂等（规范化结果再规范化不变）', function () {
  const raw = {
    note: '<b>便签</b>',
    motto: '座右铭',
    pins: [{ area: 'plans', kind: 'table', docId: 't1', createdAt: 100 }],
    plans: {
      tables: [{ id: 't1', name: '表', cells: [['a', 'b'], ['c']], cellBg: { '0:1': '#AABBCC', '9:9': '#112233' } }],
      flowcharts: [{ id: 'f1', name: '图', nodes: [{ id: 'n1', x: 1, y: 2, text: '框', bg: '#aabbcc' }], edges: [] }]
    },
    favorites: { rootId: 'root', nodes: { root: { id: 'root', type: 'collection', name: '收藏夹', parentId: null, children: [] } } },
    study: { lessons: [{ id: 'l1', topic: '教训' }], qas: [{ id: 'q1', question: '问', answer: '答' }] },
    feelings: [{ id: 'g1', topic: '感悟' }]
  };
  const once = S.normalizeDb(raw);
  const twice = S.normalizeDb(JSON.parse(JSON.stringify(once)));
  assert.deep(twice, once, '二次规范化必须与一次完全一致');
});

test('数据契约：旧数据无版本号或版本号非法时统一盖当前版本戳', function () {
  for (const v of [undefined, null, 'x', {}, NaN]) {
    const raw = { note: '旧数据' };
    if (v !== undefined) raw.version = v;
    const db = S.normalizeDb(raw);
    assert.equal(db.version, S.VERSION);
    assert.equal(db.note, '旧数据');
  }
});
