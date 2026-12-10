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

test('省记本：标题、模块名与图标使用新命名', function () {
  const db = RS.storage.makeDefaultDb();
  RS.model.createLesson(db);
  RS.model.createQa(db);
  const app = fakeApp15(db);

  const view = RS.views.study(app);
  assert.equal(view.querySelector('.view-title').textContent, '省记本');
  const tabs = Array.from(view.querySelectorAll('.segmented button')).map(function (b) { return b.textContent; });
  assert.deep(tabs, ['吃一堑', '路漫漫']);
  const lessonRow = view.querySelector('.doc-row');
  assert.equal(lessonRow.querySelector('.type-icon').textContent, '堑', '吃一堑使用「堑」图标');

  const qaTabBtn = view.querySelectorAll('.segmented button')[1];
  qaTabBtn.click();
  const qaView = RS.views.study(app);
  const qaRow = qaView.querySelector('.doc-row');
  assert.equal(qaRow.querySelector('.type-icon').textContent, '问', '路漫漫仍使用「问」图标');
  assert.ok(qaView.querySelector('.segmented button.active').textContent === '路漫漫');
  view.querySelectorAll('.segmented button')[0].click();
});

test('闻道录：标题、图标与新建按钮使用新命名', function () {
  const db = RS.storage.makeDefaultDb();
  RS.model.createFeeling(db);
  const app = fakeApp15(db);
  const view = RS.views.feelings(app);
  assert.equal(view.querySelector('.view-title').textContent, '闻道录');
  assert.equal(view.querySelector('.doc-row .type-icon').textContent, '闻', '闻道录使用「闻」图标');
  assert.ok(view.querySelector('.create-btn').textContent.indexOf('闻道录') >= 0);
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
