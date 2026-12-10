// 区内置顶（小置顶）：模型、排序与存储测试
const M20 = RS.model;
const S20 = RS.storage;

function freshDb20() { return S20.makeDefaultDb(); }

test('区内置顶：默认关闭，开启与关闭可切换并刷新更新时间', function () {
  const db = freshDb20();
  const t = M20.createTable(db);
  assert.notOk(t.areaPinned, '新建文档默认不在区内置顶');
  const before = t.updatedAt;
  assert.ok(M20.setAreaPin(t, true));
  assert.ok(t.areaPinned);
  assert.ok(t.updatedAt >= before);
  M20.setAreaPin(t, false);
  assert.notOk(t.areaPinned);
});

test('区内置顶：areaSorted 置顶项排最前，其余保持原相对顺序', function () {
  const db = freshDb20();
  const a = M20.createLesson(db);
  const b = M20.createLesson(db);
  const c = M20.createLesson(db);
  M20.setAreaPin(b, true);
  assert.deep(M20.areaSorted([a, b, c]).map(function (d) { return d.id; }), [b.id, a.id, c.id]);
  M20.setAreaPin(b, false);
  M20.setAreaPin(c, true);
  assert.deep(M20.areaSorted([a, b, c]).map(function (d) { return d.id; }), [c.id, a.id, b.id]);
});

test('区内置顶：normalizeDb 保留合法标记并忽略非法值', function () {
  const raw = {
    plans: {
      tables: [{ id: 't1', name: '表', cells: [['x']], areaPinned: true }],
      flowcharts: [{ id: 'f1', name: '图', nodes: [], edges: [], areaPinned: 'yes' }]
    },
    favorites: {
      rootId: 'root',
      nodes: {
        root: { id: 'root', type: 'collection', name: '收藏夹', parentId: null, children: ['c1', 'i1'] },
        c1: { id: 'c1', type: 'collection', name: '子夹', parentId: 'root', children: [], areaPinned: true },
        i1: { id: 'i1', type: 'item', name: '条目', parentId: 'root', topic: '', areaPinned: 1 }
      }
    },
    study: { lessons: [{ id: 'l1', name: '吃一堑', topic: '', areaPinned: true }], qas: [] },
    feelings: [{ id: 'g1', name: '闻道录', topic: '', areaPinned: true }]
  };
  const db = S20.normalizeDb(raw);
  assert.ok(db.plans.tables[0].areaPinned);
  assert.notOk(db.plans.flowcharts[0].areaPinned, '非布尔真值不被采纳');
  assert.ok(db.favorites.nodes.c1.areaPinned);
  assert.notOk(db.favorites.nodes.i1.areaPinned);
  assert.notOk(db.favorites.nodes.root.areaPinned, '根收藏夹不允许区内置顶');
  assert.ok(db.study.lessons[0].areaPinned);
  assert.ok(db.feelings[0].areaPinned);
});

test('区内置顶：备份/存储往返后标记保留', async function () {
  const db = freshDb20();
  const f = M20.createFeeling(db);
  M20.setAreaPin(f, true);
  const backend = S20.createMemoryBackend();
  await backend.save(JSON.stringify(db));
  const re = (await S20.loadDb(backend)).db;
  assert.ok(re.feelings[0].areaPinned);
});
