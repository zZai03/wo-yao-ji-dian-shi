// 阶段4：计划表·流程图 几何、模型与导出测试
const M4 = RS.model;
const S4 = RS.storage;
const G4 = RS.flowgeom;

function freshDb4() { return S4.makeDefaultDb(); }
function approx(a, b, eps) { return Math.abs(a - b) <= (eps == null ? 0.5 : eps); }

test('几何：水平相邻两框的连线贴边裁剪', function () {
  const a = { x: 0, y: 0, w: 100, h: 50 };
  const b = { x: 300, y: 0, w: 100, h: 50 };
  const s = G4.clipSegment(a, b);
  assert.ok(approx(s.x1, 100) && approx(s.y1, 25), '起点应在 A 右边框');
  assert.ok(approx(s.x2, 300) && approx(s.y2, 25), '终点应在 B 左边框');
});

test('几何：垂直相邻两框的连线贴边裁剪', function () {
  const a = { x: 0, y: 0, w: 100, h: 50 };
  const b = { x: 0, y: 300, w: 100, h: 50 };
  const s = G4.clipSegment(a, b);
  assert.ok(approx(s.x1, 50) && approx(s.y1, 50));
  assert.ok(approx(s.x2, 50) && approx(s.y2, 300));
});

test('几何：斜向连线裁剪到矩形边界', function () {
  const a = { x: 0, y: 0, w: 100, h: 50 };
  const b = { x: 300, y: 200, w: 100, h: 50 };
  const s = G4.clipSegment(a, b);
  assert.ok(approx(s.y1, 50), '起点应从 A 底边出发，实际 y1=' + s.y1);
  assert.ok(s.x1 > 50 && s.x1 < 100, '起点 x 应位于底边上');
  assert.ok(approx(s.y2, 200), '终点应落在 B 顶边');
});

test('几何：重叠框回退为框心连线（不出错）', function () {
  const a = { x: 0, y: 0, w: 100, h: 50 };
  const b = { x: 20, y: 10, w: 100, h: 50 };
  const s = G4.clipSegment(a, b);
  assert.ok(isFinite(s.x1) && isFinite(s.y1) && isFinite(s.x2) && isFinite(s.y2));
});

test('几何：文字换行按宽度切分（中文/英文/换行）', function () {
  assert.deep(G4.wrapText('一二三四五六', 42, 14), ['一二三', '四五六']);
  assert.deep(G4.wrapText('abcdef', 42, 14), ['abcde', 'f']);
  assert.deep(G4.wrapText('甲\n乙丙', 140, 14), ['甲', '乙丙']);
  assert.deep(G4.wrapText('', 100, 14), ['']);
});

test('流程图：新建默认命名并进入列表', function () {
  const db = freshDb4();
  const f = M4.createFlowchart(db);
  assert.equal(f.name, '流程图 1');
  assert.deep(f.nodes, []);
  assert.deep(f.edges, []);
  assert.equal(db.plans.flowcharts.length, 1);
});

test('流程图：添加框默认文字与位置，移动会更新坐标并防止负数', function () {
  const db = freshDb4();
  const f = M4.createFlowchart(db);
  const n = M4.addNode(f, 100, 80);
  assert.equal(n.text, '新阶段');
  assert.equal(n.x, 100);
  M4.moveNode(f, n.id, 350, 260);
  assert.equal(n.x, 350);
  M4.moveNode(f, n.id, -50, -20);
  assert.equal(n.x, 0, '坐标不应为负');
  assert.equal(n.y, 0);
});

test('流程图：箭头校验——正常添加、重复拒绝、自环拒绝、悬空拒绝', function () {
  const db = freshDb4();
  const f = M4.createFlowchart(db);
  const a = M4.addNode(f, 0, 0, 'A');
  const b = M4.addNode(f, 300, 0, 'B');
  const e = M4.addEdge(f, a.id, b.id, '通过');
  assert.ok(e);
  assert.equal(f.edges.length, 1);
  assert.notOk(M4.addEdge(f, a.id, b.id, '重复'), '重复箭头应被拒绝');
  assert.notOk(M4.addEdge(f, a.id, a.id, '自环'), '自环应被拒绝');
  assert.notOk(M4.addEdge(f, 'ghost', b.id, '悬空'), '悬空箭头应被拒绝');
});

test('流程图：删除框会级联删除相连箭头，其他箭头保留', function () {
  const db = freshDb4();
  const f = M4.createFlowchart(db);
  const a = M4.addNode(f, 0, 0, 'A');
  const b = M4.addNode(f, 200, 0, 'B');
  const c = M4.addNode(f, 400, 0, 'C');
  M4.addEdge(f, a.id, b.id, '1');
  M4.addEdge(f, b.id, c.id, '2');
  M4.deleteNode(f, b.id);
  assert.equal(f.nodes.length, 2);
  assert.equal(f.edges.length, 0, '相连箭头应被级联删除');
  const d = M4.addNode(f, 0, 200, 'D');
  M4.addEdge(f, a.id, d.id, '3');
  M4.deleteNode(f, c.id);
  assert.equal(f.edges.length, 1, '无关箭头应保留');
});

test('流程图：箭头文字可修改，支持多叉树结构', function () {
  const db = freshDb4();
  const f = M4.createFlowchart(db);
  const root = M4.addNode(f, 300, 0, '根');
  const l = M4.addNode(f, 100, 200, '左');
  const r = M4.addNode(f, 500, 200, '右');
  const e1 = M4.addEdge(f, root.id, l.id, '分支一');
  M4.addEdge(f, root.id, r.id, '分支二');
  assert.equal(f.edges.length, 2, '可创建多叉');
  M4.setEdgeLabel(f, e1.id, '改名后');
  assert.equal(e1.label, '改名后');
  M4.deleteEdge(f, e1.id);
  assert.equal(f.edges.length, 1);
});

test('流程图：删除流程图清理置顶', function () {
  const db = freshDb4();
  const f = M4.createFlowchart(db);
  M4.pinDoc(db, 'plans', 'flowchart', f.id);
  assert.ok(M4.deleteFlowchart(db, f.id));
  assert.equal(db.pins.length, 0);
});

test('流程图：刷新后节点与箭头完整保留（存储往返）', async function () {
  const db = freshDb4();
  const f = M4.createFlowchart(db);
  M4.renameDoc(f, '上线流程');
  const a = M4.addNode(f, 10, 20, '准备');
  const b = M4.addNode(f, 300, 200, '上线');
  M4.addEdge(f, a.id, b.id, '测试通过');
  const backend = S4.createMemoryBackend();
  await backend.save(JSON.stringify(db));
  const re = await S4.loadDb(backend);
  const f2 = re.db.plans.flowcharts[0];
  assert.equal(f2.name, '上线流程');
  assert.equal(f2.nodes.length, 2);
  assert.equal(f2.edges.length, 1);
  assert.equal(f2.edges[0].label, '测试通过');
});

test('流程图：箭头文字含换行时在编辑器中按多行渲染', function () {
  const db = freshDb4();
  const f = M4.createFlowchart(db);
  const a = M4.addNode(f, 0, 0, 'A');
  const b = M4.addNode(f, 300, 0, 'B');
  M4.addEdge(f, a.id, b.id, '第一行\n第二行\n第三行');
  const app = { db: db, save: function () {}, rerender: function () {}, go: function () {}, back: function () {}, home: function () {} };
  const view = RS.views.plansFlow(app, { id: f.id });
  document.body.append(view);
  const label = view.querySelector('.flow-edge-label');
  assert.ok(label, '应渲染箭头文字');
  const spans = label.querySelectorAll('tspan');
  assert.equal(spans.length, 3);
  assert.deep(Array.from(spans).map(function (s) { return s.textContent; }), ['第一行', '第二行', '第三行']);
  assert.equal(spans[1].getAttribute('dy'), '15', '换行以 dy 逐行堆叠');
  view.remove();
});

test('导出：流程图布局输出标题、节点与多行箭头文字', function () {
  const db = freshDb4();
  const f = M4.createFlowchart(db);
  M4.renameDoc(f, '发布计划');
  const a = M4.addNode(f, 0, 0, '开始');
  const b = M4.addNode(f, 300, 0, '结束');
  M4.addEdge(f, a.id, b.id, '第一步\n第二步');
  const lay = RS.printers.flowLayout(f);
  assert.equal(lay.title, '发布计划');
  assert.equal(lay.nodes.length, 2);
  assert.equal(lay.edges.length, 1);
  assert.deep(lay.edges[0].labelLines, ['第一步', '第二步'], '箭头文字逐行拆分');
  const texts = lay.nodes.map(function (n) { return n.lines.join(''); });
  assert.ok(texts.indexOf('开始') >= 0 && texts.indexOf('结束') >= 0);
  assert.ok(lay.width > 0 && lay.height > 0);
});

test('导出：流程图绘制为图片并可生成单页 PDF', function () {
  const db = freshDb4();
  const f = M4.createFlowchart(db);
  M4.renameDoc(f, '发布计划');
  const a = M4.addNode(f, 0, 0, '开始');
  const b = M4.addNode(f, 300, 0, '结束');
  M4.addEdge(f, a.id, b.id, '完成');
  const out = RS.printers.renderFlowExport(f);
  assert.equal(out.canvas.tagName, 'CANVAS', '导出内容为位图');
  const data = out.canvas.getContext('2d').getImageData(0, 0, out.canvas.width, out.canvas.height).data;
  let stroke = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i] === 159 && data[i + 1] === 199 && data[i + 2] === 195) stroke++;
  }
  assert.ok(stroke > 100, '节点边框与箭头绘入图片');
  const bytes = RS.printers.pdfFromCanvas(out.canvas, out.width, out.height);
  let head = '';
  for (let i = 0; i < 8; i++) head += String.fromCharCode(bytes[i]);
  assert.equal(head, '%PDF-1.4');
  assert.equal(RS.printers.pdfFilename(f.name), '发布计划.pdf', '文件名只使用流程图名称');
});

test('框底色：按框存色并可清除，载入旧数据时修复非法值', function () {
  const db = freshDb4();
  const f = M4.createFlowchart(db);
  const n = M4.addNode(f, 0, 0, 'A');
  assert.equal(n.bg, '', '新框默认无底色');
  assert.equal(M4.getNodeBg(f, n.id), '');
  assert.ok(M4.setNodeBg(f, n.id, '#F8EEEA'));
  assert.equal(M4.getNodeBg(f, n.id), '#f8eeea', '合法底色统一存为小写');
  assert.notOk(M4.setNodeBg(f, n.id, 'red'), '非法颜色被拒绝');
  assert.equal(M4.getNodeBg(f, n.id), '#f8eeea', '非法值不覆盖已有底色');
  assert.notOk(M4.setNodeBg(f, 'missing', '#ffffff'));
  assert.ok(M4.setNodeBg(f, n.id, ''));
  assert.equal(M4.getNodeBg(f, n.id), '', '可恢复默认无底色');

  const raw = S4.makeDefaultDb();
  raw.plans.flowcharts.push({
    id: 'f1', name: '旧图',
    nodes: [
      { id: 'n1', x: 0, y: 0, text: '甲', bg: '#EEF5EA' },
      { id: 'n2', x: 10, y: 10, text: '乙', bg: 'blue' },
      { id: 'n3', x: 20, y: 20, text: '丙' }
    ],
    edges: []
  });
  const norm = S4.normalizeDb(JSON.parse(JSON.stringify(raw)));
  const nf = norm.plans.flowcharts[0];
  assert.equal(nf.nodes[0].bg, '#eef5ea', '旧数据合法底色保留并小写化');
  assert.equal(nf.nodes[1].bg, '', '非法底色丢弃');
  assert.equal(nf.nodes[2].bg, '', '缺失底色补为空');
});

test('框底色：选中框后可打开色盘换色、恢复默认并写入数据', function () {
  const db = freshDb4();
  const f = M4.createFlowchart(db);
  const n = M4.addNode(f, 40, 40, '节点');
  let saves = 0;
  const app = {
    db: db, save: function () { saves++; }, rerender: function () {}, go: function () {}, back: function () {}, home: function () {}
  };
  const view = RS.views.plansFlow(app, { id: f.id });
  document.body.append(view);

  const nodeEl = view.querySelector('.flow-node');
  const base = { bubbles: true, pointerType: 'mouse', button: 0, pointerId: 77, clientX: 80, clientY: 60 };
  nodeEl.dispatchEvent(new PointerEvent('pointerdown', base));
  nodeEl.dispatchEvent(new PointerEvent('pointerup', base));
  const bar = view.querySelector('.selection-bar');
  assert.ok(bar.style.display !== 'none', '选中框后出现操作条');
  let bgBtn = Array.from(bar.querySelectorAll('button')).find(function (b) { return b.textContent.indexOf('底色') >= 0; });
  assert.ok(bgBtn, '操作条提供底色按钮');
  assert.ok(bgBtn.querySelector('.cell-bg-dot').classList.contains('is-blank'), '默认显示空态色点');

  bgBtn.click();
  let palette = bar.querySelector('.cell-bg-palette');
  assert.ok(palette, '打开色盘');
  palette.querySelector('[data-color="#f8eeea"]').click();
  assert.equal(M4.getNodeBg(f, n.id), '#f8eeea');
  assert.equal(nodeEl.style.backgroundColor, 'rgb(248, 238, 234)', '框内即时换色');
  assert.ok(saves >= 1);
  const dot = view.querySelector('.selection-bar .cell-bg-dot');
  assert.notOk(dot.classList.contains('is-blank'));

  bgBtn = Array.from(view.querySelectorAll('.selection-bar button')).find(function (b) { return b.textContent.indexOf('底色') >= 0; });
  bgBtn.click();
  palette = view.querySelector('.selection-bar .cell-bg-palette');
  palette.querySelector('[data-color=""]').click();
  assert.equal(M4.getNodeBg(f, n.id), '', '可选默认恢复无底色');
  assert.equal(nodeEl.style.background, '');
  view.remove();
});

test('框底色：导出图片按框铺入对应底色', function () {
  const db = freshDb4();
  const f = M4.createFlowchart(db);
  const a = M4.addNode(f, 0, 0, '开始');
  M4.addNode(f, 300, 0, '结束');
  M4.setNodeBg(f, a.id, '#eaf1f7');
  const out = RS.printers.renderFlowExport(f);
  const data = out.canvas.getContext('2d').getImageData(0, 0, out.canvas.width, out.canvas.height).data;
  let fill = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i] === 234 && data[i + 1] === 241 && data[i + 2] === 247) fill++;
  }
  assert.ok(fill > 100, '节点底色绘制到导出图片');
});

test('导出：流程图工具栏先预览图片，取消不下载', function () {
  const db = freshDb4();
  const f = M4.createFlowchart(db);
  M4.addNode(f, 0, 0, '开始');
  const app = { db: db, save: function () {}, rerender: function () {}, go: function () {}, back: function () {}, home: function () {} };
  const view = RS.views.plansFlow(app, { id: f.id });
  document.body.append(view);
  const btn = Array.from(view.querySelectorAll('.tool-btn')).find(function (b) { return b.textContent === '导出 PDF'; });
  assert.ok(btn, '流程图工具栏提供导出按钮');
  btn.click();
  const modal = document.querySelector('#modal-layer .modal-sheet');
  assert.ok(modal, '导出前弹出预览');
  assert.ok(modal.querySelector('.export-preview').src.indexOf('data:image/png') === 0);
  assert.equal(modal.querySelector('.modal-btn.primary').textContent, '下载');
  modal.querySelector('.modal-btn.ghost').click();
  assert.equal(document.querySelector('#modal-layer .modal-sheet'), null, '取消后关闭预览');
  view.remove();
});
