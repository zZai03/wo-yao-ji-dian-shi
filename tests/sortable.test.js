// 拖拽排序：模型重排与长按拖拽 DOM 测试
const M21 = RS.model;
const S21 = RS.storage;

test('排序：reorderByIds 按新顺序原地重排，未列出的项保留在末尾', function () {
  const list = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  assert.ok(M21.reorderByIds(list, ['c', 'a', 'b']));
  assert.deep(list.map(function (d) { return d.id; }), ['c', 'a', 'b']);
  assert.ok(M21.reorderByIds(list, ['b', 'a']));
  assert.deep(list.map(function (d) { return d.id; }), ['b', 'a', 'c']);
  assert.notOk(M21.reorderByIds(list, 'bad'));
});

function fakeApp21(db) {
  const app = {
    db: db,
    saveCount: 0,
    goCount: 0,
    save: function () { app.saveCount++; },
    rerender: function () {},
    go: function () { app.goCount++; },
    back: function () {},
    home: function () {}
  };
  return app;
}

async function longPressDrag(row, targetY) {
  const box = row.getBoundingClientRect();
  const base = { bubbles: true, pointerType: 'mouse', button: 0, pointerId: 41 };
  row.dispatchEvent(new PointerEvent('pointerdown', Object.assign({ clientX: box.left + 20, clientY: box.top + box.height / 2 }, base)));
  await new Promise(function (r) { setTimeout(r, 420); });
  row.dispatchEvent(new PointerEvent('pointermove', Object.assign({ clientX: box.left + 20, clientY: targetY }, base)));
  row.dispatchEvent(new PointerEvent('pointerup', Object.assign({ clientX: box.left + 20, clientY: targetY }, base)));
}

test('排序：长按鼠标拖动改变列表顺序并写入数据，不误触打开', async function () {
  const db = S21.makeDefaultDb();
  M21.createFeeling(db).name = '甲';
  M21.createFeeling(db).name = '乙';
  M21.createFeeling(db).name = '丙';
  const app = fakeApp21(db);
  const view = RS.views.feelings(app);
  document.body.append(view);

  let rows = view.querySelectorAll('.doc-row');
  const initial = Array.from(rows).map(function (r) { return r.querySelector('.doc-name').textContent; });
  assert.equal(initial.length, 3);
  const idsBefore = db.feelings.map(function (d) { return d.id; });

  const last = rows[rows.length - 1].getBoundingClientRect();
  await longPressDrag(rows[0], last.bottom - 4);

  rows = view.querySelectorAll('.doc-row');
  const after = Array.from(rows).map(function (r) { return r.querySelector('.doc-name').textContent; });
  assert.deep(after, initial.slice(1).concat(initial[0]), '拖动后 DOM 顺序更新');
  assert.deep(db.feelings.map(function (d) { return d.id; }), idsBefore.slice(1).concat(idsBefore[0]), '数据数组同步新顺序');
  assert.ok(app.saveCount >= 1, '拖拽结果已保存');

  rows[rows.length - 1].dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
  assert.equal(app.goCount, 0, '拖拽结束后的点击不会误打开文档');
  view.remove();
});

async function quickMouseDrag(row, targetY) {
  const box = row.getBoundingClientRect();
  const base = { bubbles: true, pointerType: 'mouse', button: 0, pointerId: 42 };
  row.dispatchEvent(new PointerEvent('pointerdown', Object.assign({ clientX: box.left + 20, clientY: box.top + box.height / 2 }, base)));
  await new Promise(function (r) { setTimeout(r, 20); });
  row.dispatchEvent(new PointerEvent('pointermove', Object.assign({ clientX: box.left + 20, clientY: box.top + box.height / 2 + 20 }, base)));
  row.dispatchEvent(new PointerEvent('pointermove', Object.assign({ clientX: box.left + 20, clientY: targetY }, base)));
  row.dispatchEvent(new PointerEvent('pointerup', Object.assign({ clientX: box.left + 20, clientY: targetY }, base)));
}

test('排序：鼠标按下后移动即开始拖拽，无需保持完全静止等待', async function () {
  const db = S21.makeDefaultDb();
  M21.createFeeling(db).name = '甲';
  M21.createFeeling(db).name = '乙';
  M21.createFeeling(db).name = '丙';
  const app = fakeApp21(db);
  const view = RS.views.feelings(app);
  document.body.append(view);

  const rows = view.querySelectorAll('.doc-row');
  const before = Array.from(rows).map(function (r) { return r.querySelector('.doc-name').textContent; });
  const last = rows[rows.length - 1].getBoundingClientRect();
  await quickMouseDrag(rows[0], last.bottom - 4);

  const after = Array.from(view.querySelectorAll('.doc-row')).map(function (r) { return r.querySelector('.doc-name').textContent; });
  assert.deep(after, before.slice(1).concat(before[0]), '移动数像素后即完成拖拽换位');
  assert.ok(app.saveCount >= 1);
  view.remove();
});

test('排序：换位时相邻行带弹性滑动动画，落位后回弹', async function () {
  const db = S21.makeDefaultDb();
  M21.createFeeling(db).name = '甲';
  M21.createFeeling(db).name = '乙';
  M21.createFeeling(db).name = '丙';
  const app = fakeApp21(db);
  const view = RS.views.feelings(app);
  document.body.append(view);

  const rows = view.querySelectorAll('.doc-row');
  const dragging = rows[0];
  const last = rows[rows.length - 1].getBoundingClientRect();
  await quickMouseDrag(dragging, last.bottom - 4);

  const movedSibling = view.querySelectorAll('.doc-row')[1];
  const anims = movedSibling.getAnimations ? movedSibling.getAnimations() : [];
  assert.ok(anims.length >= 1, '被挤开的行有滑动动画');
  const timing = anims[0].effect && anims[0].effect.getTiming ? anims[0].effect.getTiming() : null;
  assert.ok(timing, '可读取动画参数');
  assert.ok(String(timing.easing).indexOf('cubic-bezier') >= 0, '使用弹性缓动：' + timing.easing);
  view.remove();
});

test('排序：原地点击仍正常打开文档', async function () {
  const db = S21.makeDefaultDb();
  M21.createFeeling(db).name = '甲';
  const app = fakeApp21(db);
  const view = RS.views.feelings(app);
  document.body.append(view);

  const row = view.querySelector('.doc-row');
  const box = row.getBoundingClientRect();
  const base = { bubbles: true, pointerType: 'mouse', button: 0, pointerId: 43 };
  row.dispatchEvent(new PointerEvent('pointerdown', Object.assign({ clientX: box.left + 20, clientY: box.top + 10 }, base)));
  await new Promise(function (r) { setTimeout(r, 420); });
  row.dispatchEvent(new PointerEvent('pointerup', Object.assign({ clientX: box.left + 20, clientY: box.top + 10 }, base)));
  row.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
  assert.equal(app.goCount, 1, '长按但未移动的点击不应被拖拽逻辑吞掉');
  view.remove();
});

test('排序：区内置顶行只能在置顶分组内移动', async function () {
  const db = S21.makeDefaultDb();
  const a = M21.createFeeling(db);
  a.name = '甲';
  M21.setAreaPin(a, true);
  const b = M21.createFeeling(db);
  b.name = '乙';
  const c = M21.createFeeling(db);
  c.name = '丙';
  const app = fakeApp21(db);
  const view = RS.views.feelings(app);
  document.body.append(view);

  let rows = view.querySelectorAll('.doc-row');
  assert.equal(rows[0].querySelector('.doc-name').textContent, '甲', '置顶行在最前');
  const last = rows[rows.length - 1].getBoundingClientRect();
  await longPressDrag(rows[0], last.bottom - 4);

  rows = view.querySelectorAll('.doc-row');
  assert.equal(rows[0].querySelector('.doc-name').textContent, '甲', '置顶行被限制在置顶分组，仍居首位');
  assert.deep(db.feelings.map(function (d) { return d.id; }), [a.id, c.id, b.id], '置顶项居首，未置顶项保持相对顺序');
  view.remove();
});

test('排序：reorderPins 按 pin key 顺序重排置顶列表，未列出的保留在末尾', function () {
  const db = S21.makeDefaultDb();
  const f1 = M21.createFeeling(db);
  f1.name = '甲';
  const f2 = M21.createFeeling(db);
  f2.name = '乙';
  const f3 = M21.createFeeling(db);
  f3.name = '丙';
  [f1, f2, f3].forEach(function (f) { M21.pinDoc(db, 'feelings', 'feeling', f.id); });
  const keys = db.pins.map(function (p) { return M21.pinKey(p); });
  assert.equal(keys.length, 3);
  assert.ok(M21.reorderPins(db, [keys[2], keys[0], keys[1]]));
  assert.deep(db.pins.map(function (p) { return p.docId; }), [f3.id, f1.id, f2.id]);
  assert.ok(M21.reorderPins(db, [keys[1]]));
  assert.deep(db.pins.map(function (p) { return p.docId; }), [f2.id, f3.id, f1.id], '未列出的项保持相对顺序在末尾');
  assert.notOk(M21.reorderPins(db, 'bad'));
});

test('排序：主页置顶区长按鼠标拖动改变置顶顺序并写回数据', async function () {
  const db = S21.makeDefaultDb();
  const f1 = M21.createFeeling(db);
  f1.name = '甲';
  const f2 = M21.createFeeling(db);
  f2.name = '乙';
  const f3 = M21.createFeeling(db);
  f3.name = '丙';
  [f1, f2, f3].forEach(function (f) { M21.pinDoc(db, 'feelings', 'feeling', f.id); });
  const app = fakeApp21(db);
  const view = RS.views.home(app);
  document.body.append(view);

  let rows = view.querySelectorAll('.pin-item');
  const initial = Array.from(rows).map(function (r) { return r.querySelector('.pin-item-title').textContent; });
  assert.deep(initial, ['甲', '乙', '丙'], '置顶区按置顶顺序列出');
  const last = rows[rows.length - 1].getBoundingClientRect();
  await quickMouseDrag(rows[0], last.bottom - 4);

  rows = view.querySelectorAll('.pin-item');
  assert.deep(
    Array.from(rows).map(function (r) { return r.querySelector('.pin-item-title').textContent; }),
    ['乙', '丙', '甲'],
    '拖动后 DOM 顺序更新'
  );
  assert.deep(db.pins.map(function (p) { return p.docId; }), [f2.id, f3.id, f1.id], '置顶数据同步新顺序');
  assert.ok(app.saveCount >= 1, '拖拽结果已保存');

  rows[rows.length - 1].dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
  assert.equal(app.goCount, 0, '拖拽结束后的点击不会误打开置顶文档');
  view.remove();
});

test('排序：收藏夹内条目拖拽后更新 children 顺序', async function () {
  const db = S21.makeDefaultDb();
  const c1 = M21.createCollection(db, 'root');
  c1.name = '一';
  const c2 = M21.createCollection(db, 'root');
  c2.name = '二';
  const c3 = M21.createItem(db, 'root');
  c3.name = '三';
  const app = fakeApp21(db);
  const view = RS.views.favorites(app);
  document.body.append(view);

  let rows = view.querySelectorAll('.doc-row');
  assert.deep(Array.from(rows).map(function (r) { return r.querySelector('.doc-name').textContent; }), ['一', '二', '三']);
  const last = rows[rows.length - 1].getBoundingClientRect();
  await longPressDrag(rows[0], last.bottom - 4);

  assert.deep(db.favorites.nodes.root.children, [c2.id, c3.id, c1.id], '收藏夹 children 按拖动顺序重排');
  assert.ok(app.saveCount >= 1);
  view.remove();
});
