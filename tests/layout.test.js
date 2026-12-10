// 主页布局：在真实样式下检查辅助区高度与底部留白
async function styledHomeSandbox(db) {
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:-9999px;top:0;visibility:hidden;';
  document.body.append(host);
  const shadow = host.attachShadow({ mode: 'open' });
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = '../css/style.css';
  shadow.append(link);
  await new Promise(function (resolve) {
    let done = false;
    const finish = function () { if (!done) { done = true; resolve(); } };
    link.onload = finish;
    link.onerror = finish;
    setTimeout(finish, 1500);
  });

  const phone = document.createElement('div');
  phone.id = 'phone';
  const appRoot = document.createElement('div');
  appRoot.id = 'app';
  phone.append(appRoot);
  shadow.append(phone);

  const app = {
    db: db,
    save: function () {},
    saveNow: function () { return Promise.resolve(); },
    rerender: function () {},
    go: function () {},
    back: function () {},
    home: function () {}
  };
  appRoot.append(RS.views.home(app));
  return { host: host, view: appRoot.querySelector('.home-view') };
}

test('主页布局：辅助区高度收紧，四大功能区下方保留空白区域', async function () {
  const db = RS.storage.makeDefaultDb();
  const sandbox = await styledHomeSandbox(db);
  const view = sandbox.view;
  const top = view.querySelector('.top-zone');
  const grid = view.querySelector('.area-grid');
  const blank = view.querySelector('.home-blank');
  assert.ok(top, '存在辅助区');
  const topH = top.getBoundingClientRect().height;
  assert.ok(topH >= 360 && topH <= 480, '辅助区高度应收紧到 360–480px，实际 ' + topH);
  const gridBottom = grid.getBoundingClientRect().bottom;
  assert.ok(gridBottom <= 956 - 80, '功能区底部应留出至少 80px 空白，实际底部 ' + gridBottom);
  assert.ok(blank, '存在底部空白扩展区');
  assert.ok(blank.getBoundingClientRect().height >= 80, '空白区应有可用高度');
  assert.ok(view.scrollHeight <= view.clientHeight + 1, '主页不应出现整体滚动');
  sandbox.host.remove();
});
