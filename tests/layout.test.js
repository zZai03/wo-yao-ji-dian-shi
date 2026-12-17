// 在真实样式下渲染视图，用于检查布局与视觉间距
async function styledSandbox(db, buildView) {
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:-9999px;top:0;visibility:hidden;';
  document.body.append(host);
  const shadow = host.attachShadow({ mode: 'open' });
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = '../css/style.css';
  shadow.append(link);
  await new Promise(function (resolve) {
    let done = false;
    const finish = function () { if (!done) { done = true; resolve(); } };
    link.onload = finish;
    link.onerror = finish;
    setTimeout(finish, 1500);
  });

  // shadow 内 :root 不匹配，把设计变量挂到 :host 上供变量解析
  try {
    const rules = Array.from(link.sheet.cssRules);
    const rootRule = rules.find(function (r) { return r.selectorText === ':root'; });
    if (rootRule) {
      const vars = document.createElement('style');
      vars.textContent = ':host{' + rootRule.style.cssText + '}';
      shadow.append(vars);
    }
  } catch (_) {}

  const phone = document.createElement('div');
  phone.id = 'phone';
  const appRoot = document.createElement('div');
  appRoot.id = 'app';
  phone.append(appRoot);
  shadow.append(phone);

  const app = {
    db: db,
    save: function () {},
    saveNow: function () { return Promise.resolve(); },
    rerender: function () {},
    go: function () {},
    back: function () {},
    home: function () {}
  };
  appRoot.append(buildView(app));
  return { host: host, view: appRoot.firstElementChild, app: app };
}

function styledHomeSandbox(db) {
  return styledSandbox(db, function (app) { return RS.views.home(app); });
}

test('主页标题：使用内置行楷、字号舒展，避免六字标题僵硬', async function () {
  const db = RS.storage.makeDefaultDb();
  const sandbox = await styledHomeSandbox(db);
  const h1 = sandbox.view.querySelector('.home-head h1');
  assert.equal(h1.textContent, '我要记点事');
  const cs = getComputedStyle(h1);
  assert.ok(cs.fontFamily.indexOf('RSXingkai') >= 0, '标题使用内置行楷');
  assert.equal(cs.fontWeight, '400', '不再使用粗体');
  assert.ok(parseFloat(cs.fontSize) >= 28, '六字标题需要更舒展的字号');
  assert.ok(parseFloat(cs.letterSpacing) <= 2, '收紧字距，避免显得僵硬');
  sandbox.host.remove();
});

test('主页布局：辅助区高度收紧，四大功能区下方保留空白区域', async function () {
  const db = RS.storage.makeDefaultDb();
  const sandbox = await styledHomeSandbox(db);
  const view = sandbox.view;
  const top = view.querySelector('.top-zone');
  const grid = view.querySelector('.area-grid');
  const blank = view.querySelector('.home-blank');
  assert.ok(top, '存在辅助区');
  const topH = top.getBoundingClientRect().height;
  assert.ok(topH >= 360 && topH <= 480, '辅助区高度应收紧到 360–480px，实际 ' + topH);
  const gridBottom = grid.getBoundingClientRect().bottom;
  assert.ok(gridBottom <= 956 - 80, '功能区底部应留出至少 80px 空白，实际底部 ' + gridBottom);
  assert.ok(blank, '存在底部空白扩展区');
  assert.ok(blank.getBoundingClientRect().height >= 80, '空白区应有可用高度');
  assert.ok(view.scrollHeight <= view.clientHeight + 1, '主页不应出现整体滚动');
  sandbox.host.remove();
});

test('主页布局：置顶内容过多时置顶列表内部滚动，不撑开主页', async function () {
  const db = RS.storage.makeDefaultDb();
  for (let i = 0; i < 24; i++) {
    const f = RS.model.createFeeling(db);
    f.name = '置顶条目 ' + (i + 1);
    RS.model.pinDoc(db, 'feelings', 'feeling', f.id);
  }
  const sandbox = await styledHomeSandbox(db);
  const view = sandbox.view;
  const top = view.querySelector('.top-zone');
  const pins = view.querySelector('.pins-list');
  assert.equal(pins.querySelectorAll('.pin-item').length, 24);
  assert.equal(Math.round(top.getBoundingClientRect().height), 420, '置顶内容再多也不撑高辅助区');
  assert.ok(pins.scrollHeight > pins.clientHeight + 40, '置顶列表应产生内部滚动，实际 ' + pins.scrollHeight + '/' + pins.clientHeight);
  pins.scrollTop = 120;
  assert.ok(pins.scrollTop > 0, '置顶列表可通过滚轮滚动查看下方文件');
  assert.ok(view.scrollHeight <= view.clientHeight + 1, '主页不应因置顶过多整体滚动');
  sandbox.host.remove();
});

test('列表布局：区内置顶与主页置顶按钮之间留有间隔，不连成一体', async function () {
  const db = RS.storage.makeDefaultDb();
  RS.model.createFeeling(db);
  const sandbox = await styledSandbox(db, function (app) { return RS.views.feelings(app); });
  const actions = sandbox.view.querySelector('.doc-actions');
  const areaBtn = actions.querySelector('.area-pin-btn');
  const homeBtn = actions.querySelector('.pin-btn');
  assert.ok(areaBtn && homeBtn, '两个置顶按钮都存在');
  const gap = homeBtn.getBoundingClientRect().left - areaBtn.getBoundingClientRect().right;
  assert.ok(gap >= 3, '两个按钮之间应有可辨识的间隔，实际 ' + gap + 'px');
  sandbox.host.remove();
});

test('置顶词条：七类文件分别显示具体类型并使用不同中性色', async function () {
  const db = RS.storage.makeDefaultDb();
  const table = RS.model.createTable(db);
  const flow = RS.model.createFlowchart(db);
  const collection = RS.model.createCollection(db, 'root');
  const item = RS.model.createItem(db, 'root');
  const lesson = RS.model.createLesson(db);
  const qa = RS.model.createQa(db);
  const feeling = RS.model.createFeeling(db);
  RS.model.pinDoc(db, 'plans', 'table', table.id);
  RS.model.pinDoc(db, 'plans', 'flowchart', flow.id);
  RS.model.pinDoc(db, 'favorites', 'node', collection.id);
  RS.model.pinDoc(db, 'favorites', 'node', item.id);
  RS.model.pinDoc(db, 'study', 'lesson', lesson.id);
  RS.model.pinDoc(db, 'study', 'qa', qa.id);
  RS.model.pinDoc(db, 'feelings', 'feeling', feeling.id);

  const sandbox = await styledHomeSandbox(db);
  const chips = Array.from(sandbox.view.querySelectorAll('.pin-item-area'));
  assert.equal(chips.length, 7);
  assert.deep(chips.map(function (c) { return c.textContent; }),
    ['表格', '流程图', '收藏夹', '收藏', '吃一堑', '惑与解', '感悟集']);
  const keys = ['table', 'flowchart', 'collection', 'item', 'lesson', 'qa', 'feeling'];
  chips.forEach(function (c, i) {
    assert.ok(c.classList.contains('type-' + keys[i]), '词条带具体类型样式 #' + i);
  });
  const colors = chips.map(function (c) { return getComputedStyle(c).color; });
  const backgrounds = chips.map(function (c) { return getComputedStyle(c).backgroundColor; });
  assert.equal(new Set(colors).size, 7, '七类词条文字颜色互不相同：' + colors.join(' / '));
  assert.equal(new Set(backgrounds).size, 7, '七类词条底色互不相同');
  assert.equal(chips[0].title, '计划表 · 表格', '悬停说明保留所属功能区');
  assert.equal(chips[3].title, '收藏夹 · 收藏');
  chips.forEach(function (c, i) {
    const cs = getComputedStyle(c);
    assert.equal(cs.fontSize, '9.5px', '词条前缀字号略缩，让文件名更突出 #' + i);
    assert.equal(cs.letterSpacing, '0.5px', '词条字距收紧');
    assert.equal(cs.paddingLeft, '5px', '词条内边距略减');
  });
  const firstItem = sandbox.view.querySelector('.pin-item');
  assert.equal(getComputedStyle(firstItem).gap, '6.5px', '词条与文件名间距微调收紧');
  sandbox.host.remove();
});

test('列表图标：七类文件图标与置顶词条使用同一套类型色', async function () {
  const db = RS.storage.makeDefaultDb();
  const keys = ['table', 'flowchart', 'collection', 'item', 'lesson', 'qa', 'feeling'];
  const sandbox = await styledSandbox(db, function () {
    const box = document.createElement('div');
    keys.forEach(function (k) {
      const row = document.createElement('div');
      const icon = document.createElement('div');
      icon.className = 'type-icon type-' + k;
      icon.textContent = 'X';
      const chip = document.createElement('span');
      chip.className = 'pin-item-area type-' + k;
      chip.textContent = 'X';
      row.append(icon, chip);
      box.append(row);
    });
    return box;
  });

  const icons = Array.from(sandbox.view.querySelectorAll('.type-icon'));
  const chips = Array.from(sandbox.view.querySelectorAll('.pin-item-area'));
  assert.equal(icons.length, 7);
  assert.equal(chips.length, 7);
  const iconColors = icons.map(function (n) { return getComputedStyle(n).color; });
  const iconBgs = icons.map(function (n) { return getComputedStyle(n).backgroundColor; });
  const chipColors = chips.map(function (n) { return getComputedStyle(n).color; });
  const chipBgs = chips.map(function (n) { return getComputedStyle(n).backgroundColor; });
  assert.deep(iconColors, chipColors, '每类图标文字色与置顶词条一致');
  assert.deep(iconBgs, chipBgs, '每类图标底色与置顶词条一致');
  assert.equal(new Set(iconColors).size, 7, '七类图标文字色互不相同');
  assert.equal(new Set(iconBgs).size, 7, '七类图标底色互不相同');
  sandbox.host.remove();
});

test('富文本加粗按钮：激活态与普通态有可见的颜色差异', async function () {
  const db = RS.storage.makeDefaultDb();
  const sandbox = await styledSandbox(db, function () {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'rt-btn';
    btn.textContent = 'B';
    return btn;
  });
  const btn = sandbox.view;
  const normalBg = getComputedStyle(btn).backgroundColor;
  const normalColor = getComputedStyle(btn).color;
  btn.classList.add('active');
  const activeBg = getComputedStyle(btn).backgroundColor;
  const activeColor = getComputedStyle(btn).color;
  assert.notOk(activeBg === normalBg, '激活态背景不同：' + normalBg + ' / ' + activeBg);
  assert.notOk(activeColor === normalColor, '激活态文字颜色不同：' + normalColor + ' / ' + activeColor);
  assert.equal(activeColor, 'rgb(33, 127, 120)', '激活态图标为浅青色（accent-ink）');
  const activeBorder = getComputedStyle(btn).borderColor;
  assert.ok(activeBorder.indexOf('47, 163, 155') >= 0, '激活态描边为浅青：' + activeBorder);
  sandbox.host.remove();
});

test('拖拽排序：选中行有清新青色描边与弹性抬起动画', async function () {
  const db = RS.storage.makeDefaultDb();
  const sandbox = await styledSandbox(db, function () {
    const row = document.createElement('div');
    row.className = 'doc-row drag-active';
    row.textContent = '行';
    return row;
  });
  const cs = getComputedStyle(sandbox.view);
  assert.equal(cs.animationName, 'dragPickup', '抬起瞬间播放弹性动画');
  assert.ok(cs.boxShadow.indexOf('47, 163, 155') >= 0, '选中行带青色描边：' + cs.boxShadow);
  assert.ok(cs.boxShadow.indexOf('14px') >= 0, '选中行带抬起阴影');
  assert.equal(cs.zIndex, '5', '选中行浮于其他行之上');
  sandbox.host.remove();
});

test('置顶区拖拽：拾取行带青色描边与缩放，拖拽时启用变换优化', async function () {
  const db = RS.storage.makeDefaultDb();
  const sandbox = await styledSandbox(db, function () {
    const list = document.createElement('div');
    list.className = 'pins-list sorting';
    const row = document.createElement('div');
    row.className = 'pin-item drag-active';
    row.textContent = '置顶词条';
    list.append(row);
    return list;
  });
  const row = sandbox.view.querySelector('.pin-item');
  const cs = getComputedStyle(row);
  assert.ok(cs.boxShadow.indexOf('47, 163, 155') >= 0, '置顶行拖动时带青色描边：' + cs.boxShadow);
  assert.equal(cs.animationName, 'dragPickup', '抬起瞬间播放弹性动画');
  assert.equal(cs.zIndex, '5', '拖动行浮于其他行之上');
  assert.equal(cs.willChange, 'transform', '拖拽中启用变换优化');
  sandbox.host.remove();
});

test('富文本颜色盘：7 列圆形色块网格，按钮内含当前色圆点', async function () {
  const db = RS.storage.makeDefaultDb();
  const sandbox = await styledSandbox(db, function () {
    const wrap = document.createElement('div');
    wrap.className = 'rt-color-wrap';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'rt-btn rt-color-btn';
    const dot = document.createElement('span');
    dot.className = 'rt-color-dot';
    btn.append(dot);
    const palette = document.createElement('div');
    palette.className = 'rt-palette';
    for (let i = 0; i < 28; i++) {
      const s = document.createElement('button');
      s.className = 'rt-swatch' + (i === 0 ? ' active' : '');
      palette.append(s);
    }
    wrap.append(btn, palette);
    return wrap;
  });
  const dot = sandbox.view.querySelector('.rt-color-dot');
  const dotStyle = getComputedStyle(dot);
  assert.equal(dotStyle.borderRadius, '50%', '按钮圆点为圆形');
  assert.equal(dotStyle.width, '14px');

  const palette = sandbox.view.querySelector('.rt-palette');
  const palStyle = getComputedStyle(palette);
  assert.equal(palStyle.display, 'grid', '色盘使用网格布局');
  assert.equal(palStyle.gridTemplateColumns.split(' ').length, 7, '色盘为 7 列：' + palStyle.gridTemplateColumns);
  assert.equal(palStyle.position, 'absolute', '色盘悬浮于工具条之上');

  const swatch = sandbox.view.querySelector('.rt-swatch');
  assert.equal(getComputedStyle(swatch).borderRadius, '50%', '色块为圆形');
  assert.equal(getComputedStyle(swatch).width, '18px');
  sandbox.host.remove();
});

test('单元格底色：三列圆形色盘与按钮色点，空态圆点不被全局样式撑大', async function () {
  const db = RS.storage.makeDefaultDb();
  const t = RS.model.createTable(db, 2, 2);
  RS.model.setCellBg(t, 0, 0, '#eef5ea');
  const sandbox = await styledSandbox(db, function (app) { return RS.views.plansTable(app, { id: t.id }); });
  const view = sandbox.view;
  const dot = view.querySelector('.cell-bg-dot');
  assert.ok(dot, '工具条提供底色按钮色点');

  // 空态（初始/选中未设色格）：圆点必须保持 12×12，不得命中全局 .empty 的内边距
  let ds = getComputedStyle(dot);
  assert.equal(ds.width, '12px', '空态圆点宽度 12px：' + ds.width);
  assert.equal(ds.height, '12px', '空态圆点高度 12px：' + ds.height);
  assert.equal(ds.borderRadius, '50%', '按钮色点为圆形');
  assert.ok(dot.classList.contains('is-blank'), '空态使用专属修饰类');
  assert.notOk(dot.classList.contains('empty'), '空态不复用全局 .empty 类');
  assert.ok(ds.backgroundImage.indexOf('linear-gradient') >= 0, '空态显示斜纹渐变');

  const tdA = view.querySelector('.sheet td[data-r="0"][data-c="0"]');
  const tdB = view.querySelector('.sheet td[data-r="1"][data-c="1"]');
  tdA.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse', button: 0, pointerId: 76 }));
  ds = getComputedStyle(dot);
  assert.equal(ds.width, '12px', '选中已设色格后圆点仍为 12px');
  assert.equal(ds.backgroundColor, 'rgb(238, 245, 234)', '色点显示选中格底色');

  // 原 bug 场景：每切到一个新的空单元格，空态圆点被撑成 48×80 大椭圆
  tdB.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse', button: 0, pointerId: 77 }));
  ds = getComputedStyle(dot);
  assert.equal(ds.width, '12px', '切到新的空单元格后圆点宽度不变');
  assert.equal(ds.height, '12px', '切到新的空单元格后圆点高度不变');
  assert.ok(ds.backgroundImage.indexOf('linear-gradient') >= 0, '空态恢复斜纹渐变');

  view.querySelector('.cell-bg-btn').click();
  const palette = view.querySelector('.cell-bg-palette');
  const palStyle = getComputedStyle(palette);
  assert.equal(palStyle.display, 'grid', '色盘使用网格布局');
  assert.equal(palStyle.gridTemplateColumns.split(' ').length, 3, '低调底色盘为 3 列：' + palStyle.gridTemplateColumns);
  assert.equal(palStyle.position, 'absolute', '色盘悬浮于工具条之上');

  const swatch = view.querySelector('.cell-bg-swatch');
  assert.equal(getComputedStyle(swatch).borderRadius, '50%', '色块为圆形');
  assert.equal(getComputedStyle(swatch).width, '22px');
  const active = view.querySelector('.cell-bg-swatch.active');
  assert.equal(active.dataset.color, '', '当前空单元格的「默认」项激活');
  assert.ok(getComputedStyle(active).boxShadow.indexOf('47, 163, 155') >= 0, '当前格底色带青色描边');

  const tds = view.querySelectorAll('.sheet td');
  assert.equal(getComputedStyle(tds[0]).backgroundColor, 'rgb(238, 245, 234)', '有底色的单元格单独着色');
  assert.equal(getComputedStyle(tds[3]).backgroundColor, 'rgba(0, 0, 0, 0)', '未设底色的单元格保持透明');
  sandbox.host.remove();
});

test('手机全屏：背景铺满整屏，内容让出灵动岛，整页固定不随键盘压缩', async function () {
  const db = RS.storage.makeDefaultDb();
  const sandbox = await styledHomeSandbox(db);
  const link = sandbox.host.shadowRoot.querySelector('link');
  const rules = Array.from(link.sheet.cssRules);
  const mq = rules.find(function (r) {
    if (r.type !== 4) return false;
    const text = r.conditionText || (r.media && r.media.mediaText) || '';
    return /max-width:\s*519px/.test(text) && /pointer:\s*coarse/.test(text);
  });
  assert.ok(mq, '存在触屏窄屏媒体查询');

  const inner = Array.from(mq.cssRules);
  const pick = function (sel) {
    return inner.find(function (r) { return r.selectorText === sel; });
  };
  const page = pick('html, body');
  assert.ok(page, '媒体查询内定义 html/body 规则');
  assert.equal(page.style.overflow, 'hidden', '整页禁止滚动');
  assert.equal(page.style.overscrollBehavior, 'none', '关闭回弹滚动');

  const bodyRule = pick('body');
  assert.ok(bodyRule, '媒体查询内定义 body 规则');
  assert.equal(bodyRule.style.paddingTop, '0px', 'body 不再留白，背景交给 #phone 铺满整屏');
  assert.equal(bodyRule.style.height, '100lvh', '按大视口高度铺满，键盘弹出不压缩布局');
  assert.equal(bodyRule.style.touchAction, 'manipulation', '禁用双击缩放');
  assert.equal(bodyRule.style.position, 'fixed', 'body 固定定位脱离文档流，iOS 键盘弹出时根文档不可滚');
  assert.equal(bodyRule.style.top, '0px', '固定贴顶');
  assert.equal(bodyRule.style.left, '0px', '固定贴左');
  assert.equal(bodyRule.style.right, '0px', '固定贴右');

  const phone = pick('#phone');
  assert.ok(phone, '媒体查询内定义 #phone 规则');
  assert.equal(phone.style.width, '100%', '手机端横向铺满');
  assert.equal(phone.style.height, '100%', '手机端纵向铺满整屏');
  assert.equal(phone.style.borderRadius, '0px', '手机端不显示桌面手机框圆角');
  assert.ok(phone.style.paddingTop.indexOf('--safe-top') >= 0, '内容顶部让出灵动岛/状态栏安全区');
  assert.ok(phone.style.getPropertyValue('--safe-top').indexOf('safe-area-inset-top') >= 0, '定义 --safe-top 供皮肤画补偿');
  sandbox.host.remove();
});

test('手机触屏：长按不选中文字，可编辑区仍可选中', async function () {
  const db = RS.storage.makeDefaultDb();
  const sandbox = await styledHomeSandbox(db);
  const link = sandbox.host.shadowRoot.querySelector('link');
  const rules = Array.from(link.sheet.cssRules);
  const mq = rules.find(function (r) {
    if (r.type !== 4) return false;
    const text = r.conditionText || (r.media && r.media.mediaText) || '';
    return /max-width:\s*519px/.test(text) && /pointer:\s*coarse/.test(text);
  });
  const inner = Array.from(mq.cssRules);
  const bodyRule = inner.find(function (r) { return r.selectorText === 'body'; });
  assert.equal(bodyRule.style.getPropertyValue('-webkit-user-select'), 'none', '全局禁止长按选中');
  assert.equal(bodyRule.style.userSelect, 'none', '全局禁止长按选中（标准属性）');
  const editable = inner.find(function (r) { return r.selectorText === 'input, textarea, select, [contenteditable="true"]'; });
  assert.ok(editable, '可编辑元素单独恢复选中');
  assert.equal(editable.style.getPropertyValue('-webkit-user-select'), 'text', '输入区/富文本仍可选中编辑');
  assert.equal(editable.style.userSelect, 'text', '输入区/富文本仍可选中编辑（标准属性）');
  sandbox.host.remove();
});

test('手机触屏：主页标题紧贴灵动岛下沿，顶部锚定皮肤画随内容补偿', async function () {
  const db = RS.storage.makeDefaultDb();
  const sandbox = await styledHomeSandbox(db);
  const link = sandbox.host.shadowRoot.querySelector('link');
  const rules = Array.from(link.sheet.cssRules);
  const mq = rules.find(function (r) {
    if (r.type !== 4) return false;
    const text = r.conditionText || (r.media && r.media.mediaText) || '';
    return /max-width:\s*519px/.test(text) && /pointer:\s*coarse/.test(text);
  });
  const inner = Array.from(mq.cssRules);
  const pick = function (sel) {
    return inner.find(function (r) { return r.selectorText === sel; });
  };
  const homeView = pick('#phone .home-view');
  assert.ok(homeView, '主页视图单独收紧顶部留白');
  assert.equal(homeView.style.paddingTop, '6px', '标题距灵动岛下沿仅 6px');
  const homeHead = pick('#phone .home-head');
  assert.ok(homeHead, '主页页头去掉额外顶部留白');
  assert.equal(homeHead.style.paddingTop, '0px', '页头不再额外下压标题');
  ['#phone .skin-monet-bg', '#phone .skin-vg-bg',
    '[data-skin="salary-cat"] #phone .skin-kit-heart',
    '[data-skin="salary-cat"] #phone .skin-kit-blow',
    '[data-skin="salary-cat"] #phone .skin-kit-nose',
    '[data-skin="salary-cat"] #phone .skin-kit-loaf'].forEach(function (sel) {
    const r = pick(sel);
    assert.ok(r, '皮肤画补偿规则存在：' + sel);
    assert.ok(r.style.top.indexOf('var(--safe-top)') >= 0, sel + ' 顶部随安全区下移保持构图');
  });
  sandbox.host.remove();
});

test('手机触屏：打字后页面可回到原位（根滚动复位兜底）', async function () {
  assert.equal(typeof RS.util.resetRootScroll, 'function', '暴露根滚动复位函数');
  assert.equal(typeof RS.util.lockTouchRootScroll, 'function', '暴露触屏根滚动锁定入口');
  const origScrollTo = window.scrollTo;
  const origScrollY = Object.getOwnPropertyDescriptor(window, 'scrollY');
  let called = null;
  try {
    window.scrollTo = function (x, y) { called = [x, y]; };
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 60 });
    RS.util.resetRootScroll();
    assert.equal(JSON.stringify(called), '[0,0]', '根文档被 iOS 键盘滚走后复位到顶部');
  } finally {
    window.scrollTo = origScrollTo;
    if (origScrollY) Object.defineProperty(window, 'scrollY', origScrollY);
    else delete window.scrollY;
  }
});

test('手机触屏：底部新建按钮与下载圆钮上抬避开 Home 指示条', async function () {
  const db = RS.storage.makeDefaultDb();
  const sandbox = await styledHomeSandbox(db);
  const link = sandbox.host.shadowRoot.querySelector('link');
  const rules = Array.from(link.sheet.cssRules);
  const mq = rules.find(function (r) {
    if (r.type !== 4) return false;
    const text = r.conditionText || (r.media && r.media.mediaText) || '';
    return /max-width:\s*519px/.test(text) && /pointer:\s*coarse/.test(text);
  });
  assert.ok(mq, '存在触屏窄屏媒体查询');
  const inner = Array.from(mq.cssRules);
  const pick = function (sel) {
    return inner.find(function (r) { return r.selectorText === sel; });
  };
  const phone = pick('#phone');
  const safeBottom = phone.style.getPropertyValue('--safe-bottom');
  assert.ok(safeBottom.indexOf('safe-area-inset-bottom') >= 0 && safeBottom.indexOf('24px') >= 0 && safeBottom.indexOf('max(') >= 0,
    '定义 --safe-bottom：对安全区做 24px 保底（iOS 主屏 PWA 下 env 可能报 0），实际 ' + safeBottom);
  const viewRule = pick('#phone .view');
  assert.ok(viewRule, '触屏下视图底部留白单独抬高');
  const pb = viewRule.style.getPropertyValue('padding-bottom');
  assert.ok(pb.indexOf('var(--safe-bottom)') >= 0 && pb.indexOf('26px') >= 0, '新建按钮底部留白 = 原有 26px + 保底安全区，实际 ' + pb);
  const fabRule = pick('#phone .dl-fab');
  assert.ok(fabRule, '触屏下右下角下载圆钮同步上抬');
  const fb = fabRule.style.getPropertyValue('bottom');
  assert.ok(fb.indexOf('var(--safe-bottom)') >= 0 && fb.indexOf('10px') >= 0, '下载圆钮与新建按钮同量上移保持相对位置，实际 ' + fb);
  sandbox.host.remove();
});

test('便签工具栏：窄屏下 5 个控件同排，恢复默认键 ↺ 不掉到第二行', async function () {
  const db = RS.storage.makeDefaultDb();
  const sandbox = await styledHomeSandbox(db);
  const phone = sandbox.host.shadowRoot.getElementById('phone');
  const bar = sandbox.view.querySelector('.note-editor .rt-toolbar');
  assert.ok(bar, '主页便签存在富文本工具栏');
  const kids = Array.from(bar.children);
  assert.equal(kids.length, 5, '工具栏含字体/字号/加粗/颜色/恢复默认 5 个控件');
  [440, 412, 390, 375, 360].forEach(function (w) {
    phone.style.width = w + 'px';
    const barRect = bar.getBoundingClientRect();
    // 同一行按垂直中心线判定：align-items:center 下 <select> 高度随 DPR 变化（24/26px），居中于 28px 按钮行，原始 top 天然相差 1~2px
    const firstRect = kids[0].getBoundingClientRect();
    const firstMid = firstRect.top + firstRect.height / 2;
    kids.forEach(function (k, i) {
      const r = k.getBoundingClientRect();
      assert.ok(Math.abs(r.top + r.height / 2 - firstMid) <= 1, w + 'px：第 ' + (i + 1) + ' 个控件与首个控件同一行（垂直中心对齐）');
      assert.ok(r.right <= barRect.right + 1, w + 'px：第 ' + (i + 1) + ' 个控件不溢出工具栏');
      assert.ok(r.width >= 20, w + 'px：第 ' + (i + 1) + ' 个控件保持可点宽度：' + r.width);
    });
    const reset = bar.querySelector('.rt-reset-btn').getBoundingClientRect();
    assert.ok(Math.abs(reset.top + reset.height / 2 - firstMid) <= 1, w + 'px：恢复默认键 ↺ 与其余控件同行：「mid=' + (reset.top + reset.height / 2) + ' vs ' + firstMid + '」');
    assert.ok(barRect.height <= 32, w + 'px：工具栏保持单行高度：' + barRect.height);
    Array.from(bar.querySelectorAll('.rt-select')).forEach(function (s, i) {
      assert.ok(s.getBoundingClientRect().width >= 40, w + 'px：选择框 ' + (i + 1) + ' 不被压扁到读不出「默认」：' + s.getBoundingClientRect().width);
    });
  });
  sandbox.host.remove();
});
