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
