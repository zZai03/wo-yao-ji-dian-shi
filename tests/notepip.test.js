// 便签悬浮窗：应用内小窗结构、页面同步与拖动
function fakeApp25(db) {
  return {
    db: db,
    save: function () {},
    rerender: function () {},
    go: function () {},
    back: function () {},
    home: function () {}
  };
}

test('便签悬浮窗：应用内小窗外壳可编辑、净化渲染并回传输入', function () {
  let got = null;
  let closed = false;
  const parts = RS.notePip.buildContent(document, '<b>粗</b><script>alert(1)</script>', function (h) { got = h; }, {
    onClose: function () { closed = true; }
  });
  assert.ok(parts.wrap.classList.contains('note-float'), '使用应用内小窗外壳');
  assert.equal(parts.wrap.parentElement, null, '构建阶段不自动挂载');
  assert.ok(parts.root.isContentEditable, '悬浮窗内容可编辑');
  assert.ok(parts.root.querySelector('b'), '富文本样式保留');
  assert.equal(parts.root.querySelector('script'), null, '脚本被净化');
  assert.ok(parts.head.querySelector('.note-float-label'), '含便签标题');
  assert.ok(parts.head.querySelector('.note-float-hint'), '含同步提示');

  parts.root.innerHTML = '<b>改动</b>';
  parts.root.dispatchEvent(new Event('input', { bubbles: true }));
  assert.equal(got, '<b>改动</b>', '输入回传净化 HTML');

  const closeBtn = parts.head.querySelector('.note-float-close');
  assert.ok(closeBtn, '小窗提供关闭按钮');
  closeBtn.click();
  assert.ok(closed, '关闭按钮触发回调');
});

test('便签悬浮窗：旧纯文本按换行渲染，空内容带占位提示', function () {
  const parts = RS.notePip.buildContent(document, '第一行\n第二行');
  assert.equal(parts.root.innerHTML, '第一行<br>第二行');
  assert.ok(parts.root.getAttribute('data-placeholder').indexOf('记录') >= 0);
});

test('便签悬浮窗：打开后挂载到页面，与主页双向同步并可关闭', function () {
  const db = RS.storage.makeDefaultDb();
  db.note = '主页原文';
  const app = fakeApp25(db);
  const view = RS.views.home(app);
  document.body.append(view);

  const panel = RS.notePip.open(app);
  assert.equal(panel.parentElement, document.body, '小窗直接挂在页面 body 上');
  assert.ok(panel.classList.contains('note-float'), '小窗使用独立浮动外壳');
  assert.equal(panel.getAttribute('role'), 'dialog', '小窗具备对话框语义');
  assert.ok(RS.notePip.isOpen(), '打开后可查询到小窗状态');
  assert.equal(panel.querySelector('iframe'), null, '不含 iframe / 浏览器站点信息栏');

  const root = panel.querySelector('.note-float-content');
  assert.equal(root.innerHTML, '主页原文');
  root.innerHTML = '<b>小窗改动</b>';
  root.dispatchEvent(new Event('input', { bubbles: true }));
  assert.equal(db.note, '<b>小窗改动</b>', '小窗输入写回数据');
  const main = view.querySelector('.note-editor .rt-content');
  assert.equal(main.innerHTML, '<b>小窗改动</b>', '小窗输入同步到主页便签');

  RS.notePip.push('<i>主页改动</i>');
  assert.equal(root.innerHTML, '<i>主页改动</i>', '主页改动同步到小窗');

  panel.querySelector('.note-float-close').click();
  assert.notOk(RS.notePip.isOpen(), '关闭后状态复位');
  assert.equal(panel.isConnected, false, '关闭后从页面移除');
  view.remove();
});

test('便签悬浮窗：不依赖 Document PiP 或弹窗，拖动标题栏可移动小窗', function () {
  assert.equal(typeof RS.notePip.isSupported(), 'boolean');
  const db = RS.storage.makeDefaultDb();
  const app = fakeApp25(db);
  const panel = RS.notePip.open(app);
  panel.style.left = '8px';
  panel.style.top = '8px';

  const head = panel.querySelector('.note-float-head');
  const base = { bubbles: true, pointerType: 'mouse', button: 0, pointerId: 88, clientX: 100, clientY: 60 };
  head.dispatchEvent(new PointerEvent('pointerdown', base));
  head.dispatchEvent(new PointerEvent('pointermove', Object.assign({}, base, { clientX: 115, clientY: 70 })));
  head.dispatchEvent(new PointerEvent('pointerup', Object.assign({}, base, { clientX: 115, clientY: 70 })));

  assert.equal(parseFloat(panel.style.left), 23, '水平拖动距离生效');
  assert.equal(parseFloat(panel.style.top), 18, '垂直拖动距离生效');
  RS.notePip.close();

  const view = RS.views.home(app);
  const btn = view.querySelector('.note-pip-btn');
  assert.ok(btn, '主页便签提供悬浮按钮');
  assert.ok(btn.textContent.indexOf('悬浮') >= 0, '按钮文案为悬浮');
  assert.ok(btn.title.indexOf('置顶') >= 0, '按钮说明置顶小窗');
  view.remove();
});
