// 阶段2：主界面（便签 / 置顶 / 入口）逻辑测试
const M2 = RS.model;
const S2 = RS.storage;

function freshDb2() { return S2.makeDefaultDb(); }

test('便签：设置文字并保存在数据中', function () {
  const db = freshDb2();
  M2.setNote(db, '上午：写周报；下午：复盘会议');
  assert.equal(db.note, '上午：写周报；下午：复盘会议');
  M2.setNote(db, 12345);
  assert.equal(db.note, '', '非字符串输入当作清空');
});

test('便签：空白时显示「时刻提醒自己」占位文案', function () {
  const db = freshDb2();
  const app = {
    db: db,
    save: function () {}, rerender: function () {}, go: function () {}, back: function () {}, home: function () {}
  };
  const view = RS.views.home(app);
  const root = view.querySelector('.note-editor .rt-content');
  assert.ok(root, '主页便签使用富文本编辑区');
  assert.equal(root.getAttribute('data-placeholder'), '记录当前需时刻提醒自己的事……');
  view.remove();
});

test('便签：刷新/重启后内容不丢失（经存储往返）', async function () {
  const backend = S2.createMemoryBackend();
  const db = freshDb2();
  M2.setNote(db, '重要事项：明天交材料');
  await backend.save(JSON.stringify(db));
  const reloaded = await S2.loadDb(backend);
  assert.equal(reloaded.db.note, '重要事项：明天交材料');
});

test('座右铭：默认空，设置时去除首尾空格，非字符串视为清空', function () {
  const db = freshDb2();
  assert.equal(db.motto, '');
  M2.setMotto(db, '  行而不辍，未来可期  ');
  assert.equal(db.motto, '行而不辍，未来可期');
  M2.setMotto(db, 42);
  assert.equal(db.motto, '');
});

test('座右铭：存取往返后不丢失，旧数据缺字段时回退为空', async function () {
  const backend = S2.createMemoryBackend();
  const db = freshDb2();
  M2.setMotto(db, '每天进步一点点');
  await backend.save(JSON.stringify(db));
  const re = (await S2.loadDb(backend)).db;
  assert.equal(re.motto, '每天进步一点点');
  const old = S2.normalizeDb({ note: '旧数据' });
  assert.equal(old.motto, '');
});

test('置顶：添加后可解析出标题与区域名称', function () {
  const db = freshDb2();
  const t = M2.createTable(db);
  M2.renameDoc(t, '年度计划');
  assert.ok(M2.pinDoc(db, 'plans', 'table', t.id));
  const list = M2.resolvedPins(db);
  assert.equal(list.length, 1);
  assert.equal(list[0].title, '年度计划');
  assert.equal(list[0].areaLabel, '计划表');
  assert.equal(list[0].pin.docId, t.id);
});

test('置顶：重复置顶被拒绝，取消后不再出现在列表', function () {
  const db = freshDb2();
  const t = M2.createTable(db);
  assert.ok(M2.pinDoc(db, 'plans', 'table', t.id));
  assert.notOk(M2.pinDoc(db, 'plans', 'table', t.id), '同一内容不能重复置顶');
  assert.ok(M2.isPinned(db, 'plans', 'table', t.id));
  M2.unpinDoc(db, 'plans', 'table', t.id);
  assert.notOk(M2.isPinned(db, 'plans', 'table', t.id));
  assert.equal(M2.resolvedPins(db).length, 0);
});

test('置顶：无效区域或类型被拒绝', function () {
  const db = freshDb2();
  assert.notOk(M2.pinDoc(db, 'nope', 'table', 'x'));
  assert.notOk(M2.pinDoc(db, 'plans', 'bad', 'x'));
  assert.equal(db.pins.length, 0);
});

test('置顶：内容改名后主页显示新名称', function () {
  const db = freshDb2();
  const t = M2.createTable(db);
  M2.pinDoc(db, 'plans', 'table', t.id);
  M2.renameDoc(t, '新名字');
  assert.equal(M2.resolvedPins(db)[0].title, '新名字');
});

test('置顶：内容消失后自动清理无效置顶', function () {
  const db = freshDb2();
  const t = M2.createTable(db);
  M2.pinDoc(db, 'plans', 'table', t.id);
  M2.pinDoc(db, 'plans', 'table', 'ghost-id');
  const removed = M2.cleanupPins(db);
  assert.equal(removed, 1);
  assert.equal(db.pins.length, 1);
});

test('置顶：七类文件解析出具体类型词条，而不是只显示所属功能区', function () {
  const db = freshDb2();
  const table = M2.createTable(db);
  const flow = M2.createFlowchart(db);
  const collection = M2.createCollection(db, 'root');
  const item = M2.createItem(db, 'root');
  const lesson = M2.createLesson(db);
  const qa = M2.createQa(db);
  const feeling = M2.createFeeling(db);
  M2.pinDoc(db, 'plans', 'table', table.id);
  M2.pinDoc(db, 'plans', 'flowchart', flow.id);
  M2.pinDoc(db, 'favorites', 'node', collection.id);
  M2.pinDoc(db, 'favorites', 'node', item.id);
  M2.pinDoc(db, 'study', 'lesson', lesson.id);
  M2.pinDoc(db, 'study', 'qa', qa.id);
  M2.pinDoc(db, 'feelings', 'feeling', feeling.id);

  const list = M2.resolvedPins(db);
  assert.deep(list.map(function (r) { return r.typeKey; }),
    ['table', 'flowchart', 'collection', 'item', 'lesson', 'qa', 'feeling']);
  assert.deep(list.map(function (r) { return r.typeLabel; }),
    ['表格', '流程图', '收藏夹', '收藏', '吃一堑', '惑与解', '感悟集']);
  assert.deep(list.map(function (r) { return r.areaLabel; }),
    ['计划表', '计划表', '收藏夹', '收藏夹', '省记本', '省记本', '感悟集']);
  assert.equal(new Set(list.map(function (r) { return r.typeKey; })).size, 7, '七类词条互不重复');
  const direct = M2.resolvePin(db, { area: 'favorites', kind: 'node', docId: item.id });
  assert.equal(direct.typeLabel, '收藏');
  assert.equal(direct.areaLabel, '收藏夹');
});
