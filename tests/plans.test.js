// 阶段3：计划表·表格模型与导出测试
const M3 = RS.model;
const S3 = RS.storage;

function freshDb3() { return S3.makeDefaultDb(); }

test('表格：新建默认 6 行 4 列且全部为空', function () {
  const db = freshDb3();
  const t = M3.createTable(db);
  assert.equal(t.cells.length, 6);
  assert.equal(t.cells[0].length, 4);
  assert.ok(t.cells.every(function (row) { return row.every(function (v) { return v === ''; }); }));
  assert.equal(db.plans.tables.length, 1);
});

test('表格：默认命名自动递增且不重复', function () {
  const db = freshDb3();
  const a = M3.createTable(db);
  const b = M3.createTable(db);
  assert.equal(a.name, '表格 1');
  assert.equal(b.name, '表格 2');
  M3.renameDoc(a, '自定义名');
  const c = M3.createTable(db);
  assert.equal(c.name, '表格 1', '重命名后释放的默认名称可被复用');
});

test('表格：写入格子内容并可读回', function () {
  const db = freshDb3();
  const t = M3.createTable(db);
  const before = t.updatedAt;
  assert.ok(M3.setCell(t, 0, 0, '阶段'));
  assert.ok(M3.setCell(t, 1, 2, '完成评审'));
  assert.equal(t.cells[0][0], '阶段');
  assert.equal(t.cells[1][2], '完成评审');
  assert.ok(t.updatedAt >= before);
  assert.notOk(M3.setCell(t, 99, 0, 'x'), '越界写入应失败');
});

test('表格：增加行/列不破坏原有内容', function () {
  const db = freshDb3();
  const t = M3.createTable(db, 2, 2);
  M3.setCell(t, 0, 0, 'A');
  M3.setCell(t, 1, 1, 'B');
  M3.addRow(t);
  M3.addCol(t);
  assert.equal(t.cells.length, 3);
  assert.equal(t.cells[0].length, 3);
  assert.equal(t.cells[0][0], 'A');
  assert.equal(t.cells[1][1], 'B');
  assert.equal(t.cells[2][2], '', '新增格子为空');
});

test('表格：删除到只剩 1 行 1 列时受保护', function () {
  const db = freshDb3();
  const t = M3.createTable(db, 1, 1);
  assert.notOk(M3.removeRow(t));
  assert.notOk(M3.removeCol(t));
  assert.equal(t.cells.length, 1);
  assert.equal(t.cells[0].length, 1);
});

test('表格：删除表格同时清理其置顶', function () {
  const db = freshDb3();
  const t = M3.createTable(db);
  M3.pinDoc(db, 'plans', 'table', t.id);
  assert.ok(M3.deleteTable(db, t.id));
  assert.equal(db.plans.tables.length, 0);
  assert.equal(db.pins.length, 0);
  assert.notOk(M3.deleteTable(db, t.id), '重复删除返回失败');
});

test('表格：刷新后内容完整保留（存储往返）', async function () {
  const db = freshDb3();
  const t = M3.createTable(db);
  M3.renameDoc(t, '年度目标');
  M3.setCell(t, 0, 1, '第一季度');
  const backend = S3.createMemoryBackend();
  await backend.save(JSON.stringify(db));
  const re = await S3.loadDb(backend);
  const t2 = re.db.plans.tables[0];
  assert.equal(t2.name, '年度目标');
  assert.equal(t2.cells[0][1], '第一季度');
  assert.equal(t2.cells.length, 6);
});

test('表格：空名称在重命名时被忽略', function () {
  const db = freshDb3();
  const t = M3.createTable(db);
  const old = t.name;
  M3.renameDoc(t, '   ');
  assert.equal(t.name, old, '空白名称不应覆盖原名');
  M3.renameDoc(t, ' 新名 ');
  assert.equal(t.name, '新名', '名称应去除首尾空格');
});

test('表格：列号按 A/B/C… 递增，超过 Z 后进位 AA/AB', function () {
  assert.equal(RS.util.colLabel(0), 'A');
  assert.equal(RS.util.colLabel(3), 'D');
  assert.equal(RS.util.colLabel(25), 'Z');
  assert.equal(RS.util.colLabel(26), 'AA');
  assert.equal(RS.util.colLabel(27), 'AB');
  assert.equal(RS.util.colLabel(51), 'AZ');
  assert.equal(RS.util.colLabel(52), 'BA');
});

test('导出：表格 PDF 内容构建包含全部文字', function () {
  const db = freshDb3();
  const t = M3.createTable(db, 2, 2);
  M3.renameDoc(t, '季度安排');
  M3.setCell(t, 0, 0, '目标');
  M3.setCell(t, 1, 1, '复盘');
  const sheet = RS.printers.buildPrintTable(t);
  assert.equal(sheet.querySelector('.print-title').textContent, '季度安排');
  const tds = sheet.querySelectorAll('.print-table td');
  assert.equal(tds.length, 4);
  assert.equal(tds[0].textContent, '目标');
  assert.equal(tds[3].textContent, '复盘');
});
