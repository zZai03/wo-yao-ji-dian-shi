// 图片压缩管道测试（附件图片共用）
test('图片：大图压缩为 JPEG 且限制在 1600 内', async function () {
  const c = document.createElement('canvas');
  c.width = 2400; c.height = 1200;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#3498db';
  ctx.fillRect(0, 0, 2400, 1200);
  const blob = await new Promise(function (res) { c.toBlob(res, 'image/png'); });
  const file = new File([blob], 'big.png', { type: 'image/png' });
  const dataUrl = await RS.images.compressImage(file);
  assert.ok(dataUrl.indexOf('data:image/jpeg') === 0, '输出应为 JPEG data URL');
  const img = await new Promise(function (res, rej) {
    const i = new Image();
    i.onload = function () { res(i); };
    i.onerror = rej;
    i.src = dataUrl;
  });
  assert.equal(img.width, 1600, '宽边缩放到上限 1600');
  assert.equal(img.height, 800, '高度按比例缩放');
});

test('图片：小图不放大，保持原尺寸', async function () {
  const c = document.createElement('canvas');
  c.width = 300; c.height = 200;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2fa39b';
  ctx.fillRect(0, 0, 300, 200);
  const blob = await new Promise(function (res) { c.toBlob(res, 'image/png'); });
  const file = new File([blob], 'small.png', { type: 'image/png' });
  const dataUrl = await RS.images.compressImage(file);
  const img = await new Promise(function (res, rej) {
    const i = new Image();
    i.onload = function () { res(i); };
    i.onerror = rej;
    i.src = dataUrl;
  });
  assert.equal(img.width, 300);
  assert.equal(img.height, 200);
});

test('图片：GIF 直接透传不压缩', async function () {
  const bytes = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x01, 0x00, 0x01, 0x00]);
  const file = new File([bytes], 'dot.gif', { type: 'image/gif' });
  const dataUrl = await RS.images.compressImage(file);
  assert.ok(dataUrl.indexOf('data:image/gif;base64,') === 0, 'GIF 应原样透传');
  assert.equal(dataUrl, 'data:image/gif;base64,R0lGODlhAQABAA==');
});
