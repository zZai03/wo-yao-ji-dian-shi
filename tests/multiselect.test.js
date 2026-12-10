// 四大功能区多选删除：菜单入口、选择模式与批量删除
function msApp(db) {
  return {
    db: db,
    saveCount: 0,
    rerenderCount: 0,
    save: function () { this.saveCount++; },
    rerender: function () { this.rerenderCount++; },
    go: function () {},
    back: function () {},
    home: function () {},
    saveNow: function () { return Promise.resolve(); }
  };
}

function msMenu(label) {
  const items = Array.from(document.querySelectorAll('#modal-layer .menu-item'));
  return items.find(function (b) { return b.textContent === label; });
}

function msEnter(view, index) {
  const row = view.querySelectorAll('.doc-row')[index || 0];
  assert.ok(row, '存在可操作的文档行');
  row.querySelector('.doc-actions .icon-btn[title="更多操作"]').click();
  const multi = msMenu('多选');
  assert.ok(multi, '更多操作菜单中应包含「多选」');
  multi.click();
}

async function msDelete(view) {
  const del = view.querySelector('.multi-delete');
  assert.ok(del && !del.disabled, '批量删除按钮处于可用状态');
  del.click();
  const btn = document.querySelector('#modal-layer .modal-btn.danger');
  assert.ok(btn, '出现批量删除确认框');
  btn.click();
  await new Promise(function (r) { setTimeout(r, 0); });
}

test('多选删除：闻道录可进入选择模式，取消不删除，批量删除选中项并清理置顶', async function () {
  const db = RS.storage.makeDefaultDb();
  const a = RS.model.createFeeling(db); a.name = '甲';
  const b = RS.model.createFeeling(db); b.name = '乙';
  const c = RS.model.createFeeling(db); c.name = '丙';
  RS.model.pinDoc(db, 'feelings', 'feeling', a.id);
  const app = msApp(db);
  const view = RS.views.feelings(app);
  document.body.append(view);

  msEnter(view);
  const list = view.querySelector('.doc-list');
  assert.ok(list.classList.contains('select-mode'), '列表进入多选模式');
  assert.ok(view.classList.contains('selecting'), '视图进入选择状态');
  assert.equal(view.querySelectorAll('.select-check').length, 3);
  const count = view.querySelector('.multi-count');
  const del = view.querySelector('.multi-delete');
  assert.equal(count.textContent, '已选 0 项');
  assert.ok(del.disabled, '未选择时删除按钮不可用');

  let rows = view.querySelectorAll('.doc-row');
  rows[0].click();
  rows[0].click();
  assert.equal(count.textContent, '已选 0 项', '再次点击可取消选择');
  rows[0].click();
  rows[2].click();
  assert.equal(count.textContent, '已选 2 项');
  assert.notOk(del.disabled);

  view.querySelector('.multi-bar .tool-btn:last-child').click();
  assert.notOk(list.classList.contains('select-mode'), '取消后退出多选模式');
  assert.equal(db.feelings.length, 3, '取消不删除任何内容');
  assert.equal(view.querySelector('.multi-bar'), null);

  msEnter(view);
  rows = view.querySelectorAll('.doc-row');
  Array.from(rows).forEach(function (r) { r.click(); });
  assert.equal(view.querySelector('.multi-count').textContent, '已选 3 项');
  await msDelete(view);
  assert.equal(db.feelings.length, 0, '批量删除后全部移除');
  assert.equal(db.pins.length, 0, '被删除文件的置顶同步清理');
  assert.ok(app.saveCount >= 1);
  assert.ok(app.rerenderCount >= 1);
  view.remove();
});

test('多选删除：计划表仅删除当前页签的文件，流程图不受影响', async function () {
  const db = RS.storage.makeDefaultDb();
  const t1 = RS.model.createTable(db);
  const t2 = RS.model.createTable(db);
  const f = RS.model.createFlowchart(db);
  RS.model.pinDoc(db, 'plans', 'table', t1.id);
  const app = msApp(db);
  const first = RS.views.plans(app);
  first.querySelectorAll('.segmented button')[0].click();
  first.remove();
  const view = RS.views.plans(app);
  document.body.append(view);

  msEnter(view);
  view.querySelector('.multi-bar .tool-btn').click();
  assert.equal(view.querySelector('.multi-count').textContent, '已选 2 项');
  await msDelete(view);
  assert.equal(db.plans.tables.length, 0);
  assert.equal(db.plans.flowcharts.length, 1, '流程图未被误删');
  assert.equal(db.plans.flowcharts[0].id, f.id);
  assert.equal(db.pins.length, 0, '表格置顶被清理');
  void t2;
  view.remove();
});

test('多选删除：省记本按当前页签批量删除，另一页签保留', async function () {
  const db = RS.storage.makeDefaultDb();
  const l1 = RS.model.createLesson(db);
  const l2 = RS.model.createLesson(db);
  const q = RS.model.createQa(db);
  const app = msApp(db);
  const first = RS.views.study(app);
  first.querySelectorAll('.segmented button')[0].click();
  first.remove();
  const view = RS.views.study(app);
  document.body.append(view);

  msEnter(view);
  assert.equal(view.querySelectorAll('.doc-row').length, 2);
  view.querySelector('.multi-bar .tool-btn').click();
  await msDelete(view);
  assert.equal(db.study.lessons.length, 0);
  assert.equal(db.study.qas.length, 1, '惑与解页签内容保留');
  assert.equal(db.study.qas[0].id, q.id);
  void l1; void l2;
  view.remove();
});

test('多选删除：收藏夹批量删除子项，children 与节点同步清理', async function () {
  const db = RS.storage.makeDefaultDb();
  const col = RS.model.createCollection(db, 'root');
  const i1 = RS.model.createItem(db, 'root');
  const i2 = RS.model.createItem(db, 'root');
  RS.model.pinDoc(db, 'favorites', 'node', i1.id);
  const app = msApp(db);
  const view = RS.views.favorites(app);
  document.body.append(view);

  msEnter(view);
  view.querySelector('.multi-bar .tool-btn').click();
  await msDelete(view);
  assert.equal(db.favorites.nodes.root.children.length, 0);
  assert.equal(Object.keys(db.favorites.nodes).length, 1, '仅保留根收藏夹');
  assert.equal(db.pins.length, 0);
  void col; void i2;
  view.remove();
});
