// 组件层测试：链接规范化
const CMP = RS.components;

test('链接：完整视频地址原样保留（含路径与参数）', function () {
  assert.equal(
    CMP.normUrl('https://www.bilibili.com/video/BV1xx411c7mD?p=2&t=30'),
    'https://www.bilibili.com/video/BV1xx411c7mD?p=2&t=30'
  );
  assert.equal(CMP.normUrl('https://youtu.be/abc123'), 'https://youtu.be/abc123');
});

test('链接：从整段分享文字中提取第一个网址', function () {
  assert.equal(CMP.normUrl('【视频】https://b23.tv/abc123 快来看'), 'https://b23.tv/abc123');
  assert.equal(CMP.normUrl('分享给你 https://www.bilibili.com/video/BV1xx 复制打开'), 'https://www.bilibili.com/video/BV1xx');
});

test('链接：中文标点紧贴网址时被正确剔除', function () {
  assert.equal(CMP.normUrl('https://b23.tv/abc123，快看'), 'https://b23.tv/abc123');
  assert.equal(CMP.normUrl('（https://youtu.be/abc123）'), 'https://youtu.be/abc123');
});

test('链接：无协议时自动补 https 且保留完整路径', function () {
  assert.equal(CMP.normUrl('b23.tv/abc123'), 'https://b23.tv/abc123');
  assert.equal(CMP.normUrl('www.bilibili.com/video/BV1xx'), 'https://www.bilibili.com/video/BV1xx');
  assert.equal(CMP.normUrl('看这个 bilibili.com/video/BV1xx 吧'), 'https://bilibili.com/video/BV1xx');
});

test('链接：非法输入与危险协议被拒绝', function () {
  assert.equal(CMP.normUrl(''), '');
  assert.equal(CMP.normUrl('没有网址的一段话'), '');
  assert.equal(CMP.normUrl('javascript:alert(1)'), '');
  assert.equal(CMP.normUrl('bilibili://video/123'), '');
});

test('附件：图片可重命名，空白名称与链接不受影响', function () {
  const db = RS.storage.makeDefaultDb();
  const doc = RS.model.createFeeling(db);
  const img = RS.model.addAttachment(doc, { type: 'image', dataUrl: 'data:image/png;base64,AAAA', fileName: '原图.png' });
  const link = RS.model.addAttachment(doc, { type: 'link', url: 'https://example.com/a', label: '链接' });
  assert.ok(RS.model.renameAttachment(doc, img.id, '  封面图  '));
  assert.equal(img.fileName, '封面图');
  assert.notOk(RS.model.renameAttachment(doc, img.id, '   '), '空白名称应被拒绝');
  assert.notOk(RS.model.renameAttachment(doc, link.id, '新名'), '链接附件不支持改名');
  assert.equal(link.label, '链接');
});

test('附件编辑器：图片行带有重命名按钮', function () {
  const db = RS.storage.makeDefaultDb();
  const doc = RS.model.createFeeling(db);
  RS.model.addAttachment(doc, { type: 'image', dataUrl: 'data:image/png;base64,AAAA', fileName: '原图.png' });
  RS.model.addAttachment(doc, { type: 'link', url: 'https://example.com/a', label: '链接' });
  const app = { db: db, save: function () {} };
  const box = RS.components.attachmentsEditor(app, doc);
  const rows = box.querySelectorAll('.attach-row');
  assert.equal(rows.length, 2);
  assert.equal(rows[0].querySelectorAll('[title="重命名图片"]').length, 1, '图片行应有重命名按钮');
  assert.equal(rows[1].querySelectorAll('[title="重命名图片"]').length, 0, '链接行不应出现图片改名按钮');
});
