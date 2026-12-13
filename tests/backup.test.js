// 阶段8：备份导出/导入与置顶联动测试
const M8 = RS.model;
const S8 = RS.storage;
const B8 = RS.backup;

function freshDb8() { return S8.makeDefaultDb(); }

test('备份：makeBackupJson 外层结构与内容正确', function () {
  const db = freshDb8();
  M8.setNote(db, '今天的便签');
  const text = B8.makeBackupJson(db);
  const obj = JSON.parse(text);
  assert.equal(obj.app, '我要记点事');
  assert.equal(obj.version, S8.VERSION);
  assert.ok(!isNaN(Date.parse(obj.exportedAt)), 'exportedAt 应为有效时间');
  assert.deep(obj.db, db);
});

test('备份：文件名格式为 我要记点事备份-YYYYMMDD-HHMM.json', function () {
  const d = new Date(2026, 0, 5, 9, 7, 0);
  assert.equal(B8.backupFilename(d), '我要记点事备份-20260105-0907.json');
});

test('备份：完整场景导出导入往返后数据一致', function () {
  const db = freshDb8();
  M8.setNote(db, '提醒：周五交报告');
  const t = M8.createTable(db);
  M8.setCell(t, 0, 0, '目标');
  const fc = M8.createFlowchart(db);
  const n1 = M8.addNode(fc, 40, 40, '开始');
  const n2 = M8.addNode(fc, 400, 40, '结束');
  M8.addEdge(fc, n1.id, n2.id, '推进');
  const col = M8.createCollection(db, 'root', '资料');
  const item = M8.createItem(db, col.id, '条目甲');
  item.topic = '收藏主题';
  M8.addAttachment(item, { type: 'link', url: 'https://example.com', label: '站点' });
  const les = M8.createLesson(db);
  les.topic = '教训内容';
  const qa = M8.createQa(db);
  qa.question = '问？';
  qa.answer = '答。';
  const feel = M8.createFeeling(db);
  feel.topic = '感言';
  M8.pinDoc(db, 'plans', 'table', t.id);
  M8.pinDoc(db, 'favorites', 'node', item.id);
  M8.pinDoc(db, 'study', 'qa', qa.id);
  M8.pinDoc(db, 'feelings', 'feeling', feel.id);

  const parsed = B8.parseBackup(B8.makeBackupJson(db));
  assert.ok(parsed.ok);
  const db2 = parsed.db;
  assert.equal(db2.note, '提醒：周五交报告');
  assert.equal(db2.plans.tables.length, 1);
  assert.equal(db2.plans.tables[0].cells[0][0], '目标');
  assert.equal(db2.plans.flowcharts.length, 1);
  assert.equal(db2.plans.flowcharts[0].nodes.length, 2);
  assert.equal(db2.plans.flowcharts[0].edges.length, 1);
  assert.equal(db2.plans.flowcharts[0].edges[0].label, '推进');
  assert.equal(db2.favorites.nodes[item.id].topic, '收藏主题');
  assert.equal(db2.favorites.nodes[item.id].attachments[0].label, '站点');
  assert.equal(db2.study.lessons[0].topic, '教训内容');
  assert.equal(db2.study.qas[0].question, '问？');
  assert.equal(db2.feelings[0].topic, '感言');
  assert.equal(db2.pins.length, 4, '四类置顶全部保留');
  const titles = M8.resolvedPins(db2).map(function (r) { return r.title; });
  assert.equal(titles.length, 4, '导入后所有置顶均可解析');
});

test('备份：import（覆盖式）替换当前数据后旧数据不再存在', function () {
  const cur = freshDb8();
  M8.createTable(cur);
  M8.setNote(cur, '旧数据');
  const incoming = B8.parseBackup(B8.makeBackupJson((function () {
    const d = freshDb8();
    M8.setNote(d, '新数据');
    return d;
  })())).db;
  for (const k of Object.keys(cur)) delete cur[k];
  Object.assign(cur, incoming);
  assert.equal(cur.note, '新数据');
  assert.equal(cur.plans.tables.length, 0, '旧表格应被覆盖清除');
});

test('备份：拒绝无效 JSON 文本', function () {
  const r = B8.parseBackup('not json at all{');
  assert.notOk(r.ok);
  assert.ok(r.error.indexOf('JSON') >= 0);
});

test('备份：拒绝数组 / 基本类型 / null', function () {
  assert.notOk(B8.parseBackup('[1,2,3]').ok);
  assert.notOk(B8.parseBackup('"hello"').ok);
  assert.notOk(B8.parseBackup('42').ok);
  assert.notOk(B8.parseBackup('null').ok);
});

test('备份：拒绝无法识别的对象', function () {
  const r = B8.parseBackup('{"foo":1,"bar":2}');
  assert.notOk(r.ok);
  assert.ok(r.error.indexOf('无法识别') >= 0);
});

test('备份：接受裸数据库对象（无外层包装）', function () {
  const r = B8.parseBackup(JSON.stringify({ note: '裸数据', pins: [] }));
  assert.ok(r.ok);
  assert.equal(r.db.note, '裸数据');
});

test('备份：导入时对损坏数据自动修复', function () {
  const r = B8.parseBackup(JSON.stringify({
    db: {
      plans: { tables: 'bad', flowcharts: [null, 7] },
      favorites: { rootId: 'root', nodes: { root: { id: 'root', type: 'collection', name: '收藏夹', parentId: null, children: ['ghost'] } } },
      note: 123
    }
  }));
  assert.ok(r.ok);
  assert.deep(r.db.plans.tables, []);
  assert.deep(r.db.plans.flowcharts, []);
  assert.equal(r.db.note, '');
  assert.deep(r.db.favorites.nodes.root.children, [], '幽灵子项被清理');
});

test('置顶：四区各类型置顶的解析目标正确', function () {
  const db = freshDb8();
  const t = M8.createTable(db);
  const fc = M8.createFlowchart(db);
  const item = M8.createItem(db, 'root', '收藏甲');
  const les = M8.createLesson(db);
  const qa = M8.createQa(db);
  const fe = M8.createFeeling(db);
  M8.pinDoc(db, 'plans', 'table', t.id);
  M8.pinDoc(db, 'plans', 'flowchart', fc.id);
  M8.pinDoc(db, 'favorites', 'node', item.id);
  M8.pinDoc(db, 'study', 'lesson', les.id);
  M8.pinDoc(db, 'study', 'qa', qa.id);
  M8.pinDoc(db, 'feelings', 'feeling', fe.id);
  const r = M8.resolvedPins(db);
  assert.equal(r.length, 6);
  const kinds = r.map(function (x) { return x.pin.area + '/' + x.pin.kind; });
  assert.deep(kinds.sort(), [
    'favorites/node', 'feelings/feeling', 'plans/flowchart',
    'plans/table', 'study/lesson', 'study/qa'
  ]);
  for (const x of r) assert.ok(x.title && x.areaLabel, '每条置顶都有标题和区名');
});

test('置顶：非法区或类型被拒绝，重复置顶去重', function () {
  const db = freshDb8();
  const t = M8.createTable(db);
  assert.notOk(M8.pinDoc(db, 'plans', 'lesson', t.id), '计划表下不允许 lesson');
  assert.notOk(M8.pinDoc(db, 'unknown', 'table', t.id));
  assert.notOk(M8.pinDoc(db, 'plans', 'table', ''), '空 id 拒绝');
  assert.ok(M8.pinDoc(db, 'plans', 'table', t.id));
  assert.notOk(M8.pinDoc(db, 'plans', 'table', t.id), '重复置顶拒绝');
  assert.equal(db.pins.length, 1);
});

test('数据契约：旧备份无外层版本号仍可导入并补当前版本戳', function () {
  const r = B8.parseBackup(JSON.stringify({ app: '我要记点事', db: { note: '旧备份', pins: [] } }));
  assert.ok(r.ok);
  assert.equal(r.db.note, '旧备份');
  assert.equal(r.db.version, S8.VERSION);
});

test('数据契约：更高版本备份被拒绝且提示升级（外层与裸数据两种形态）', function () {
  const future = S8.VERSION + 1;
  const r1 = B8.parseBackup(JSON.stringify({ app: '我要记点事', version: future, db: { note: '未来', pins: [] } }));
  assert.notOk(r1.ok);
  assert.ok(r1.error.indexOf('更新版本') >= 0, '错误信息应说明来自更新版本');
  const r2 = B8.parseBackup(JSON.stringify({ note: '未来', pins: [], version: future }));
  assert.notOk(r2.ok);
  assert.ok(r2.error.indexOf('更新版本') >= 0);
});

test('数据契约：导出导入往返保留版本戳且等于当前版本', function () {
  const db = freshDb8();
  M8.setNote(db, '版本往返');
  const r = B8.parseBackup(B8.makeBackupJson(db));
  assert.ok(r.ok);
  assert.equal(r.db.version, S8.VERSION);
});
