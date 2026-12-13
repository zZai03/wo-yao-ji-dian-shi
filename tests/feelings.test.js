// 阶段7：感悟集测试
const M7 = RS.model;
const S7 = RS.storage;

function freshDb7() { return S7.makeDefaultDb(); }

test('感悟集：新建默认字段与命名递增', function () {
  const db = freshDb7();
  const a = M7.createFeeling(db);
  const b = M7.createFeeling(db);
  assert.equal(a.name, '感悟集 1');
  assert.equal(b.name, '感悟集 2');
  assert.equal(a.topic, '');
  assert.deep(a.attachments, []);
  assert.ok(a.createdAt > 0 && a.updatedAt > 0);
  assert.equal(db.feelings.length, 2);
});

test('感悟集：旧数据中的自定义文件名不被改名，新建设置新默认名', async function () {
  const raw = S7.makeDefaultDb();
  raw.feelings.push({ id: 'old1', name: '闻道录 1', topic: '旧内容', attachments: [], createdAt: 1, updatedAt: 1 });
  const db = S7.normalizeDb(JSON.parse(JSON.stringify(raw)));
  assert.equal(db.feelings[0].name, '闻道录 1', '已有用户文件名原样保留');
  assert.equal(M7.createFeeling(db).name, '感悟集 1', '新建使用新默认名');
});

test('感悟集：查找、重命名与删除', function () {
  const db = freshDb7();
  const a = M7.createFeeling(db);
  assert.ok(M7.findFeeling(db, a.id));
  M7.renameDoc(a, '  今天的学习收获  ');
  assert.equal(M7.findFeeling(db, a.id).name, '今天的学习收获');
  assert.ok(M7.deleteFeeling(db, a.id));
  assert.equal(db.feelings.length, 0);
  assert.notOk(M7.findFeeling(db, a.id));
  assert.notOk(M7.deleteFeeling(db, a.id));
});

test('感悟集：删除时清理其置顶', function () {
  const db = freshDb7();
  const a = M7.createFeeling(db);
  M7.pinDoc(db, 'feelings', 'feeling', a.id);
  assert.equal(M7.resolvedPins(db).length, 1);
  M7.deleteFeeling(db, a.id);
  assert.equal(db.pins.length, 0);
  assert.equal(M7.resolvedPins(db).length, 0);
});

test('感悟集：附件图片与链接的增删', function () {
  const db = freshDb7();
  const a = M7.createFeeling(db);
  const img = M7.addAttachment(a, { type: 'image', dataUrl: 'data:image/jpeg;base64,EEEE', fileName: '现场.jpg' });
  const link = M7.addAttachment(a, { type: 'link', url: 'https://example.com/note', label: '笔记' });
  assert.equal(a.attachments.length, 2);
  assert.ok(M7.removeAttachment(a, img.id));
  assert.equal(a.attachments.length, 1);
  assert.equal(a.attachments[0].id, link.id);
});

test('感悟集：存取往返后主题与附件保留', async function () {
  const db = freshDb7();
  const a = M7.createFeeling(db);
  a.name = '产品发布会感想';
  a.topic = '准备充分、现场节奏稳，是这次成功的关键。';
  M7.addAttachment(a, { type: 'link', url: 'https://example.com/slides', label: '演示文稿' });
  const backend = S7.createMemoryBackend();
  await backend.save(JSON.stringify(db));
  const re = (await S7.loadDb(backend)).db;
  assert.equal(re.feelings[0].name, '产品发布会感想');
  assert.equal(re.feelings[0].topic, '准备充分、现场节奏稳，是这次成功的关键。');
  assert.equal(re.feelings[0].attachments[0].label, '演示文稿');
});

test('感悟集：置顶解析显示标题与区标签', function () {
  const db = freshDb7();
  const a = M7.createFeeling(db);
  M7.createFeeling(db);
  a.name = '周末思考';
  M7.pinDoc(db, 'feelings', 'feeling', a.id);
  const r = M7.resolvedPins(db);
  assert.equal(r.length, 1);
  assert.equal(r[0].title, '周末思考');
  assert.equal(r[0].areaLabel, '感悟集');
  assert.equal(r[0].typeLabel, '感悟集');
  assert.equal(r[0].pin.area, 'feelings');
  assert.equal(r[0].pin.kind, 'feeling');
});
