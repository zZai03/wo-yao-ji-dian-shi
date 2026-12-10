// #25 便签悬浮窗：外壳结构、净化渲染与内容回传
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

test('便签悬浮窗：内容外壳可编辑、渲染净化并回传输入', function () {
  let got = null;
  const parts = RS.notePip.buildContent(document, '<b>粗</b><script>alert(1)</script>', function (h) { got = h; });
  assert.ok(parts.root.isContentEditable, '悬浮窗内容可编辑');
  assert.ok(parts.root.querySelector('b'), '富文本样式保留');
  assert.equal(parts.root.querySelector('script'), null, '脚本被净化');
  assert.ok(parts.wrap.querySelector('.pip-label'), '含便签标题');
  assert.ok(parts.wrap.querySelector('.pip-hint'), '含同步提示');

  parts.root.innerHTML = '<b>改动</b>';
  parts.root.dispatchEvent(new Event('input', { bubbles: true }));
  assert.equal(got, '<b>改动</b>', '输入回传净化 HTML');
});

test('便签悬浮窗：旧纯文本按换行渲染，空内容显示占位样式钩子', function () {
  const parts = RS.notePip.buildContent(document, '第一行\n第二行');
  assert.equal(parts.root.innerHTML, '第一行<br>第二行');
  assert.equal(parts.root.getAttribute('data-placeholder').indexOf('记录') >= 0, true);
});

test('便签悬浮窗：能力检测返回布尔值，主页提供手动悬浮按钮', function () {
  assert.equal(typeof RS.notePip.isSupported(), 'boolean');
  const db = RS.storage.makeDefaultDb();
  const app = fakeApp25(db);
  const view = RS.views.home(app);
  const btn = view.querySelector('.note-pip-btn');
  assert.ok(btn, '主页便签提供悬浮按钮');
  assert.ok(btn.textContent.indexOf('悬浮') >= 0, '按钮文案为悬浮');
  assert.equal(btn.title.indexOf('置顶') >= 0, true, '按钮说明置顶小窗');
  view.remove();
});
