// 新建文件流程：四个功能区先弹窗命名，取消不创建，完成创建并回到功能区页面
function cfApp(db) {
  return {
    db: db,
    saveCount: 0,
    rerenderCount: 0,
    goCount: 0,
    save: function () { this.saveCount++; },
    rerender: function () { this.rerenderCount++; },
    go: function () { this.goCount++; },
    back: function () {},
    home: function () {}
  };
}

function cfModal() {
  return document.querySelector('#modal-layer .modal-sheet');
}

function cfButtons(modal) {
  return Array.from(modal.querySelectorAll('.modal-btn'));
}

function cfTick() {
  return new Promise(function (r) { setTimeout(r, 0); });
}

function cfCreateBtn(view) {
  return view.querySelector('.create-btn');
}

test('新建：计划表弹窗默认命名，取消不创建，完成按名称创建并回到列表', async function () {
  const db = RS.storage.makeDefaultDb();
  const app = cfApp(db);
  const view = RS.views.plans(app);
  view.querySelectorAll('.segmented button')[0].click();
  document.body.append(view);

  const btn = cfCreateBtn(view);
  const baseRerender = app.rerenderCount;
  assert.equal(btn.textContent, '＋ 新建表格');
  btn.click();
  let modal = cfModal();
  assert.ok(modal, '点击新建先弹出命名窗口');
  assert.equal(modal.querySelector('.modal-title').textContent, '新建表格');
  assert.equal(modal.querySelector('.text-input').value, '表格 1', '预填默认名称');
  assert.deep(cfButtons(modal).map(function (b) { return b.textContent; }), ['取消', '完成']);

  cfButtons(modal)[0].click();
  await cfTick();
  assert.equal(db.plans.tables.length, 0, '取消后不创建文件');
  assert.equal(app.saveCount, 0);
  assert.equal(cfModal(), null);

  btn.click();
  modal = cfModal();
  modal.querySelector('.text-input').value = '周计划';
  cfButtons(modal)[1].click();
  await cfTick();
  assert.equal(db.plans.tables.length, 1);
  assert.equal(db.plans.tables[0].name, '周计划', '完成时使用输入的名称');
  assert.equal(app.saveCount, 1);
  assert.equal(app.rerenderCount - baseRerender, 1, '回到计划表功能区页面');
  assert.equal(app.goCount, 0, '不直接跳进编辑器');
  view.remove();
});

test('新建：省记本两个页签都可取消或按默认名完成', async function () {
  const db = RS.storage.makeDefaultDb();
  const app = cfApp(db);
  const view = RS.views.study(app);
  view.querySelectorAll('.segmented button')[0].click();
  document.body.append(view);

  const btn = cfCreateBtn(view);
  const baseRerender = app.rerenderCount;
  btn.click();
  cfButtons(cfModal())[0].click();
  await cfTick();
  assert.equal(db.study.lessons.length, 0, '取消不创建吃一堑');

  btn.click();
  const modal = cfModal();
  assert.equal(modal.querySelector('.text-input').value, '吃一堑 1');
  cfButtons(modal)[1].click();
  await cfTick();
  assert.equal(db.study.lessons.length, 1);
  assert.equal(db.study.lessons[0].name, '吃一堑 1');
  assert.equal(app.rerenderCount - baseRerender, 1);
  assert.equal(app.goCount, 0);

  view.querySelectorAll('.segmented button')[1].click();
  btn.click();
  const modal2 = cfModal();
  assert.equal(modal2.querySelector('.text-input').value, '惑与解 1');
  modal2.querySelector('.text-input').value = '为什么';
  cfButtons(modal2)[1].click();
  await cfTick();
  assert.equal(db.study.qas.length, 1);
  assert.equal(db.study.qas[0].name, '为什么');
  view.remove();
});

test('新建：感悟集取消不创建，完成按名称创建并留在感悟集页面', async function () {
  const db = RS.storage.makeDefaultDb();
  const app = cfApp(db);
  const view = RS.views.feelings(app);
  document.body.append(view);

  const btn = cfCreateBtn(view);
  assert.equal(btn.textContent, '＋ 新建感悟集');
  btn.click();
  cfButtons(cfModal())[0].click();
  await cfTick();
  assert.equal(db.feelings.length, 0);

  btn.click();
  const modal = cfModal();
  assert.equal(modal.querySelector('.modal-title').textContent, '新建感悟集');
  modal.querySelector('.text-input').value = '今日所想';
  cfButtons(modal)[1].click();
  await cfTick();
  assert.equal(db.feelings.length, 1);
  assert.equal(db.feelings[0].name, '今日所想');
  assert.equal(app.rerenderCount, 1);
  assert.equal(app.goCount, 0, '停留在感悟集功能区');
  view.remove();
});

test('新建：收藏夹与收藏条目均可取消或完成命名', async function () {
  const db = RS.storage.makeDefaultDb();
  const app = cfApp(db);
  const view = RS.views.favorites(app);
  document.body.append(view);

  const addCol = Array.from(view.querySelectorAll('.primary-btn')).find(function (b) { return b.textContent === '＋ 收藏夹'; });
  const addItem = Array.from(view.querySelectorAll('.primary-btn')).find(function (b) { return b.textContent === '＋ 收藏'; });
  assert.ok(addCol && addItem, '收藏夹页面提供两个新建入口');

  addCol.click();
  assert.equal(cfModal().querySelector('.text-input').value, '收藏夹 1');
  cfButtons(cfModal())[0].click();
  await cfTick();
  assert.equal(db.favorites.nodes.root.children.length, 0, '取消不创建收藏夹');

  addCol.click();
  let modal = cfModal();
  modal.querySelector('.text-input').value = '资料';
  cfButtons(modal)[1].click();
  await cfTick();
  assert.equal(db.favorites.nodes.root.children.length, 1);
  const col = db.favorites.nodes[db.favorites.nodes.root.children[0]];
  assert.equal(col.name, '资料');

  addItem.click();
  modal = cfModal();
  assert.equal(modal.querySelector('.text-input').value, '新收藏 1');
  cfButtons(modal)[1].click();
  await cfTick();
  assert.equal(db.favorites.nodes.root.children.length, 2, '收藏条目创建在根收藏夹');
  const item = db.favorites.nodes[db.favorites.nodes.root.children[1]];
  assert.equal(item.name, '新收藏 1');
  assert.equal(app.rerenderCount, 2);
  assert.equal(app.goCount, 0, '新建后留在收藏夹页面');
  view.remove();
});
