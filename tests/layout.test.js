// 在真实样式下渲染视图，用于检查布局与视觉间距
async function styledSandbox(db, buildView) {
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
  appRoot.append(buildView(app));
  return { host: host, view: appRoot.firstElementChild, app: app };
}

function styledHomeSandbox(db) {
  return styledSandbox(db, function (app) { return RS.views.home(app); });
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

test('主页布局：置顶内容过多时置顶列表内部滚动，不撑开主页', async function () {
  const db = RS.storage.makeDefaultDb();
  for (let i = 0; i < 24; i++) {
    const f = RS.model.createFeeling(db);
    f.name = '置顶条目 ' + (i + 1);
    RS.model.pinDoc(db, 'feelings', 'feeling', f.id);
  }
  const sandbox = await styledHomeSandbox(db);
  const view = sandbox.view;
  const top = view.querySelector('.top-zone');
  const pins = view.querySelector('.pins-list');
  assert.equal(pins.querySelectorAll('.pin-item').length, 24);
  assert.equal(Math.round(top.getBoundingClientRect().height), 420, '置顶内容再多也不撑高辅助区');
  assert.ok(pins.scrollHeight > pins.clientHeight + 40, '置顶列表应产生内部滚动，实际 ' + pins.scrollHeight + '/' + pins.clientHeight);
  pins.scrollTop = 120;
  assert.ok(pins.scrollTop > 0, '置顶列表可通过滚轮滚动查看下方文件');
  assert.ok(view.scrollHeight <= view.clientHeight + 1, '主页不应因置顶过多整体滚动');
  sandbox.host.remove();
});

test('列表布局：区内置顶与主页置顶按钮之间留有间隔，不连成一体', async function () {
  const db = RS.storage.makeDefaultDb();
  RS.model.createFeeling(db);
  const sandbox = await styledSandbox(db, function (app) { return RS.views.feelings(app); });
  const actions = sandbox.view.querySelector('.doc-actions');
  const areaBtn = actions.querySelector('.area-pin-btn');
  const homeBtn = actions.querySelector('.pin-btn');
  assert.ok(areaBtn && homeBtn, '两个置顶按钮都存在');
  const gap = homeBtn.getBoundingClientRect().left - areaBtn.getBoundingClientRect().right;
  assert.ok(gap >= 3, '两个按钮之间应有可辨识的间隔，实际 ' + gap + 'px');
  sandbox.host.remove();
});
