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

test('导出：箭头多行文字逐行输出', function () {
  const db = freshDb4();
  const f = M4.createFlowchart(db);
  const a = M4.addNode(f, 0, 0, '开始');
  const b = M4.addNode(f, 300, 0, '结束');
  M4.addEdge(f, a.id, b.id, '第一步\n第二步');
  const sheet = RS.printers.buildPrintFlowchart(f);
  const label = Array.from(sheet.querySelectorAll('svg text')).find(function (t) { return t.querySelector('tspan'); });
  assert.ok(label, '导出应包含箭头文字');
  const spans = label.querySelectorAll('tspan');
  assert.equal(spans.length, 2);
  assert.deep(Array.from(spans).map(function (s) { return s.textContent; }), ['第一步', '第二步']);
  assert.ok(spans[0].getAttribute('y') != null, '首行使用绝对 y 定位');
  assert.equal(spans[1].getAttribute('dy'), '14', '后续行按 dy 下移');
});

test('导出：流程图 PDF 内容包含标题、节点与箭头文字', function () {
  const db = freshDb4();
  const f = M4.createFlowchart(db);
  M4.renameDoc(f, '发布计划');
  const a = M4.addNode(f, 0, 0, '开始');
  const b = M4.addNode(f, 300, 0, '结束');
  M4.addEdge(f, a.id, b.id, '完成');
  const sheet = RS.printers.buildPrintFlowchart(f);
  assert.equal(sheet.querySelector('.print-title').textContent, '发布计划');
  const svg = sheet.querySelector('svg');
  assert.ok(svg, '应生成 SVG');
  assert.equal(svg.querySelectorAll('rect').length, 2, '两个节点矩形');
  const texts = [...svg.querySelectorAll('text')].map(function (t) { return t.textContent; });
  assert.ok(texts.indexOf('开始') >= 0);
  assert.ok(texts.indexOf('结束') >= 0);
  assert.ok(texts.indexOf('完成') >= 0, '箭头文字应出现在导出内容中');
  assert.equal(svg.querySelectorAll('line').length, 1, '一条连线');
});
