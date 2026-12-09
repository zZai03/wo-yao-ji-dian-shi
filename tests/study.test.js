// 阶段6：学与思（感悟教训 + 问答）测试
const M6 = RS.model;
const S6 = RS.storage;

function freshDb6() { return S6.makeDefaultDb(); }

test('学与思：新建感悟教训默认字段与命名递增', function () {
  const db = freshDb6();
  const a = M6.createLesson(db);
  const b = M6.createLesson(db);
  assert.equal(a.name, '感悟教训 1');
  assert.equal(b.name, '感悟教训 2');
  assert.equal(a.topic, '');
  assert.deep(a.attachments, []);
  assert.ok(a.createdAt > 0 && a.updatedAt > 0);
  assert.equal(db.study.lessons.length, 2);
});

test('学与思：新建问答默认字段与命名递增', function () {
  const db = freshDb6();
  const a = M6.createQa(db);
  const b = M6.createQa(db);
  assert.equal(a.name, '问答 1');
  assert.equal(b.name, '问答 2');
  assert.equal(a.question, '');
  assert.equal(a.answer, '');
  assert.ok(Array.isArray(a.attachments));
});

test('学与思：查找与重命名', function () {
  const db = freshDb6();
  const a = M6.createLesson(db);
  M6.createQa(db);
  assert.ok(M6.findLesson(db, a.id));
  assert.notOk(M6.findLesson(db, 'ghost'));
  M6.renameDoc(a, '  复盘：时间管理  ');
  assert.equal(a.name, '复盘：时间管理');
  assert.equal(M6.findLesson(db, a.id).name, '复盘：时间管理');
});

test('学与思：删除感悟教训并清理其置顶', function () {
  const db = freshDb6();
  const a = M6.createLesson(db);
  M6.pinDoc(db, 'study', 'lesson', a.id);
  assert.ok(M6.deleteLesson(db, a.id));
  assert.equal(db.study.lessons.length, 0);
  assert.equal(db.pins.length, 0);
  assert.notOk(M6.deleteLesson(db, a.id));
});

test('学与思：删除问答并清理其置顶', function () {
  const db = freshDb6();
  const q = M6.createQa(db);
  M6.pinDoc(db, 'study', 'qa', q.id);
  assert.equal(M6.resolvedPins(db).length, 1);
  assert.ok(M6.deleteQa(db, q.id));
  assert.equal(db.study.qas.length, 0);
  assert.equal(M6.resolvedPins(db).length, 0);
});

test('学与思：问答支持答案附件（图片+链接）', function () {
  const db = freshDb6();
  const q = M6.createQa(db);
  M6.addAttachment(q, { type: 'image', dataUrl: 'data:image/png;base64,DDDD', fileName: '推导图.png' });
  M6.addAttachment(q, { type: 'link', url: 'https://example.com/ref', label: '参考资料' });
  assert.equal(q.attachments.length, 2);
  assert.ok(M6.removeAttachment(q, q.attachments[0].id));
  assert.equal(q.attachments.length, 1);
  assert.equal(q.attachments[0].type, 'link');
});

test('学与思：存取往返后内容完整保留', async function () {
  const db = freshDb6();
  const l = M6.createLesson(db);
  l.topic = '先想清楚再动手，比返工快得多';
  M6.addAttachment(l, { type: 'link', url: 'https://example.com/post', label: '原文' });
  const q = M6.createQa(db);
  q.question = '如何做好周计划？';
  q.answer = '先列目标，再拆任务，最后排时间。';
  const backend = S6.createMemoryBackend();
  await backend.save(JSON.stringify(db));
  const re = (await S6.loadDb(backend)).db;
  assert.equal(re.study.lessons[0].topic, '先想清楚再动手，比返工快得多');
  assert.equal(re.study.lessons[0].attachments[0].label, '原文');
  assert.equal(re.study.qas[0].question, '如何做好周计划？');
  assert.equal(re.study.qas[0].answer, '先列目标，再拆任务，最后排时间。');
});

test('学与思：normalizeDb 修复损坏的学与思数据', function () {
  const raw = {
    study: {
      lessons: [null, 42, { id: 'l1', name: '感悟', topic: 123, attachments: [{ type: 'image' }, { type: 'link', url: 'https://ok.com' }] }],
      qas: 'bad'
    },
    feelings: 'bad'
  };
  const db = S6.normalizeDb(raw);
  assert.equal(db.study.lessons.length, 1);
  assert.equal(db.study.lessons[0].id, 'l1');
  assert.equal(db.study.lessons[0].topic, '');
  assert.equal(db.study.lessons[0].attachments.length, 1, '缺少图片数据的附件被剔除');
  assert.deep(db.study.qas, []);
  assert.deep(db.feelings, []);
});

test('学与思：置顶解析显示区标签与标题', function () {
  const db = freshDb6();
  const l = M6.createLesson(db);
  const q = M6.createQa(db);
  l.name = '改过的感悟名';
  M6.pinDoc(db, 'study', 'lesson', l.id);
  M6.pinDoc(db, 'study', 'qa', q.id);
  const r = M6.resolvedPins(db);
  assert.equal(r.length, 2);
  assert.equal(r[0].title, '改过的感悟名');
  assert.equal(r[0].areaLabel, '学与思');
  assert.equal(r[1].title, '问答 1');
});
