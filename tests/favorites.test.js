// 阶段5：收藏夹（嵌套、收藏、附件）测试
const M5 = RS.model;
const S5 = RS.storage;

function freshDb5() { return S5.makeDefaultDb(); }

test('收藏夹：根目录下创建收藏夹，结构正确', function () {
  const db = freshDb5();
  const c = M5.createCollection(db, 'root', '工作资料');
  assert.ok(c);
  assert.equal(c.type, 'collection');
  assert.equal(c.parentId, 'root');
  assert.equal(c.name, '工作资料');
  assert.ok(db.favorites.nodes.root.children.indexOf(c.id) >= 0);
});

test('收藏夹：支持多层嵌套，子项顺序保持', function () {
  const db = freshDb5();
  const a = M5.createCollection(db, 'root', 'A');
  const b = M5.createCollection(db, a.id, 'B');
  const c = M5.createCollection(db, a.id, 'C');
  const kids = M5.favChildren(db, a.id);
  assert.equal(kids.length, 2);
  assert.equal(kids[0].id, b.id, '子项顺序与创建顺序一致');
  assert.equal(kids[1].id, c.id);
  assert.equal(M5.getFavNode(db, b.id).parentId, a.id);
});

test('收藏夹：新建收藏默认字段与默认命名递增', function () {
  const db = freshDb5();
  const i1 = M5.createItem(db, 'root');
  const i2 = M5.createItem(db, 'root');
  assert.equal(i1.type, 'item');
  assert.equal(i1.topic, '');
  assert.deep(i1.attachments, []);
  assert.equal(i1.name, '新收藏 1');
  assert.equal(i2.name, '新收藏 2');
});

test('收藏夹：路径从根到目标节点', function () {
  const db = freshDb5();
  const a = M5.createCollection(db, 'root', '一级');
  const b = M5.createCollection(db, a.id, '二级');
  const item = M5.createItem(db, b.id, '条目');
  const path = M5.favPath(db, item.id);
  assert.deep(path.map(function (p) { return p.name; }), ['收藏夹', '一级', '二级', '条目']);
});

test('收藏夹：重命名（去空格、空名忽略）', function () {
  const db = freshDb5();
  const c = M5.createCollection(db, 'root', '旧名');
  M5.renameFavNode(db, c.id, '  新名  ');
  assert.equal(c.name, '新名');
  M5.renameFavNode(db, c.id, '   ');
  assert.equal(c.name, '新名', '空白名不应覆盖');
});

test('收藏夹：删除收藏夹会级联删除子孙内容与置顶', function () {
  const db = freshDb5();
  const a = M5.createCollection(db, 'root', 'A');
  const b = M5.createCollection(db, a.id, 'B');
  const item = M5.createItem(db, b.id, '资料');
  M5.pinDoc(db, 'favorites', 'node', a.id);
  M5.pinDoc(db, 'favorites', 'node', item.id);
  assert.ok(M5.deleteFavNode(db, a.id));
  assert.ok(!M5.getFavNode(db, a.id));
  assert.ok(!M5.getFavNode(db, b.id));
  assert.ok(!M5.getFavNode(db, item.id));
  assert.equal(db.pins.length, 0, '子孙的置顶应一起清理');
  assert.equal(db.favorites.nodes.root.children.indexOf(a.id), -1);
});

test('收藏夹：根收藏夹不可删除', function () {
  const db = freshDb5();
  assert.notOk(M5.deleteFavNode(db, 'root'));
  assert.ok(db.favorites.nodes.root);
});

test('收藏夹：收藏与收藏夹可移动到其他收藏夹，防循环且置顶保留', function () {
  const db = freshDb5();
  const a = M5.createCollection(db, 'root', 'A');
  const b = M5.createCollection(db, 'root', 'B');
  const sub = M5.createCollection(db, a.id, 'A-子');
  const item = M5.createItem(db, a.id, '条目');
  M5.setAreaPin(item, true);
  M5.pinDoc(db, 'favorites', 'node', item.id);

  assert.notOk(M5.moveFavNode(db, 'root', a.id), '根收藏夹不可移动');
  assert.notOk(M5.moveFavNode(db, a.id, a.id), '不可移入自身');
  assert.notOk(M5.moveFavNode(db, a.id, sub.id), '不可移入自己的子孙收藏夹');
  assert.notOk(M5.moveFavNode(db, a.id, 'root'), '已在目标收藏夹时视为失败');
  assert.notOk(M5.moveFavNode(db, item.id, item.id), '收藏条目不能作为移动目标');
  assert.notOk(M5.moveFavNode(db, 'ghost', a.id), '不存在的节点不可移动');
  assert.notOk(M5.moveFavNode(db, item.id, 'ghost'), '目标不存在时不可移动');

  assert.ok(M5.moveFavNode(db, item.id, b.id), '收藏条目可移动到其他收藏夹');
  assert.equal(item.parentId, b.id);
  assert.equal(a.children.indexOf(item.id), -1, '原收藏夹移除条目');
  assert.equal(b.children[b.children.length - 1], item.id, '目标收藏夹末尾追加');
  assert.ok(item.areaPinned, '区内置顶状态随移动保留');
  assert.equal(M5.resolvedPins(db).length, 1, '主页置顶不受移动影响');

  assert.ok(M5.moveFavNode(db, sub.id, 'root'), '收藏夹可移动到根');
  assert.equal(sub.parentId, 'root');
  assert.equal(a.children.indexOf(sub.id), -1, '原父收藏夹移除该子夹');
  assert.ok(db.favorites.nodes.root.children.indexOf(sub.id) >= 0);
});

test('收藏夹：主题文字可保存并往返', async function () {
  const db = freshDb5();
  const item = M5.createItem(db, 'root', '参考网站');
  item.topic = '记录一个常用的工具站';
  item.updatedAt = Date.now();
  const backend = S5.createMemoryBackend();
  await backend.save(JSON.stringify(db));
  const re = await S5.loadDb(backend);
  const n = re.db.favorites.nodes[item.id];
  assert.equal(n.topic, '记录一个常用的工具站');
});

test('附件：添加图片与链接，拒绝非法附件', function () {
  const db = freshDb5();
  const item = M5.createItem(db, 'root');
  const img = M5.addAttachment(item, { type: 'image', dataUrl: 'data:image/jpeg;base64,AAAA', fileName: '图.jpg' });
  assert.ok(img);
  const link = M5.addAttachment(item, { type: 'link', url: 'https://example.com', label: '示例' });
  assert.ok(link);
  assert.notOk(M5.addAttachment(item, { type: 'image' }), '无数据的图片应被拒绝');
  assert.notOk(M5.addAttachment(item, { type: 'link' }), '无地址的链接应被拒绝');
  assert.equal(item.attachments.length, 2);
  assert.equal(item.attachments[1].url, 'https://example.com');
});

test('附件：删除指定附件，保留其余', function () {
  const db = freshDb5();
  const item = M5.createItem(db, 'root');
  const img = M5.addAttachment(item, { type: 'image', dataUrl: 'data:image/png;base64,BBBB' });
  M5.addAttachment(item, { type: 'link', url: 'https://a.com' });
  assert.ok(M5.removeAttachment(item, img.id));
  assert.equal(item.attachments.length, 1);
  assert.equal(item.attachments[0].type, 'link');
  assert.notOk(M5.removeAttachment(item, 'ghost'));
});

test('附件：存取往返后图片与链接完整保留', async function () {
  const db = freshDb5();
  const item = M5.createItem(db, 'root', '资料库');
  M5.addAttachment(item, { type: 'image', dataUrl: 'data:image/jpeg;base64,CCCC', fileName: '截图.jpg' });
  M5.addAttachment(item, { type: 'link', url: 'https://example.com/a', label: '链接甲' });
  const backend = S5.createMemoryBackend();
  await backend.save(JSON.stringify(db));
  const re = await S5.loadDb(backend);
  const n = re.db.favorites.nodes[item.id];
  assert.equal(n.attachments.length, 2);
  assert.equal(n.attachments[0].dataUrl, 'data:image/jpeg;base64,CCCC');
  assert.equal(n.attachments[1].label, '链接甲');
});

test('收藏夹：置顶后可解析，删除后解析为空', function () {
  const db = freshDb5();
  const c = M5.createCollection(db, 'root', '资料夹');
  M5.pinDoc(db, 'favorites', 'node', c.id);
  const r = M5.resolvedPins(db);
  assert.equal(r.length, 1);
  assert.equal(r[0].title, '资料夹');
  assert.equal(r[0].areaLabel, '收藏夹');
  M5.deleteFavNode(db, c.id);
  assert.equal(M5.resolvedPins(db).length, 0);
});
