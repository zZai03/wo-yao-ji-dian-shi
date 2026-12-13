// #24 富文本：净化、旧数据兼容与样式工具条
const RT = RS.richtext;

function fakeApp24(db) {
  return {
    db: db,
    save: function () {},
    rerender: function () {},
    go: function () {},
    back: function () {},
    home: function () {}
  };
}

test('富文本：白名单净化保留样式并移除危险内容', function () {
  const html = '<b>粗</b><span style="color: rgb(214, 106, 95); font-size: 18px; font-weight: 700; font-family: SimHei;" onclick="alert(1)">红</span>' +
    '<script>alert(1)</script><img src=x onerror=alert(1)><u>下划</u>';
  const out = RT.sanitize(html);
  assert.ok(out.indexOf('<b>粗</b>') >= 0, '加粗保留');
  assert.ok(/font-size:18px/.test(out), '字号保留');
  assert.ok(/color:/.test(out), '颜色保留');
  assert.ok(/font-weight:700/.test(out), '粗细保留');
  assert.ok(/font-family:/.test(out), '字体保留');
  assert.ok(out.indexOf('script') < 0, '脚本标签移除');
  assert.ok(out.indexOf('onclick') < 0, '事件属性移除');
  assert.ok(out.indexOf('<img') < 0, '图片标签移除');
  assert.ok(out.indexOf('<u>') >= 0, '下划线保留');
});

test('富文本：过滤非法样式值与未知字体', function () {
  const out = RT.sanitize('<span style="font-size:999px;color:expression(alert(1));background:url(x);position:fixed">x</span>');
  assert.equal(out, 'x', '非法样式全部剥离后 span 被展开');
  assert.equal(RT.sanitize('<span style="font-family:Comic Sans MS">x</span>'), 'x', '未知字体被拒绝');
  assert.equal(RT.sanitize('<span style="font-family:Microsoft YaHei">x</span>').indexOf('font-family') >= 0, true, '白名单字体保留');
});

test('富文本：旧纯文本渲染时转义并保留换行，摘要提取纯文字', function () {
  assert.equal(RT.render('5 < 6 & 7 > 2\n第二行'), '5 &lt; 6 &amp; 7 &gt; 2<br>第二行');
  assert.equal(RT.isHtml('纯文本'), false);
  assert.equal(RT.isHtml('<b>x</b>'), true);
  assert.equal(RT.plain('<b>粗</b>与<span style="color:red">红</span>'), '粗与红');
  assert.equal(RT.plain('纯文本'), '纯文本');
});

test('富文本：编辑器空内容归一为空字符串', function () {
  const d = document.createElement('div');
  d.innerHTML = '<div><br></div>';
  assert.equal(RT.toHtml(d), '');
  d.innerHTML = '<b>内容</b>';
  assert.equal(RT.toHtml(d), '<b>内容</b>');
});

test('富文本编辑器：样式工具条对选中文字生效并写回净化 HTML', function () {
  let got = '';
  const box = RT.editor({ value: '样式文字', onChange: function (h) { got = h; } });
  document.body.append(box);
  const root = box.querySelector('.rt-content');
  const range = document.createRange();
  range.selectNodeContents(root);
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);

  const bold = box.querySelector('.rt-btn');
  assert.notOk(bold.classList.contains('active'), '初始为普通状态');
  assert.equal(bold.getAttribute('aria-pressed'), 'false');
  bold.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
  bold.click();
  assert.ok(/<b>|font-weight:\s*(bold|700)/.test(got), '加粗写入存储：' + got);
  assert.ok(bold.classList.contains('active'), '加粗后按钮呈激活态');
  assert.equal(bold.getAttribute('aria-pressed'), 'true');

  const selects = box.querySelectorAll('.rt-select');
  selects[0].focus();
  selects[0].value = 'SimHei';
  selects[0].dispatchEvent(new Event('change', { bubbles: true }));
  assert.ok(/font-family:\s*['"]?SimHei/.test(got), '字体写入存储：' + got);

  selects[1].focus();
  selects[1].value = '20px';
  selects[1].dispatchEvent(new Event('change', { bubbles: true }));
  assert.ok(/font-size:\s*20px/.test(got), '字号写入存储：' + got);

  const colorBtn = box.querySelector('.rt-color-btn');
  colorBtn.click();
  const swatch = box.querySelector('.rt-palette .rt-swatch[data-color="#d64541"]');
  assert.ok(swatch, '色盘提供基础红色块');
  swatch.click();
  assert.ok(/color:/.test(got), '颜色写入存储：' + got);
  assert.equal(box.querySelector('.rt-palette'), null, '选色后色盘自动收起');
  assert.equal(colorBtn.dataset.color, '#d64541', '颜色按钮记住当前颜色');
  assert.ok(/<script|onclick/.test(got) === false, '存储内容无危险代码');

  box.remove();
  sel.removeAllRanges();
});

test('富文本：行楷选项使用随应用内置的可加载字体，写入与净化往返均保留', function () {
  const box = RT.editor({ value: '行楷样本' });
  document.body.append(box);
  const fontSel = box.querySelectorAll('.rt-select')[0];
  const labels = Array.from(fontSel.options).map(function (o) { return o.textContent; });
  assert.ok(labels.indexOf('行楷') >= 0, '字体列表包含行楷：' + labels.join('/'));
  assert.equal(fontSel.options[labels.indexOf('行楷')].value, 'RSXingkai', '行楷使用内置字体名，不依赖系统安装');

  const root = box.querySelector('.rt-content');
  const range = document.createRange();
  range.selectNodeContents(root);
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
  fontSel.focus();
  fontSel.value = 'RSXingkai';
  fontSel.dispatchEvent(new Event('change', { bubbles: true }));
  assert.ok(/font-family:\s*['"]?RSXingkai/.test(root.innerHTML), '选中文字切换为行楷：' + root.innerHTML);

  const back = RT.sanitize('<span style="font-family:RSXingkai">行</span>');
  assert.ok(back.indexOf('RSXingkai') >= 0, '行楷在白名单内，存取往返保留：' + back);
  box.remove();
  sel.removeAllRanges();
});

test('富文本：内置行楷字体样式表可加载，渲染与回退字体明显不同', async function () {
  if (!document.getElementById('rsdg-xingkai-css')) {
    const link = document.createElement('link');
    link.id = 'rsdg-xingkai-css';
    link.rel = 'stylesheet';
    link.href = '../css/font-xingkai.css';
    const done = new Promise(function (resolve) { link.onload = resolve; link.onerror = resolve; });
    document.head.append(link);
    await done;
  }
  const sample = '行楷字体';
  await document.fonts.load("16px 'RSXingkai'", sample);
  const faces = Array.from(document.fonts).filter(function (f) { return f.family.indexOf('RSXingkai') >= 0; });
  assert.ok(faces.length >= 90, '字体按字集分包注册：' + faces.length);
  assert.ok(faces.some(function (f) { return f.status === 'loaded'; }), '所需字包已实际加载');

  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 64;
  const x = c.getContext('2d');
  function draw(font) {
    x.clearRect(0, 0, 160, 64);
    x.font = font;
    x.fillStyle = '#000';
    x.fillText('行楷风', 4, 48);
    return x.getImageData(0, 0, 160, 64).data;
  }
  const a = draw("48px 'RSXingkai'");
  const b = draw("48px 'NoSuchFontXYZ', 'Microsoft YaHei'");
  let diff = 0;
  for (let i = 0; i < a.length; i += 4) {
    if (a[i] !== b[i] || a[i + 3] !== b[i + 3]) diff++;
  }
  assert.ok(diff > 100, '行楷渲染与回退字体有明显差异：' + diff);
});

test('富文本编辑器：颜色盘以基础色为主，点选色块应用并记住当前色', function () {
  const box = RT.editor({ value: '色盘' });
  document.body.append(box);
  assert.equal(box.querySelector('input[type="color"]'), null, '不再使用系统取色器');

  const btn = box.querySelector('.rt-color-btn');
  assert.ok(btn, '工具条提供颜色按钮');
  assert.equal(btn.getAttribute('aria-expanded'), 'false');
  btn.click();
  let palette = box.querySelector('.rt-palette');
  assert.ok(palette, '点击展开颜色盘');
  assert.equal(btn.getAttribute('aria-expanded'), 'true');
  assert.equal(palette.querySelectorAll('.rt-swatch').length, 25, '色盘为 7×3 基础色 + 4 个中性色共 25 色');
  const labels = Array.from(palette.querySelectorAll('.rt-swatch')).map(function (s) { return s.getAttribute('aria-label'); });
  ['红', '橙', '黄', '绿', '青', '蓝', '紫'].forEach(function (name) {
    assert.ok(labels.indexOf(name) >= 0, '包含基础色：' + name);
  });
  assert.equal(palette.querySelector('.rt-swatch.active').dataset.color, '#26332f', '默认色带激活标记');

  btn.click();
  assert.equal(box.querySelector('.rt-palette'), null, '再次点击收起色盘');
  assert.equal(btn.getAttribute('aria-expanded'), 'false');

  btn.click();
  palette = box.querySelector('.rt-palette');
  palette.querySelector('.rt-swatch[data-color="#e3b23c"]').click();
  assert.equal(btn.dataset.color, '#e3b23c', '点选后按钮记住基础黄色');
  assert.equal(box.querySelector('.rt-palette'), null, '点选后收起');
  btn.click();
  assert.equal(box.querySelector('.rt-swatch.active').dataset.color, '#e3b23c', '重新打开时激活标记跟随当前色');
  btn.click();
  box.remove();
});

test('富文本编辑器：加粗可反复切换，嵌套局部细字处也能选粗或细', function () {
  const box = RT.editor({ value: '起点' });
  document.body.append(box);
  const root = box.querySelector('.rt-content');
  const bold = box.querySelector('.rt-btn');
  const sel = window.getSelection();

  function caretAtEnd() {
    const r = document.createRange();
    r.selectNodeContents(root);
    r.collapse(false);
    root.focus();
    sel.removeAllRanges();
    sel.addRange(r);
    document.dispatchEvent(new Event('selectionchange'));
  }
  function pressBold() {
    bold.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    bold.click();
  }
  function weightOf(ch) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) {
      if (n.nodeValue.indexOf(ch) >= 0) return parseInt(getComputedStyle(n.parentElement).fontWeight, 10);
    }
    return 0;
  }

  caretAtEnd();
  pressBold();
  document.execCommand('insertText', false, 'A');
  assert.ok(weightOf('A') >= 600, '开启后输入为粗体：' + root.innerHTML);
  assert.ok(bold.classList.contains('active'), '粗体时按钮激活');

  pressBold();
  document.execCommand('insertText', false, 'B');
  assert.ok(weightOf('B') < 600, '取消后紧接着输入为常规体：' + root.innerHTML);
  assert.notOk(bold.classList.contains('active'));

  pressBold();
  document.execCommand('insertText', false, 'C');
  assert.ok(weightOf('C') >= 600, '再次开启仍生效，不会卡在细体：' + root.innerHTML);
  assert.ok(bold.classList.contains('active'));

  pressBold();
  document.execCommand('insertText', false, 'D');
  assert.ok(weightOf('D') < 600, '再次取消仍生效，不会卡在粗体：' + root.innerHTML);
  assert.notOk(bold.classList.contains('active'));

  root.innerHTML = '<b>粗<span style="font-weight:normal">细</span></b>';
  const normalText = root.querySelector('span').firstChild;
  const r = document.createRange();
  r.selectNodeContents(normalText);
  r.collapse(false);
  root.focus();
  sel.removeAllRanges();
  sel.addRange(r);
  document.dispatchEvent(new Event('selectionchange'));
  assert.notOk(bold.classList.contains('active'), '粗体内部的细字处，按钮不误报激活');
  pressBold();
  document.execCommand('insertText', false, 'E');
  assert.ok(weightOf('E') >= 600, '嵌套细字处点击加粗，输入恢复粗体：' + root.innerHTML);

  box.remove();
  sel.removeAllRanges();
});

test('富文本编辑器：加粗按钮随光标所在文字切换普通/加粗视觉状态', function () {
  const box = RT.editor({ value: '<b>粗体</b>普通' });
  document.body.append(box);
  const root = box.querySelector('.rt-content');
  const bold = box.querySelector('.rt-btn');
  const sel = window.getSelection();
  assert.notOk(bold.classList.contains('active'), '未选中文字时为普通状态');

  const plainNode = Array.from(root.childNodes).find(function (n) {
    return n.nodeType === 3 && n.nodeValue.indexOf('普通') >= 0;
  });
  function select(node) {
    const r = document.createRange();
    r.selectNodeContents(node);
    root.focus();
    sel.removeAllRanges();
    sel.addRange(r);
    document.dispatchEvent(new Event('selectionchange'));
  }

  select(plainNode);
  assert.notOk(bold.classList.contains('active'), '光标在普通文字中不激活');
  assert.equal(bold.getAttribute('aria-pressed'), 'false');

  select(root.querySelector('b'));
  assert.ok(bold.classList.contains('active'), '光标在加粗文字中呈激活态');
  assert.equal(bold.getAttribute('aria-pressed'), 'true');

  select(plainNode);
  bold.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
  bold.click();
  assert.ok(bold.classList.contains('active'), '点击加粗后立即切换为激活态');

  bold.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
  bold.click();
  assert.notOk(bold.classList.contains('active'), '再次点击取消加粗后恢复普通态');
  assert.equal(bold.getAttribute('aria-pressed'), 'false');

  box.remove();
  sel.removeAllRanges();
});

test('富文本编辑器：未选中文字时设置字体/字号/颜色，随后输入自动带上样式', function () {
  const box = RT.editor({ value: '' });
  document.body.append(box);
  const root = box.querySelector('.rt-content');
  const sel = window.getSelection();
  function caretAtEnd() {
    root.focus();
    const r = document.createRange();
    r.selectNodeContents(root);
    r.collapse(false);
    sel.removeAllRanges();
    sel.addRange(r);
  }

  caretAtEnd();
  const selects = box.querySelectorAll('.rt-select');
  selects[0].focus();
  selects[0].value = 'SimHei';
  selects[0].dispatchEvent(new Event('change', { bubbles: true }));
  document.execCommand('insertText', false, '甲');
  assert.ok(/font-family:\s*['"]?SimHei/.test(root.innerHTML), '输入文字带字体：' + root.innerHTML);

  caretAtEnd();
  selects[1].focus();
  selects[1].value = '20px';
  selects[1].dispatchEvent(new Event('change', { bubbles: true }));
  document.execCommand('insertText', false, '乙');
  assert.ok(/font-size:\s*20px/.test(root.innerHTML), '输入文字带字号：' + root.innerHTML);

  caretAtEnd();
  const colorBtn2 = box.querySelector('.rt-color-btn');
  colorBtn2.click();
  box.querySelector('.rt-palette .rt-swatch[data-color="#d64541"]').click();
  document.execCommand('insertText', false, '丙');
  assert.ok(/color:/.test(root.innerHTML), '输入文字带颜色：' + root.innerHTML);

  caretAtEnd();
  const bold = box.querySelector('.rt-btn');
  bold.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
  bold.click();
  document.execCommand('insertText', false, '丁');
  assert.ok(/丁/.test(root.innerHTML) && /<b[\s>]|font-weight:\s*(bold|700)/.test(root.innerHTML), '输入文字带加粗：' + root.innerHTML);
  assert.ok(bold.classList.contains('active'), '加粗后按钮进入激活态');

  box.remove();
  sel.removeAllRanges();
});

test('富文本编辑器：折叠光标连续设字体+字号+颜色+加粗后再输入，样式全部生效', function () {
  const box = RT.editor({ value: '' });
  document.body.append(box);
  const root = box.querySelector('.rt-content');
  const sel = window.getSelection();
  function caretAtEnd() {
    root.focus();
    const r = document.createRange();
    r.selectNodeContents(root);
    r.collapse(false);
    sel.removeAllRanges();
    sel.addRange(r);
  }
  function styleOf(ch) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) {
      if (n.nodeValue.indexOf(ch) >= 0) return getComputedStyle(n.parentElement);
    }
    return null;
  }
  const selects = box.querySelectorAll('.rt-select');
  const bold = box.querySelector('.rt-btn');

  caretAtEnd();
  selects[0].focus();
  selects[0].value = 'KaiTi';
  selects[0].dispatchEvent(new Event('change', { bubbles: true }));
  selects[1].focus();
  selects[1].value = '20px';
  selects[1].dispatchEvent(new Event('change', { bubbles: true }));
  const colorBtn = box.querySelector('.rt-color-btn');
  colorBtn.click();
  box.querySelector('.rt-palette .rt-swatch[data-color="#d64541"]').click();
  bold.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
  bold.click();
  document.execCommand('insertText', false, '甲');

  let cs = styleOf('甲');
  assert.ok(cs, '输入文字存在：' + root.innerHTML);
  assert.ok(cs.fontFamily.indexOf('KaiTi') >= 0, '多项设置后字体仍生效：' + root.innerHTML);
  assert.equal(cs.fontSize, '20px', '多项设置后字号仍生效：' + root.innerHTML);
  assert.ok(cs.color === 'rgb(214, 69, 65)', '多项设置后颜色仍生效：' + root.innerHTML);
  assert.ok(parseInt(cs.fontWeight, 10) >= 600, '多项设置后加粗仍生效：' + root.innerHTML);

  document.execCommand('insertText', false, '乙');
  cs = styleOf('乙');
  assert.ok(cs && cs.fontFamily.indexOf('KaiTi') >= 0 && cs.fontSize === '20px', '继续输入沿用组合样式：' + root.innerHTML);

  bold.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
  bold.click();
  document.execCommand('insertText', false, '丙');
  cs = styleOf('丙');
  assert.ok(cs && parseInt(cs.fontWeight, 10) < 600, '组合样式内取消加粗仅影响粗细：' + root.innerHTML);
  assert.ok(cs.fontFamily.indexOf('KaiTi') >= 0 && cs.fontSize === '20px' && cs.color === 'rgb(214, 69, 65)', '取消加粗不丢其他样式：' + root.innerHTML);

  box.remove();
  sel.removeAllRanges();
});

test('富文本编辑器：恢复默认按钮把字体/字号/颜色/加粗归零，之后输入回到默认', function () {
  const box = RT.editor({ value: '' });
  document.body.append(box);
  const root = box.querySelector('.rt-content');
  const sel = window.getSelection();
  function caretAtEnd() {
    root.focus();
    const r = document.createRange();
    r.selectNodeContents(root);
    r.collapse(false);
    sel.removeAllRanges();
    sel.addRange(r);
  }
  function styleOf(ch) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) {
      if (n.nodeValue.indexOf(ch) >= 0) return getComputedStyle(n.parentElement);
    }
    return null;
  }
  const selects = box.querySelectorAll('.rt-select');
  const bold = box.querySelector('.rt-btn');
  const resetBtn = box.querySelector('.rt-reset-btn');
  assert.ok(resetBtn, '颜色按钮旁提供恢复默认小按钮');

  caretAtEnd();
  selects[0].focus();
  selects[0].value = 'KaiTi';
  selects[0].dispatchEvent(new Event('change', { bubbles: true }));
  selects[1].focus();
  selects[1].value = '20px';
  selects[1].dispatchEvent(new Event('change', { bubbles: true }));
  box.querySelector('.rt-color-btn').click();
  box.querySelector('.rt-palette .rt-swatch[data-color="#d64541"]').click();
  bold.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
  bold.click();
  document.execCommand('insertText', false, '甲');
  assert.ok(bold.classList.contains('active'), '重置前加粗为激活态');

  caretAtEnd();
  resetBtn.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
  resetBtn.click();
  assert.equal(selects[0].value, 'Microsoft YaHei', '字体下拉回到默认');
  assert.equal(selects[1].value, '14px', '字号下拉回到默认');
  assert.equal(box.querySelector('.rt-color-dot').style.background, 'rgb(38, 51, 47)', '颜色圆点回到默认墨黑');
  assert.notOk(bold.classList.contains('active'), '加粗按钮退出激活态');
  assert.equal(bold.getAttribute('aria-pressed'), 'false');

  document.execCommand('insertText', false, '乙');
  const cs = styleOf('乙');
  assert.ok(cs, '重置后输入存在：' + root.innerHTML);
  assert.ok(cs.fontFamily.indexOf('Microsoft YaHei') >= 0, '重置后字体回到默认：' + root.innerHTML);
  assert.equal(cs.fontSize, '14px', '重置后字号回到默认：' + root.innerHTML);
  assert.equal(cs.color, 'rgb(38, 51, 47)', '重置后颜色回到默认墨黑：' + root.innerHTML);
  assert.ok(parseInt(cs.fontWeight, 10) < 600, '重置后文字不再加粗：' + root.innerHTML);

  const old = styleOf('甲');
  assert.ok(old && old.fontFamily.indexOf('KaiTi') >= 0 && old.fontSize === '20px' && old.color === 'rgb(214, 69, 65)', '重置只影响之后输入，旧文字样式保留');
  box.remove();
  sel.removeAllRanges();
});

test('富文本编辑器：恢复默认按钮清除选中文字的全部样式', function () {
  let got = '';
  const box = RT.editor({ value: '样式文字', onChange: function (h) { got = h; } });
  document.body.append(box);
  const root = box.querySelector('.rt-content');
  const sel = window.getSelection();
  const range = document.createRange();
  range.selectNodeContents(root);
  sel.removeAllRanges();
  sel.addRange(range);

  const selects = box.querySelectorAll('.rt-select');
  const bold = box.querySelector('.rt-btn');
  bold.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
  bold.click();
  selects[0].focus();
  selects[0].value = 'SimHei';
  selects[0].dispatchEvent(new Event('change', { bubbles: true }));
  selects[1].focus();
  selects[1].value = '20px';
  selects[1].dispatchEvent(new Event('change', { bubbles: true }));
  const colorBtn = box.querySelector('.rt-color-btn');
  colorBtn.click();
  box.querySelector('.rt-palette .rt-swatch[data-color="#d64541"]').click();
  assert.ok(/<b>|font-weight:\s*(bold|700)/.test(got) && /font-family/.test(got) && /font-size/.test(got) && /color:/.test(got), '重置前样式齐全：' + got);

  const resetBtn = box.querySelector('.rt-reset-btn');
  resetBtn.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
  resetBtn.click();
  assert.equal(RT.plain(got), '样式文字', '文字内容保留');
  assert.notOk(/<b[\s>]|font-|color:/.test(got), '样式全部清除：' + got);
  assert.equal(selects[0].value, 'Microsoft YaHei', '字体下拉回到默认');
  assert.equal(selects[1].value, '14px', '字号下拉回到默认');
  assert.notOk(bold.classList.contains('active'), '加粗按钮退出激活态');

  box.remove();
  sel.removeAllRanges();
});

test('表格：选中新单元格后先设样式再输入，样式保持而不回退默认', function () {
  const db = RS.storage.makeDefaultDb();
  const t = RS.model.createTable(db, 2, 2);
  const app = fakeApp24(db);
  const view = RS.views.plansTable(app, { id: t.id });
  document.body.append(view);
  const sel = window.getSelection();

  const td = view.querySelector('td[data-r="0"][data-c="0"]');
  td.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse', button: 0, pointerId: 71 }));
  td.focus();
  const r = document.createRange();
  r.selectNodeContents(td);
  r.collapse(true);
  sel.removeAllRanges();
  sel.addRange(r);

  const fontSel = view.querySelectorAll('.rt-select')[0];
  fontSel.focus();
  fontSel.value = 'KaiTi';
  fontSel.dispatchEvent(new Event('change', { bubbles: true }));
  document.execCommand('insertText', false, '楷');
  assert.ok(/font-family:\s*['"]?KaiTi/.test(td.innerHTML), '新单元格中输入的字体生效：' + td.innerHTML);
  assert.ok(/font-family:\s*['"]?KaiTi/.test(t.cells[0][0]), '字体写入单元格数据：' + t.cells[0][0]);

  const bold = view.querySelector('.rt-btn');
  bold.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
  bold.click();
  document.execCommand('insertText', false, '粗');
  assert.ok(/<b[\s>]|font-weight:\s*(bold|700)/.test(td.innerHTML), '继续输入的加粗生效：' + td.innerHTML);
  assert.ok(/楷[\s\S]*粗|粗[\s\S]*楷/.test(RS.richtext.plain(t.cells[0][0])), '两次输入都写入同一单元格');

  view.remove();
  sel.removeAllRanges();
});

test('便签：旧纯文本原样显示，编辑后以净化 HTML 保存', function () {
  const db = RS.storage.makeDefaultDb();
  db.note = '第一行\n第二行';
  const app = fakeApp24(db);
  const view = RS.views.home(app);
  const root = view.querySelector('.note-editor .rt-content');
  assert.ok(root, '便签使用富文本编辑区');
  assert.equal(root.textContent, '第一行第二行');
  assert.ok(root.innerHTML.indexOf('<br>') >= 0);
  root.innerHTML = '<b>重点</b><span onclick="x">内容</span>';
  root.dispatchEvent(new Event('input', { bubbles: true }));
  assert.equal(db.note, '<b>重点</b>内容', '事件属性被清理，无样式 span 被展开');
  view.remove();
});

test('表格：单元格富文本存储、渲染与 PDF 导出保留样式', function () {
  const db = RS.storage.makeDefaultDb();
  const t = RS.model.createTable(db, 2, 2);
  RS.model.setCell(t, 1, 1, '甲\n乙');
  const app = fakeApp24(db);
  const view = RS.views.plansTable(app, { id: t.id });
  document.body.append(view);

  assert.ok(view.querySelector('.rt-toolbar-row .rt-btn'), '表格提供样式工具条');
  const td = view.querySelector('td[data-r="0"][data-c="0"]');
  assert.ok(td, '单元格带行列坐标');
  const legacy = view.querySelector('td[data-r="1"][data-c="1"]');
  assert.equal(legacy.innerHTML, '甲<br>乙', '旧纯文本按换行渲染');

  td.innerHTML = '<b>重点</b><span style="color: rgb(214, 106, 95)">红字</span>';
  td.dispatchEvent(new Event('input', { bubbles: true }));
  const saved = t.cells[0][0];
  assert.ok(saved.indexOf('<b>重点</b>') >= 0, '加粗入库');
  assert.ok(/color:/.test(saved), '颜色入库');

  const runs = RS.printers.richRuns(t.cells[0][0]);
  assert.ok(runs.some(function (r) { return r.bold && r.text.indexOf('重点') >= 0; }), '导出保留加粗');
  assert.ok(runs.some(function (r) { return /rgba?\(214, 106, 95/.test(r.color) && r.text.indexOf('红字') >= 0; }), '导出保留颜色');
  const legacyRuns = RS.printers.richRuns(t.cells[1][1]);
  assert.equal(legacyRuns.map(function (r) { return r.text; }).join(''), '甲\n乙', '旧纯文本换行保留');
  view.remove();
});

test('列表：富文本主题的摘要不显示标签', function () {
  const db = RS.storage.makeDefaultDb();
  const l = RS.model.createLesson(db);
  l.topic = '<b>先想</b>再动手';
  const app = fakeApp24(db);
  const view = RS.views.study(app);
  assert.equal(view.querySelector('.doc-row .doc-meta').textContent, '先想再动手');
});
