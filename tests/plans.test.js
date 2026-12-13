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

test('导出：表格绘制为图片，包含标题、全部文字与单元格底色', function () {
  const db = freshDb3();
  const t = M3.createTable(db, 2, 2);
  M3.renameDoc(t, '季度安排');
  M3.setCell(t, 0, 0, '目标');
  M3.setCell(t, 1, 1, '复盘');
  M3.setCellBg(t, 0, 1, '#eaf1f7');

  const lay = RS.printers.tableLayout(t);
  assert.equal(lay.title, '季度安排');
  assert.ok(lay.width > 0 && lay.height > 0);
  function textOf(cell) {
    return cell.lines.map(function (line) { return line.map(function (p) { return p.text; }).join(''); }).join('\n');
  }
  assert.equal(lay.cells.length, 2);
  assert.equal(textOf(lay.cells[0][0]), '目标');
  assert.equal(textOf(lay.cells[1][1]), '复盘');

  const out = RS.printers.renderTableExport(t);
  assert.equal(out.canvas.tagName, 'CANVAS', '导出内容为位图');
  assert.ok(out.width > 0 && out.height > 0);
  const data = out.canvas.getContext('2d').getImageData(0, 0, out.canvas.width, out.canvas.height).data;
  let bgPixels = 0;
  let whitePixels = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i] === 234 && data[i + 1] === 241 && data[i + 2] === 247) bgPixels++;
    if (data[i] === 255 && data[i + 1] === 255 && data[i + 2] === 255) whitePixels++;
  }
  assert.ok(bgPixels > 40, '单元格底色绘制到导出图片');
  assert.ok(whitePixels > bgPixels, '未设底色的区域保持白底');
});

test('导出：PDF 为单页图片，文件名仅保留名称', function () {
  const db = freshDb3();
  const t = M3.createTable(db, 1, 1);
  M3.renameDoc(t, '月度/计划:2026');
  const out = RS.printers.renderTableExport(t);
  const bytes = RS.printers.pdfFromCanvas(out.canvas, out.width, out.height);
  function asText(u8) {
    let s = '';
    for (let i = 0; i < u8.length; i += 4096) {
      s += String.fromCharCode.apply(null, u8.subarray(i, Math.min(u8.length, i + 4096)));
    }
    return s;
  }
  const text = asText(bytes);
  assert.equal(text.slice(0, 8), '%PDF-1.4');
  assert.ok(text.indexOf('%%EOF') >= 0);
  assert.ok(text.indexOf('/Subtype /Image') >= 0, '内容为一张图片');
  assert.ok(text.indexOf('/DCTDecode') >= 0, '使用 JPEG 压缩');
  assert.ok(text.indexOf('/MediaBox') >= 0);
  assert.equal(text.indexOf('/Title'), -1, '不写入多余元数据');
  assert.equal(RS.printers.pdfFilename('月度/计划:2026'), '月度计划2026.pdf');
  assert.equal(RS.printers.pdfFilename('   '), '未命名.pdf');
});

test('导出：先预览图片，取消不下载，确认后下载 PDF', function () {
  const db = freshDb3();
  const t = M3.createTable(db, 1, 1);
  M3.setCell(t, 0, 0, '内容');
  const app = { db: db, save: function () {}, rerender: function () {}, go: function () {}, back: function () {}, home: function () {} };
  const view = RS.views.plansTable(app, { id: t.id });
  document.body.append(view);

  const got = [];
  const real = RS.util.downloadBlob;
  RS.util.downloadBlob = function (name, blob) { got.push({ name: name, blob: blob }); };
  try {
    const btn = Array.from(view.querySelectorAll('.tool-btn')).find(function (b) { return b.textContent === '导出 PDF'; });
    assert.ok(btn, '工具栏提供导出按钮');
    btn.click();
    let modal = document.querySelector('#modal-layer .modal-sheet');
    assert.ok(modal, '导出前弹出预览');
    assert.equal(modal.querySelector('.modal-title').textContent, '导出 PDF');
    const img = modal.querySelector('.export-preview');
    assert.ok(img && img.src.indexOf('data:image/png') === 0, '预览为生成的图片');
    assert.equal(got.length, 0, '未确认前不下载');
    const actions = Array.from(modal.querySelectorAll('.modal-btn'));
    assert.deep(actions.map(function (b) { return b.textContent; }), ['取消', '下载']);

    actions[0].click();
    assert.equal(got.length, 0, '取消后不下载');
    assert.equal(document.querySelector('#modal-layer .modal-sheet'), null, '取消后关闭预览');

    btn.click();
    modal = document.querySelector('#modal-layer .modal-sheet');
    modal.querySelector('.modal-btn.primary').click();
    assert.equal(got.length, 1, '点击下载后生成文件');
    assert.equal(got[0].name, '表格 1.pdf', '文件名只使用表格名称');
    assert.equal(got[0].blob.type, 'application/pdf');
    assert.ok(got[0].blob.size > 500, 'PDF 内容非空');
  } finally {
    RS.util.downloadBlob = real;
  }
  view.remove();
});

test('表格：单元格底色默认为空，可按格设置/清除且非法值被拒绝', function () {
  const db = freshDb3();
  const t = M3.createTable(db);
  assert.equal(M3.getCellBg(t, 0, 0), '', '新表格单元格默认无底色');
  assert.deep(t.cellBg, {});
  const before = t.updatedAt;
  assert.ok(M3.setCellBg(t, 0, 1, '#EEF5EA'));
  assert.equal(M3.getCellBg(t, 0, 1), '#eef5ea', '合法底色统一存为小写');
  assert.equal(M3.getCellBg(t, 0, 0), '', '未设置的单元格不受影响');
  assert.ok(t.updatedAt >= before);
  assert.ok(M3.setCellBg(t, 0, 1, ''));
  assert.equal(M3.getCellBg(t, 0, 1), '', '空串清除该单元格底色');
  assert.ok(M3.setCellBg(t, 1, 2, '#e9f3f1'));
  assert.notOk(M3.setCellBg(t, 0, 1, 'red'), '颜色名不接受');
  assert.notOk(M3.setCellBg(t, 0, 1, '#12345'), '位数不足拒绝');
  assert.notOk(M3.setCellBg(t, 0, 1, '#1234567'), '位数超出拒绝');
  assert.notOk(M3.setCellBg(t, 99, 0, '#e9f3f1'), '越界单元格拒绝');
  assert.equal(M3.getCellBg(t, 1, 2), '#e9f3f1', '非法值不改变原底色');
  assert.equal(Object.keys(t.cellBg).length, 1, '非法写入不产生新键');
});

test('表格：删行删列时越界的单元格底色同步清理', function () {
  const db = freshDb3();
  const t = M3.createTable(db, 2, 2);
  M3.setCellBg(t, 0, 0, '#faf6ec');
  M3.setCellBg(t, 1, 1, '#eef5ea');
  M3.removeRow(t);
  assert.equal(M3.getCellBg(t, 0, 0), '#faf6ec', '保留行内的底色不丢');
  assert.notOk('1:1' in t.cellBg, '被删行的底色清理');
  M3.setCellBg(t, 0, 1, '#eaf1f7');
  M3.removeCol(t);
  assert.equal(Object.keys(t.cellBg).length, 1, '被删列的底色清理');
  assert.equal(M3.getCellBg(t, 0, 0), '#faf6ec');
});

test('表格：单元格底色随存储往返保留，载入时清理非法与越界底色', async function () {
  const db = freshDb3();
  const t = M3.createTable(db, 2, 2);
  M3.setCellBg(t, 0, 1, '#faf6ec');
  const backend = S3.createMemoryBackend();
  await backend.save(JSON.stringify(db));
  const re = await S3.loadDb(backend);
  assert.equal(M3.getCellBg(re.db.plans.tables[0], 0, 1), '#faf6ec');

  const bad = S3.normalizeDb({
    plans: {
      tables: [{
        id: 'x', name: '坏底色', bg: '#eef5ea',
        cells: [['a', 'b'], ['c', 'd']],
        cellBg: { '0:0': 'red', '0:1': '#EEF5EA', '1:5': '#faf6ec', '2:0': '#faf6ec', 'x:y': '#faf6ec', '1:1': 12 }
      }]
    }
  });
  const nt = bad.plans.tables[0];
  assert.deep(nt.cellBg, { '0:1': '#eef5ea' }, '仅保留合法且范围内的单元格底色');
  assert.equal(nt.bg, undefined, '旧整表底色字段不再保留');
});

test('表格：选中单元格后可从底色盘点选或恢复默认，各格互不影响', function () {
  const db = freshDb3();
  const t = M3.createTable(db, 2, 2);
  let saves = 0;
  const app = { db: db, save: function () { saves++; }, rerender: function () {}, go: function () {}, back: function () {}, home: function () {} };
  const view = RS.views.plansTable(app, { id: t.id });
  document.body.append(view);
  const tdA = view.querySelector('td[data-r="0"][data-c="0"]');
  const tdB = view.querySelector('td[data-r="1"][data-c="1"]');
  const btn = view.querySelector('.cell-bg-btn');
  assert.ok(btn, '工具条提供单元格底色按钮');

  btn.click();
  assert.notOk(view.querySelector('.cell-bg-palette'), '未选单元格时不弹色盘');

  tdA.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse', button: 0, pointerId: 73 }));
  btn.click();
  const palette = view.querySelector('.cell-bg-palette');
  assert.ok(palette, '点选单元格后弹出色盘');
  assert.equal(palette.querySelectorAll('.cell-bg-swatch').length, 9, '8 种低调底色 + 默认');
  assert.ok(palette.querySelector('[data-color=""].active'), '该格无底色时「默认」项激活');

  document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse', button: 0, pointerId: 74 }));
  assert.notOk(view.querySelector('.cell-bg-palette'), '点击色盘外部自动关闭');

  btn.click();
  view.querySelector('.cell-bg-palette [data-color="#eef5ea"]').click();
  assert.equal(M3.getCellBg(t, 0, 0), '#eef5ea', '点选写入该单元格底色');
  assert.ok(saves >= 1, '换底色后触发保存');
  assert.equal(tdA.style.backgroundColor, 'rgb(238, 245, 234)', '单元格背景即时生效');
  assert.equal(view.querySelector('.cell-bg-dot').style.backgroundColor, 'rgb(238, 245, 234)', '按钮色点显示当前格底色');
  assert.notOk(view.querySelector('.cell-bg-palette'), '选色后色盘关闭');

  tdB.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse', button: 0, pointerId: 75 }));
  assert.equal(view.querySelector('.cell-bg-dot').style.backgroundColor, '', '切到无底色单元格时色点回到空态');
  btn.click();
  view.querySelector('.cell-bg-palette [data-color="#f8eeea"]').click();
  assert.equal(M3.getCellBg(t, 1, 1), '#f8eeea');
  assert.equal(tdA.style.backgroundColor, 'rgb(238, 245, 234)', '其他单元格底色不受影响');
  assert.equal(tdB.style.backgroundColor, 'rgb(248, 238, 234)');

  btn.click();
  view.querySelector('.cell-bg-palette [data-color=""]').click();
  assert.equal(M3.getCellBg(t, 1, 1), '', '可恢复该单元格默认无底色');
  assert.equal(tdB.style.backgroundColor, '', '恢复后该格背景移除');
  view.remove();
});

test('导出：单元格底色按格铺到图片，未设色的格子保持白底', function () {
  const db = freshDb3();
  const t = M3.createTable(db, 1, 2);
  M3.setCellBg(t, 0, 1, '#eaf1f7');
  const lay = RS.printers.tableLayout(t);
  assert.ok(lay.bg['0:1'] === '#eaf1f7');
  assert.equal(lay.bg['0:0'], undefined);
  const out = RS.printers.renderTableExport(t);
  const data = out.canvas.getContext('2d').getImageData(0, 0, out.canvas.width, out.canvas.height).data;
  let coloredLeft = 0;
  let coloredRight = 0;
  const mid = (26 + lay.colW[0]) * (out.canvas.width / out.width);
  for (let y = 0; y < out.canvas.height; y++) {
    for (let x = 0; x < out.canvas.width; x++) {
      const i = (y * out.canvas.width + x) * 4;
      if (data[i] === 234 && data[i + 1] === 241 && data[i + 2] === 247) {
        if (x < mid) coloredLeft++;
        else coloredRight++;
      }
    }
  }
  assert.equal(coloredLeft, 0, '左格未设色不铺底色');
  assert.ok(coloredRight > 40, '右格底色绘入图片');
});
