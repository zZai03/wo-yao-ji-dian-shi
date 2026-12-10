// 缩放看全景：表格与流程图编辑器测试
const M23 = RS.model;
const S23 = RS.storage;

function fakeApp23(db) {
  return {
    db: db,
    save: function () {},
    rerender: function () {},
    go: function () {},
    back: function () {},
    home: function () {}
  };
}

function zoomBtns(group) {
  const list = Array.from(group.querySelectorAll('button'));
  return {
    dec: list.find(function (b) { return b.textContent === '－'; }),
    inc: list.find(function (b) { return b.textContent === '＋'; }),
    fit: list.find(function (b) { return b.textContent === '适应'; })
  };
}

test('缩放：表格编辑器可放大缩小，百分比与表格缩放联动', function () {
  const db = S23.makeDefaultDb();
  const t = M23.createTable(db);
  const app = fakeApp23(db);
  const view = RS.views.plansTable(app, { id: t.id });
  document.body.append(view);

  const group = view.querySelector('.zoom-group');
  assert.ok(group, '工具栏应包含缩放控件');
  const label = group.querySelector('.zoom-label');
  assert.equal(label.textContent, '100%');
  const btns = zoomBtns(group);
  const sheet = view.querySelector('.sheet');

  btns.inc.click();
  assert.equal(label.textContent, '110%');
  assert.equal(sheet.style.zoom, '1.1');
  btns.dec.click();
  btns.dec.click();
  assert.equal(label.textContent, '90%');
  assert.equal(parseFloat(sheet.style.zoom), 0.9);

  btns.fit.click();
  const pct = parseInt(label.textContent, 10);
  assert.ok(pct >= 30 && pct <= 100, '适应后的比例应在合理范围');
  assert.equal(parseFloat(sheet.style.zoom), pct / 100);

  const addRow = Array.from(view.querySelectorAll('.tool-btn')).find(function (b) { return b.textContent === '＋ 行'; });
  addRow.click();
  const sheet2 = view.querySelector('.sheet');
  assert.equal(parseFloat(sheet2.style.zoom), pct / 100, '增删行列重建后仍保持缩放');
  view.remove();
});

test('缩放：流程图编辑器可放大，并以适应按钮显示全景', function () {
  const db = S23.makeDefaultDb();
  const f = M23.createFlowchart(db);
  M23.addNode(f, 0, 0, '起点');
  M23.addNode(f, 1000, 800, '终点');
  const app = fakeApp23(db);
  const view = RS.views.plansFlow(app, { id: f.id });
  document.body.append(view);

  const group = view.querySelector('.zoom-group');
  assert.ok(group);
  const label = group.querySelector('.zoom-label');
  const canvas = view.querySelector('.flow-canvas');
  const wrap = view.querySelector('.flow-wrap');
  assert.equal(label.textContent, '100%');

  const btns = zoomBtns(group);
  btns.inc.click();
  assert.equal(label.textContent, '110%');
  assert.equal(canvas.style.zoom, '1.1');

  btns.fit.click();
  const pct = parseInt(label.textContent, 10);
  assert.ok(pct < 100, '大画布应缩小以显示全景');
  assert.ok(pct >= 30, '缩放不低于下限');
  assert.equal(parseFloat(canvas.style.zoom), pct / 100);
  assert.ok(wrap.scrollLeft >= 0 && wrap.scrollTop >= 0);
  view.remove();
});
