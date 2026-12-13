// 视图层测试（DOM 结构）
function fakeApp15(db) {
  return {
    db: db,
    save: function () {},
    rerender: function () {},
    go: function () {},
    back: function () {},
    home: function () {}
  };
}

test('列表页：四大功能区列表使用固定高度、内部滚动结构', function () {
  const db = RS.storage.makeDefaultDb();
  RS.model.createTable(db);
  RS.model.createLesson(db);
  RS.model.createFeeling(db);
  const app = fakeApp15(db);
  const views = {
    plans: RS.views.plans(app),
    study: RS.views.study(app),
    feelings: RS.views.feelings(app),
    favorites: RS.views.favorites(app)
  };
  Object.keys(views).forEach(function (k) {
    assert.ok(views[k].classList.contains('list-view'), k + ' 列表页应为固定高度视图');
    assert.ok(views[k].querySelector('.doc-list'), k + ' 应包含可滚动列表容器');
  });
});

test('区内置顶：四大功能区列表行均提供小置顶按钮（五角星）与主页置顶（图钉）并存', function () {
  const db = RS.storage.makeDefaultDb();
  RS.model.createTable(db);
  RS.model.createLesson(db);
  RS.model.createFeeling(db);
  RS.model.createCollection(db, 'root');
  RS.model.createItem(db, 'root');
  const app = fakeApp15(db);
  const views = [RS.views.plans(app), RS.views.study(app), RS.views.feelings(app), RS.views.favorites(app)];
  views.forEach(function (v, i) {
    const row = v.querySelector('.doc-row');
    assert.ok(row, '列表应有文档行 #' + i);
    const areaBtn = row.querySelector('.area-pin-btn');
    const homeBtn = row.querySelector('.pin-btn');
    assert.ok(areaBtn, '文档行应含区内置顶按钮 #' + i);
    assert.ok(homeBtn, '文档行应含主页置顶按钮 #' + i);
    assert.equal(areaBtn.dataset.icon, 'star', '区内置顶使用五角星图标 #' + i);
    assert.equal(homeBtn.dataset.icon, 'pin', '主页置顶使用图钉图标 #' + i);
  });
});

test('区内置顶：点击小置顶后该项排到最前并高亮，再点取消恢复', function () {
  const db = RS.storage.makeDefaultDb();
  const a = RS.model.createFeeling(db);
  const b = RS.model.createFeeling(db);
  a.name = '甲'; b.name = '乙';
  a.updatedAt = 1000; b.updatedAt = 2000;
  const app = fakeApp15(db);

  let view = RS.views.feelings(app);
  let rows = view.querySelectorAll('.doc-row');
  assert.equal(rows[0].querySelector('.doc-name').textContent, '乙', '默认按更新时间倒序');

  const aRow = Array.from(rows).find(function (r) { return r.querySelector('.doc-name').textContent === '甲'; });
  aRow.querySelector('.area-pin-btn').click();
  assert.ok(a.areaPinned, '点击后开启区内置顶');

  view = RS.views.feelings(app);
  rows = view.querySelectorAll('.doc-row');
  assert.equal(rows[0].querySelector('.doc-name').textContent, '甲', '置顶项排到最前');
  assert.ok(rows[0].classList.contains('pinned'), '置顶行带高亮样式');
  const activeAreaBtn = rows[0].querySelector('.area-pin-btn');
  assert.ok(activeAreaBtn.classList.contains('active'), '按钮呈激活态');
  assert.equal(activeAreaBtn.dataset.icon, 'star-fill', '激活后显示实心五角星');

  b.updatedAt = Date.now() + 60000;
  rows[0].querySelector('.area-pin-btn').click();
  assert.notOk(a.areaPinned);
  view = RS.views.feelings(app);
  assert.equal(view.querySelector('.doc-row .doc-name').textContent, '乙', '取消后恢复更新时间排序');
  assert.notOk(view.querySelector('.doc-row').classList.contains('pinned'));
});

test('主页置顶区：命名「置顶」、无角标删除、右键菜单取消置顶', function () {
  const db = RS.storage.makeDefaultDb();
  const f = RS.model.createFeeling(db);
  RS.model.renameDoc(f, '重要心得');
  RS.model.pinDoc(db, 'feelings', 'feeling', f.id);
  const app = fakeApp15(db);

  const view = RS.views.home(app);
  assert.equal(view.querySelector('.pins-pane .pane-label').textContent, '置顶');
  const items = view.querySelectorAll('.pin-item');
  assert.equal(items.length, 1);
  assert.equal(view.querySelector('.pin-del'), null, '置顶项不再提供角标删除按钮');
  assert.equal(items[0].querySelector('.pin-item-title').textContent, '重要心得');

  document.body.append(view);
  items[0].dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
  const layer = document.getElementById('modal-layer');
  const labels = Array.from(layer.querySelectorAll('.menu-item')).map(function (b) { return b.textContent; });
  assert.ok(labels.indexOf('取消置顶') >= 0, '右键应出现「取消置顶」');
  layer.querySelectorAll('.menu-item')[labels.indexOf('取消置顶')].click();
  assert.equal(db.pins.length, 0, '点击后置顶被取消');
  view.remove();
});

test('主页置顶区：长按（触屏）弹出操作菜单', async function () {
  const db = RS.storage.makeDefaultDb();
  const f = RS.model.createFeeling(db);
  RS.model.pinDoc(db, 'feelings', 'feeling', f.id);
  const app = fakeApp15(db);

  const view = RS.views.home(app);
  document.body.append(view);
  const row = view.querySelector('.pin-item');
  row.dispatchEvent(new PointerEvent('pointerdown', {
    bubbles: true, pointerType: 'touch', pointerId: 7, clientX: 10, clientY: 10
  }));
  await new Promise(function (r) { setTimeout(r, 650); });
  const layer = document.getElementById('modal-layer');
  assert.equal(layer.style.display, 'flex', '长按应弹出菜单');
  const labels = Array.from(layer.querySelectorAll('.menu-item')).map(function (b) { return b.textContent; });
  assert.ok(labels.indexOf('取消置顶') >= 0);
  RS.ui.closeTopModal();
  row.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: 'touch', pointerId: 7 }));
  view.remove();
});

test('省记本：标题、模块名与图标使用新命名', function () {
  const db = RS.storage.makeDefaultDb();
  RS.model.createLesson(db);
  RS.model.createQa(db);
  const app = fakeApp15(db);

  const view = RS.views.study(app);
  assert.equal(view.querySelector('.view-title').textContent, '省记本');
  const tabs = Array.from(view.querySelectorAll('.segmented button')).map(function (b) { return b.textContent; });
  assert.deep(tabs, ['吃一堑', '惑与解']);
  const lessonRow = view.querySelector('.doc-row');
  assert.equal(lessonRow.querySelector('.type-icon').textContent, '堑', '吃一堑使用「堑」图标');

  const qaTabBtn = view.querySelectorAll('.segmented button')[1];
  qaTabBtn.click();
  const qaView = RS.views.study(app);
  const qaRow = qaView.querySelector('.doc-row');
  assert.equal(qaRow.querySelector('.type-icon').textContent, '惑', '惑与解使用「惑」图标');
  assert.ok(qaView.querySelector('.segmented button.active').textContent === '惑与解');
  view.querySelectorAll('.segmented button')[0].click();
});

test('感悟集：标题、图标与新建按钮使用新命名', function () {
  const db = RS.storage.makeDefaultDb();
  RS.model.createFeeling(db);
  const app = fakeApp15(db);
  const view = RS.views.feelings(app);
  assert.equal(view.querySelector('.view-title').textContent, '感悟集');
  assert.equal(view.querySelector('.doc-row .type-icon').textContent, '悟', '感悟集使用「悟」图标');
  assert.ok(view.querySelector('.create-btn').textContent.indexOf('感悟集') >= 0);
  assert.notOk(view.textContent.indexOf('闻道录') >= 0, '界面不再出现旧名称「闻道录」');
});

test('收藏夹：区域本身（根）不显示置顶按钮，子收藏夹与收藏条目可置顶', function () {
  const db = RS.storage.makeDefaultDb();
  const c = RS.model.createCollection(db, 'root');
  RS.model.createItem(db, 'root');
  const app = fakeApp15(db);

  const rootView = RS.views.favorites(app);
  assert.equal(rootView.querySelector('.view-header .pin-btn'), null, '收藏夹区域本身不应有置顶星标');
  assert.equal(rootView.querySelectorAll('.doc-row .pin-btn').length, 2, '子收藏夹与收藏条目应可置顶');

  const subView = RS.views.favoritesNode(app, { id: c.id });
  assert.ok(subView.querySelector('.view-header .pin-btn'), '子收藏夹详情页可置顶自身');
});

test('列表图标：五类既有文件图标带各自的类型色类', function () {
  const db = RS.storage.makeDefaultDb();
  RS.model.createCollection(db, 'root');
  RS.model.createItem(db, 'root');
  RS.model.createLesson(db);
  RS.model.createQa(db);
  RS.model.createFeeling(db);
  const app = fakeApp15(db);

  const favIcons = Array.from(RS.views.favorites(app).querySelectorAll('.type-icon'));
  const colIcon = favIcons.find(function (n) { return n.textContent === '夹'; });
  const itemIcon = favIcons.find(function (n) { return n.textContent === '藏'; });
  assert.ok(colIcon.classList.contains('type-collection'), '收藏夹图标使用 collection 类型色');
  assert.ok(itemIcon.classList.contains('type-item'), '收藏条目图标使用 item 类型色');

  const studyView = RS.views.study(app);
  assert.ok(studyView.querySelector('.type-icon').classList.contains('type-lesson'), '吃一堑图标使用 lesson 类型色');
  studyView.querySelectorAll('.segmented button')[1].click();
  const qaView = RS.views.study(app);
  const qaIcon = qaView.querySelector('.type-icon');
  assert.equal(qaIcon.textContent, '惑');
  assert.ok(qaIcon.classList.contains('type-qa'), '惑与解图标使用 qa 类型色');
  qaView.querySelectorAll('.segmented button')[0].click();

  const feelIcon = RS.views.feelings(app).querySelector('.type-icon');
  assert.equal(feelIcon.textContent, '悟');
  assert.ok(feelIcon.classList.contains('type-feeling'), '感悟集图标使用 feeling 类型色');
});

test('收藏夹：更多操作提供「移动到…」，收藏与收藏夹可移入其他收藏夹', function () {
  const db = RS.storage.makeDefaultDb();
  const a = RS.model.createCollection(db, 'root', '甲夹');
  const b = RS.model.createCollection(db, 'root', '乙夹');
  const sub = RS.model.createCollection(db, a.id, '甲夹子');
  const item = RS.model.createItem(db, a.id, '条目甲');
  const app = fakeApp15(db);
  let rerenders = 0;
  app.rerender = function () { rerenders++; };

  const view = RS.views.favoritesNode(app, { id: a.id });
  document.body.append(view);
  const layer = document.getElementById('modal-layer');

  const row = view.querySelector('.doc-row[data-id="' + item.id + '"]');
  row.querySelector('.doc-actions .icon-btn[title="更多操作"]').click();
  let labels = Array.from(layer.querySelectorAll('.menu-item')).map(function (n) { return n.textContent; });
  assert.ok(labels.indexOf('移动到…') >= 0, '更多操作含「移动到…」：' + labels.join('/'));
  layer.querySelectorAll('.menu-item')[labels.indexOf('移动到…')].click();

  assert.equal(layer.querySelector('.modal-title').textContent, '移动到收藏夹');
  const options = Array.from(layer.querySelectorAll('.menu-item')).map(function (n) { return n.textContent; });
  assert.deep(options, ['收藏夹', '收藏夹 / 甲夹 / 甲夹子', '收藏夹 / 乙夹'], '列出根、同级子夹与其他收藏夹（排除当前所在夹）');
  layer.querySelectorAll('.menu-item')[2].click();
  assert.equal(item.parentId, b.id, '收藏条目移动到目标收藏夹');
  assert.equal(rerenders, 1, '移动后刷新当前视图');
  const toasts = Array.from(document.querySelectorAll('#toast-layer .toast')).map(function (n) { return n.textContent; });
  assert.ok(toasts.indexOf('已移动到「乙夹」') >= 0, '移动成功有提示');

  const subRow = view.querySelector('.doc-row[data-id="' + sub.id + '"]');
  subRow.querySelector('.doc-actions .icon-btn[title="更多操作"]').click();
  labels = Array.from(layer.querySelectorAll('.menu-item')).map(function (n) { return n.textContent; });
  layer.querySelectorAll('.menu-item')[labels.indexOf('移动到…')].click();
  const subOptions = Array.from(layer.querySelectorAll('.menu-item')).map(function (n) { return n.textContent; });
  assert.deep(subOptions, ['收藏夹', '收藏夹 / 乙夹'], '收藏夹自身与子孙不可选为目标');
  layer.querySelectorAll('.menu-item')[1].click();
  assert.equal(sub.parentId, b.id, '收藏夹移动到目标收藏夹');
  assert.equal(rerenders, 2);

  const itemView = RS.views.favoritesNode(app, { id: item.id });
  document.body.append(itemView);
  itemView.querySelector('.header-actions .icon-btn[title="更多操作"]').click();
  labels = Array.from(layer.querySelectorAll('.menu-item')).map(function (n) { return n.textContent; });
  assert.ok(labels.indexOf('移动到…') >= 0, '收藏详情页同样提供「移动到…」');
  RS.ui.closeTopModal();
  RS.ui.closeTopModal();
  itemView.remove();
  view.remove();
});

test('编辑器：省记本/收藏/感悟集的主题字段统一改称「书与笔」', function () {
  const db = RS.storage.makeDefaultDb();
  const lesson = RS.model.createLesson(db);
  const item = RS.model.createItem(db, 'root');
  const feeling = RS.model.createFeeling(db);
  const app = fakeApp15(db);

  const views = [
    RS.views.studyLesson(app, { id: lesson.id }),
    RS.views.favoritesNode(app, { id: item.id }),
    RS.views.feelingsDoc(app, { id: feeling.id })
  ];
  views.forEach(function (v, i) {
    const labels = Array.from(v.querySelectorAll('.field-label')).map(function (n) { return n.textContent; });
    assert.ok(labels.indexOf('书与笔') >= 0, '编辑页 #' + (i + 1) + ' 应显示「书与笔」：' + labels.join('/'));
    assert.notOk(labels.indexOf('主题') >= 0, '编辑页 #' + (i + 1) + ' 不应再出现「主题」');
    const aria = v.querySelector('.rt-content').getAttribute('aria-label');
    assert.ok(aria.indexOf('书与笔') === 0, '编辑区无障碍标签同步更新：' + aria);
  });
});

test('列表图标：计划表的表格与流程图分别显示【表】【图】及类型色', function () {
  const db = RS.storage.makeDefaultDb();
  RS.model.createTable(db);
  RS.model.createFlowchart(db);
  const app = fakeApp15(db);

  let view = RS.views.plans(app);
  view.querySelectorAll('.segmented button')[0].click();
  view = RS.views.plans(app);
  let icon = view.querySelector('.doc-row .type-icon');
  assert.equal(icon.textContent, '表', '表格文件使用【表】图标');
  assert.ok(icon.classList.contains('type-table'), '表格图标使用 table 类型色');

  view.querySelectorAll('.segmented button')[1].click();
  view = RS.views.plans(app);
  icon = view.querySelector('.doc-row .type-icon');
  assert.equal(icon.textContent, '图', '流程图文件使用【图】图标');
  assert.ok(icon.classList.contains('type-flowchart'), '流程图图标使用 flowchart 类型色');
  view.querySelectorAll('.segmented button')[0].click();
});
