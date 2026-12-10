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
