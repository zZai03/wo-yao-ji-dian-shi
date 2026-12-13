// 便签悬浮窗：应用内小窗结构、页面同步与拖动
function fakeApp25(db) {
  return {
    db: db,
    save: function () {},
    rerender: function () {},
    go: function () {},
    back: function () {},
    home: function () {}
  };
}

test('便签悬浮窗：应用内小窗外壳可编辑、净化渲染并回传输入', function () {
  let got = null;
  let closed = false;
  let alphaGot = null;
  const parts = RS.notePip.buildContent(document, '<b>粗</b><script>alert(1)</script>', function (h) { got = h; }, {
    onClose: function () { closed = true; },
    onAlpha: function (p) { alphaGot = p; }
  });
  assert.ok(parts.wrap.classList.contains('note-float'), '使用应用内小窗外壳');
  assert.equal(parts.wrap.parentElement, null, '构建阶段不自动挂载');
  assert.ok(parts.root.isContentEditable, '悬浮窗内容可编辑');
  assert.ok(parts.root.querySelector('b'), '富文本样式保留');
  assert.equal(parts.root.querySelector('script'), null, '脚本被净化');
  assert.ok(parts.head.querySelector('.note-float-label'), '含便签标题');
  assert.ok(parts.head.querySelector('.note-float-hint'), '含同步提示');

  const alpha = parts.wrap.querySelector('.note-float-alpha');
  assert.ok(alpha, '小窗提供透明度滑杆');
  assert.equal(alpha.min, '35', '透明度最低保留可读性');
  assert.equal(alpha.max, '100');
  assert.equal(alpha.value, '86', '默认透明度为 86%');
  assert.equal(parts.alphaVal.textContent, '86%', '显示当前透明度');
  alpha.value = '58';
  alpha.dispatchEvent(new Event('input', { bubbles: true }));
  assert.equal(alphaGot, 58, '滑杆变化回传透明度');
  assert.equal(parts.alphaVal.textContent, '58%');

  parts.root.innerHTML = '<b>改动</b>';
  parts.root.dispatchEvent(new Event('input', { bubbles: true }));
  assert.equal(got, '<b>改动</b>', '输入回传净化 HTML');

  const closeBtn = parts.head.querySelector('.note-float-close');
  assert.ok(closeBtn, '小窗提供关闭按钮');
  closeBtn.click();
  assert.ok(closed, '关闭按钮触发回调');
});

test('便签悬浮窗：旧纯文本按换行渲染，空内容带占位提示', function () {
  const parts = RS.notePip.buildContent(document, '第一行\n第二行');
  assert.equal(parts.root.innerHTML, '第一行<br>第二行');
  assert.equal(parts.root.getAttribute('data-placeholder'), '记录当前需时刻提醒自己的事……');
});

test('便签悬浮窗：打开后挂载到页面，与主页双向同步并可关闭', function () {
  const db = RS.storage.makeDefaultDb();
  db.note = '主页原文';
  const app = fakeApp25(db);
  const view = RS.views.home(app);
  document.body.append(view);

  const panel = RS.notePip.open(app);
  assert.equal(panel.parentElement, document.body, '小窗直接挂在页面 body 上');
  assert.ok(panel.classList.contains('note-float'), '小窗使用独立浮动外壳');
  assert.equal(panel.getAttribute('role'), 'dialog', '小窗具备对话框语义');
  assert.ok(RS.notePip.isOpen(), '打开后可查询到小窗状态');
  assert.equal(panel.querySelector('iframe'), null, '不含 iframe / 浏览器站点信息栏');

  const root = panel.querySelector('.note-float-content');
  assert.equal(root.innerHTML, '主页原文');
  root.innerHTML = '<b>小窗改动</b>';
  root.dispatchEvent(new Event('input', { bubbles: true }));
  assert.equal(db.note, '<b>小窗改动</b>', '小窗输入写回数据');
  const main = view.querySelector('.note-editor .rt-content');
  assert.equal(main.innerHTML, '<b>小窗改动</b>', '小窗输入同步到主页便签');

  RS.notePip.push('<i>主页改动</i>');
  assert.equal(root.innerHTML, '<i>主页改动</i>', '主页改动同步到小窗');

  panel.querySelector('.note-float-close').click();
  assert.notOk(RS.notePip.isOpen(), '关闭后状态复位');
  assert.equal(panel.isConnected, false, '关闭后从页面移除');
  view.remove();
});

test('便签悬浮窗：页面内小窗不依赖 Document PiP，拖动标题栏可移动小窗', function () {
  assert.equal(typeof RS.notePip.isSupported(), 'boolean');
  const db = RS.storage.makeDefaultDb();
  const app = fakeApp25(db);
  const panel = RS.notePip.open(app);
  panel.style.left = '8px';
  panel.style.top = '8px';

  const head = panel.querySelector('.note-float-head');
  const base = { bubbles: true, pointerType: 'mouse', button: 0, pointerId: 88, clientX: 100, clientY: 60 };
  head.dispatchEvent(new PointerEvent('pointerdown', base));
  head.dispatchEvent(new PointerEvent('pointermove', Object.assign({}, base, { clientX: 115, clientY: 70 })));
  head.dispatchEvent(new PointerEvent('pointerup', Object.assign({}, base, { clientX: 115, clientY: 70 })));

  assert.equal(parseFloat(panel.style.left), 23, '水平拖动距离生效');
  assert.equal(parseFloat(panel.style.top), 18, '垂直拖动距离生效');
  RS.notePip.close();

  const view = RS.views.home(app);
  const btn = view.querySelector('.note-pip-btn');
  assert.ok(btn, '主页便签提供悬浮按钮');
  assert.ok(btn.textContent.indexOf('悬浮') >= 0, '按钮文案为悬浮');
  assert.ok(btn.title.indexOf('置顶') >= 0, '按钮说明置顶小窗');
  view.remove();
});

test('便签悬浮窗：固定后锁定位置并可随页面恢复，关闭后解除固定', function () {
  RS.notePip.close();
  try { localStorage.removeItem(RS.notePip.STORE_KEY); } catch (_) { /* ignore */ }
  const db = RS.storage.makeDefaultDb();
  db.note = '固定便签内容';
  const app = fakeApp25(db);

  const panel = RS.notePip.open(app);
  const fixBtn = panel.querySelector('.note-float-fix');
  assert.ok(fixBtn, '小窗提供固定按钮');
  assert.equal(fixBtn.textContent, '固定');
  panel.style.left = '20px';
  panel.style.top = '30px';
  fixBtn.click();

  assert.ok(RS.notePip.isFixed(), '点击后进入固定状态');
  assert.ok(panel.classList.contains('fixed'), '固定状态有视觉样式');
  assert.ok(fixBtn.classList.contains('active'), '固定按钮呈激活态');
  assert.equal(fixBtn.getAttribute('aria-pressed'), 'true');
  assert.equal(fixBtn.textContent, '已固定');
  assert.ok(panel.querySelector('.note-float-hint').textContent.indexOf('已固定') >= 0, '提示文案显示已固定');
  const saved = JSON.parse(localStorage.getItem(RS.notePip.STORE_KEY));
  assert.equal(saved.fixed, true, '固定状态写入本地存储');
  assert.equal(saved.left, 20, '固定位置写入本地存储');
  assert.equal(saved.top, 30);

  const head = panel.querySelector('.note-float-head');
  const base = { bubbles: true, pointerType: 'mouse', button: 0, pointerId: 91, clientX: 100, clientY: 60 };
  head.dispatchEvent(new PointerEvent('pointerdown', base));
  head.dispatchEvent(new PointerEvent('pointermove', Object.assign({}, base, { clientX: 150, clientY: 120 })));
  head.dispatchEvent(new PointerEvent('pointerup', Object.assign({}, base, { clientX: 150, clientY: 120 })));
  assert.equal(parseFloat(panel.style.left), 20, '固定后拖动不再移动');
  assert.equal(parseFloat(panel.style.top), 30);

  const restored = RS.notePip.restore(app);
  assert.ok(restored, '刷新后按固定状态自动打开');
  const panel2 = document.querySelector('.note-float');
  assert.ok(panel2 && panel2 !== panel, '重新创建固定小窗');
  assert.ok(RS.notePip.isFixed(), '恢复后仍为固定状态');
  assert.equal(panel2.style.left, '20px', '恢复固定位置');
  assert.equal(panel2.style.top, '30px');
  assert.equal(panel2.querySelector('.note-float-content').innerHTML, '固定便签内容', '恢复后内容仍与数据同步');

  const fix2 = panel2.querySelector('.note-float-fix');
  fix2.click();
  assert.notOk(RS.notePip.isFixed(), '再次点击解除固定');
  assert.notOk(panel2.classList.contains('fixed'));
  assert.equal(fix2.textContent, '固定');
  panel2.style.left = '20px';
  head.dispatchEvent(new PointerEvent('pointermove', Object.assign({}, base, { clientX: 125, clientY: 60 })));
  assert.equal(parseFloat(panel2.style.left), 20, '解除固定后需重新按下才能拖动');
  const head2 = panel2.querySelector('.note-float-head');
  head2.dispatchEvent(new PointerEvent('pointerdown', Object.assign({}, base, { pointerId: 92 })));
  head2.dispatchEvent(new PointerEvent('pointermove', Object.assign({}, base, { pointerId: 92, clientX: 105, clientY: 60 })));
  head2.dispatchEvent(new PointerEvent('pointerup', Object.assign({}, base, { pointerId: 92, clientX: 105, clientY: 60 })));
  assert.equal(parseFloat(panel2.style.left), 25, '解除固定后拖动恢复生效');

  fix2.click();
  assert.ok(RS.notePip.isFixed());
  panel2.querySelector('.note-float-close').click();
  assert.notOk(RS.notePip.isOpen(), '关闭小窗');
  const savedAfter = JSON.parse(localStorage.getItem(RS.notePip.STORE_KEY));
  assert.equal(savedAfter.fixed, false, '关闭后解除固定，避免下次启动自动弹出');
  assert.equal(RS.notePip.restore(app), false, '未固定时不会自动恢复');
  try { localStorage.removeItem(RS.notePip.STORE_KEY); } catch (_) { /* ignore */ }
});

test('便签悬浮窗：透明度滑杆实时调节，并随固定状态保存恢复', function () {
  RS.notePip.close();
  try { localStorage.removeItem(RS.notePip.STORE_KEY); } catch (_) { /* ignore */ }
  const db = RS.storage.makeDefaultDb();
  const app = fakeApp25(db);

  const panel = RS.notePip.open(app);
  const slider = panel.querySelector('.note-float-alpha');
  assert.ok(slider, '打开的小窗带透明度滑杆');
  assert.equal(panel.style.getPropertyValue('--note-alpha'), '0.86', '默认玻璃透明度为 86%');
  assert.equal(slider.value, '86');
  assert.equal(panel.querySelector('.note-float-alpha-val').textContent, '86%');

  slider.value = '58';
  slider.dispatchEvent(new Event('input', { bubbles: true }));
  assert.equal(panel.style.getPropertyValue('--note-alpha'), '0.58', '拖动滑杆即时改变透明度');
  assert.equal(panel.querySelector('.note-float-alpha-val').textContent, '58%');
  let saved = JSON.parse(localStorage.getItem(RS.notePip.STORE_KEY));
  assert.equal(saved.alpha, 58, '透明度写入本地存储');

  slider.value = '10';
  slider.dispatchEvent(new Event('input', { bubbles: true }));
  assert.equal(panel.style.getPropertyValue('--note-alpha'), '0.35', '低于下限时收敛到 35%');
  assert.equal(slider.value, '35', '滑杆同步收敛后的值');
  assert.equal(panel.querySelector('.note-float-alpha-val').textContent, '35%');

  slider.value = '64';
  slider.dispatchEvent(new Event('input', { bubbles: true }));
  panel.querySelector('.note-float-fix').click();
  assert.ok(RS.notePip.restore(app), '固定后恢复小窗');
  const panel2 = document.querySelector('.note-float');
  assert.equal(panel2.style.getPropertyValue('--note-alpha'), '0.64', '恢复后保留透明度');
  assert.equal(panel2.querySelector('.note-float-alpha').value, '64');
  assert.equal(panel2.querySelector('.note-float-alpha-val').textContent, '64%');

  panel2.querySelector('.note-float-close').click();
  const panel3 = RS.notePip.open(app);
  assert.equal(panel3.style.getPropertyValue('--note-alpha'), '0.64', '关闭后再次打开仍记住透明度');
  RS.notePip.close();
  try { localStorage.removeItem(RS.notePip.STORE_KEY); } catch (_) { /* ignore */ }
});

test('便签悬浮窗：小窗头部提供「桌面」按钮，弹出到桌面窗口', function () {
  let calls = 0;
  const parts = RS.notePip.buildContent(document, '', null, { onDesktop: function () { calls++; } });
  const btn = parts.head.querySelector('.note-float-desktop');
  assert.ok(btn, '小窗头部提供桌面按钮');
  assert.equal(btn.textContent, '桌面');
  btn.click();
  assert.equal(calls, 1, '点击调用桌面模式回调');
  assert.equal(typeof RS.notePip.desktopSupported(), 'boolean', '可查询桌面窗口支持情况');
});

test('便签悬浮窗：拖动右下角手柄调整长宽，并记住尺寸', function () {
  RS.notePip.close();
  try { localStorage.removeItem(RS.notePip.STORE_KEY); } catch (_) { /* ignore */ }
  const db = RS.storage.makeDefaultDb();
  const app = fakeApp25(db);
  const panel = RS.notePip.open(app);
  panel.style.left = '8px';
  panel.style.top = '8px';
  panel.style.width = '300px';
  panel.style.height = '260px';

  const grip = panel.querySelector('.note-float-resize');
  assert.ok(grip, '小窗提供缩放手柄');
  const base = { bubbles: true, pointerType: 'mouse', button: 0, pointerId: 96, clientX: 400, clientY: 400 };
  grip.dispatchEvent(new PointerEvent('pointerdown', base));
  grip.dispatchEvent(new PointerEvent('pointermove', Object.assign({}, base, { clientX: 440, clientY: 450 })));
  grip.dispatchEvent(new PointerEvent('pointerup', Object.assign({}, base, { clientX: 440, clientY: 450 })));
  assert.equal(parseFloat(panel.style.width), 340, '水平拖动改变宽度');
  assert.equal(parseFloat(panel.style.height), 310, '垂直拖动改变高度');

  const saved = JSON.parse(localStorage.getItem(RS.notePip.STORE_KEY));
  assert.equal(saved.width, 340, '宽度写入本地存储');
  assert.equal(saved.height, 310, '高度写入本地存储');

  RS.notePip.close();
  const panel2 = RS.notePip.open(app);
  assert.equal(parseFloat(panel2.style.width), 340, '重开后保留宽度');
  assert.equal(parseFloat(panel2.style.height), 310, '重开后保留高度');
  RS.notePip.close();
  try { localStorage.removeItem(RS.notePip.STORE_KEY); } catch (_) { /* ignore */ }
});

test('便签悬浮窗：桌面窗口模式可编辑、同步主页并可收回页面', function () {
  RS.notePip.close();
  try { localStorage.removeItem(RS.notePip.STORE_KEY); } catch (_) { /* ignore */ }
  const db = RS.storage.makeDefaultDb();
  db.note = '桌面原文';
  const app = fakeApp25(db);
  const view = RS.views.home(app);
  document.body.append(view);

  const panel = RS.notePip.open(app);
  panel.style.left = '8px';
  panel.style.top = '8px';

  const doc = document.implementation.createHTMLDocument('pip');
  const fakeWin = {
    document: doc,
    closed: false,
    innerWidth: 0,
    innerHeight: 0,
    _handlers: {},
    addEventListener: function (t, f) { this._handlers[t] = f; },
    focus: function () {},
    close: function () { this.closed = true; }
  };
  const wrap = RS.notePip.openDesktopIn(app, fakeWin);
  assert.ok(wrap, '桌面模式返回便签面板');
  assert.equal(panel.isConnected, false, '切换后页面内小窗隐藏');
  assert.ok(doc.getElementById('rsdg-note-desktop-style'), '桌面窗口注入样式');
  const root = doc.querySelector('.note-float-content');
  assert.equal(root.innerHTML, '桌面原文', '桌面窗口载入便签内容');
  assert.ok(doc.querySelector('.note-float-back'), '桌面模式提供回页面按钮');
  assert.equal(doc.querySelector('.note-float-fix'), null, '桌面模式不显示固定按钮');
  assert.equal(doc.querySelector('.note-float-desktop'), null, '桌面模式不再显示桌面按钮');

  root.innerHTML = '桌面改动';
  root.dispatchEvent(new Event('input', { bubbles: true }));
  assert.equal(db.note, '桌面改动', '桌面编辑写回数据');
  assert.equal(view.querySelector('.note-editor .rt-content').innerHTML, '桌面改动', '桌面编辑同步主页便签');

  doc.querySelector('.note-float-back').click();
  assert.ok(fakeWin.closed, '回页面时关闭桌面窗口');
  const panel2 = document.querySelector('.note-float');
  assert.ok(panel2 && panel2 !== wrap, '回到页面内小窗');
  assert.ok(panel2.isConnected);
  assert.equal(panel2.querySelector('.note-float-content').innerHTML, '桌面改动', '内容保持最新');
  RS.notePip.close();
  view.remove();
  try { localStorage.removeItem(RS.notePip.STORE_KEY); } catch (_) { /* ignore */ }
});
