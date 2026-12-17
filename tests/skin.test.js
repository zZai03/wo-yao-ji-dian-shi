// 皮肤系统：目录完整性 / 持久化 / 变量应用 / 面板 / 个性与夜间视觉 / 对比度守卫
const SK = RS.skin;

function skinCleanup() {
  SK.MANAGED.forEach(function (k) { document.documentElement.style.removeProperty(k); });
  document.documentElement.removeAttribute('data-skin');
  document.documentElement.removeAttribute('data-group');
  document.documentElement.removeAttribute('data-mode');
  const art = document.querySelector('#phone > .skin-art');
  if (art) art.remove();
  try { localStorage.removeItem('rsdg_skin'); } catch (_) {}
}

// ---- 颜色对比度工具 ----
function parseColor(str) {
  str = String(str).trim();
  let m = /^#([0-9a-f]{6})$/i.exec(str);
  if (m) {
    const n = parseInt(m[1], 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255, a: 1 };
  }
  m = /^rgba?\(([^)]+)\)$/i.exec(str);
  if (m) {
    const p = m[1].split(/[,\/\s]+/).filter(Boolean).map(Number);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  }
  return { r: 0, g: 0, b: 0, a: 1 };
}
function composite(fg, bg) {
  const a = fg.a;
  return { r: a * fg.r + (1 - a) * bg.r, g: a * fg.g + (1 - a) * bg.g, b: a * fg.b + (1 - a) * bg.b, a: 1 };
}
function luminance(c) {
  const f = function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
}
function contrast(c1, c2) {
  const l1 = luminance(c1), l2 = luminance(c2);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}
function cardOverPaper(vars) {
  return composite(parseColor(vars['--card']), parseColor(vars['--paper']));
}

test('皮肤目录：经典≥5 含现用青瓷，个性≥8 含指定主题，字段齐全', function () {
  assert.ok(SK.CLASSIC.length >= 5, '经典至少 5 款');
  assert.ok(SK.get('qingci'), '含现用青瓷默认皮肤');
  assert.equal(SK.DEFAULT_ID, 'qingci');
  const personalIds = SK.PERSONAL.map(function (s) { return s.id; });
  ['sky', 'mountains', 'galaxy', 'pets', 'vangogh-night', 'monet', 'nianhu', 'salary-cat', 'shinchan'].forEach(function (id) {
    assert.ok(personalIds.indexOf(id) >= 0, '个性含主题 ' + id);
  });
  assert.ok(SK.PERSONAL.length >= 8, '个性至少 8 款');
  SK.CATALOG.forEach(function (s) {
    assert.ok(s.name && s.group && s.vars, '每款皮肤有名称/分类/变量：' + s.id);
    assert.ok(s.group === 'classic' || s.group === 'personal', '分类合法：' + s.id);
    if (s.group === 'personal') {
      ['--a1', '--a2', '--a3', '--a4'].forEach(function (k) {
        assert.ok(s.vars[k] && s.vars[k].indexOf('gradient') >= 0, '个性皮肤有功能区渐变 ' + k + '：' + s.id);
      });
      assert.ok(s.art || s.img, '个性皮肤有背景画或素材图：' + s.id);
    }
  });
  assert.equal(SK.CATALOG.length, SK.CLASSIC.length + SK.PERSONAL.length);
  assert.equal(SK.get('nope'), null, '未知 id 返回 null');
});

test('皮肤持久化：往返一致，非法值回退默认，偏好不入 db', function () {
  let orig = null;
  try { orig = localStorage.getItem('rsdg_skin'); } catch (_) {}
  try {
    SK.writeState({ skin: 'khaki', mode: 'day', nightSkin: '' });
    assert.deep(SK.readState(), { skin: 'khaki', mode: 'day', nightSkin: '' });
    SK.writeState({ skin: 'galaxy', mode: 'night', nightSkin: 'galaxy' });
    assert.deep(SK.readState(), { skin: 'galaxy', mode: 'night', nightSkin: 'galaxy' });
    SK.writeState({ skin: 'ghost', mode: 'noon', nightSkin: 'pets' });
    assert.deep(SK.readState(), { skin: 'qingci', mode: 'day', nightSkin: '' }, '非法皮肤/模式/夜空皮肤回退默认');
    localStorage.removeItem('rsdg_skin');
    assert.deep(SK.readState(), { skin: 'qingci', mode: 'day', nightSkin: '' }, '无记录回退默认');
    const db = RS.storage.makeDefaultDb();
    assert.equal(db.skin, undefined, '皮肤偏好不写入 db');
    assert.equal(db.mode, undefined);
  } finally {
    try { if (orig === null) localStorage.removeItem('rsdg_skin'); else localStorage.setItem('rsdg_skin', orig); } catch (_) {}
  }
});

test('皮肤变量：夜间用 NIGHT，经典合并基准，个性含渐变', function () {
  assert.deep(SK.varsFor({ skin: 'qingci', mode: 'day' }), SK.BASE, '青瓷即基准');
  const khaki = SK.varsFor({ skin: 'khaki', mode: 'day' });
  assert.equal(khaki['--bg'], SK.get('khaki').vars['--bg']);
  assert.equal(khaki['--radius'], undefined, '不管理圆角');
  assert.equal(khaki['--accent'], SK.get('khaki').vars['--accent']);
  const sky = SK.varsFor({ skin: 'sky', mode: 'day' });
  assert.ok(sky['--a1'].indexOf('gradient') >= 0);
  assert.deep(SK.varsFor({ skin: 'sky', mode: 'night' }), SK.NIGHT.vars, '纯夜间忽略所选皮肤');
  const nightGalaxy = SK.varsFor({ skin: 'qingci', mode: 'night', nightSkin: 'galaxy' });
  assert.deep(nightGalaxy, SK.varsFor({ skin: 'galaxy', mode: 'day' }), '夜空皮肤用白天同一套变量');
  assert.ok(nightGalaxy['--a1'].indexOf('gradient') >= 0);
  const nightPets = SK.varsFor({ skin: 'qingci', mode: 'night', nightSkin: 'pets' });
  assert.equal(nightPets['--bg'], SK.NIGHT.vars['--bg'], '白名单外皮肤夜间忽略');
});

test('皮肤应用：写入变量与属性，切换时清除残留渐变', function () {
  const root = document.createElement('div');
  document.body.append(root);
  try {
    SK.applyTo(root, { skin: 'sky', mode: 'day' });
    assert.equal(root.getAttribute('data-skin'), 'sky');
    assert.equal(root.getAttribute('data-group'), 'personal');
    assert.equal(root.getAttribute('data-mode'), 'day');
    assert.ok(root.style.getPropertyValue('--a1').indexOf('gradient') >= 0);
    assert.equal(root.style.getPropertyValue('--bg'), SK.get('sky').vars['--bg']);

    SK.applyTo(root, { skin: 'khaki', mode: 'day' });
    assert.equal(root.style.getPropertyValue('--a1'), '', '切到经典清除个性渐变残留');
    assert.equal(root.getAttribute('data-group'), 'classic');
    assert.equal(root.style.getPropertyValue('--bg'), SK.get('khaki').vars['--bg']);

    SK.applyTo(root, { skin: 'sky', mode: 'night' });
    assert.equal(root.getAttribute('data-mode'), 'night');
    assert.equal(root.getAttribute('data-skin'), null, '纯夜间移除皮肤标识');
    assert.equal(root.getAttribute('data-group'), null);
    assert.equal(root.style.getPropertyValue('--a1'), '', '夜间清除渐变');
    assert.equal(root.style.getPropertyValue('--ink'), SK.NIGHT.vars['--ink']);

    SK.applyTo(root, { skin: 'qingci', mode: 'night', nightSkin: 'vangogh-night' });
    assert.equal(root.getAttribute('data-mode'), 'night');
    assert.equal(root.getAttribute('data-skin'), 'vangogh-night', '夜空皮肤在夜间生效');
    assert.equal(root.getAttribute('data-group'), 'personal');
    assert.ok(root.style.getPropertyValue('--a1').indexOf('gradient') >= 0, '夜空皮肤保留渐变按键');
    assert.equal(root.style.getPropertyValue('--bg'), SK.get('vangogh-night').vars['--bg']);
  } finally { root.remove(); }
});

test('背景画：白天个性挂载 SVG，夜间与经典不挂载', function () {
  const phone = document.createElement('div');
  phone.id = 'phone';
  document.body.append(phone);
  try {
    SK.mountArt({ skin: 'sky', mode: 'day' });
    let art = phone.querySelector('.skin-art');
    assert.ok(art, '个性白天挂载背景画');
    assert.ok(art.querySelector('svg'), '背景画为 SVG');
    assert.equal(art.getAttribute('aria-hidden'), 'true');
    SK.mountArt({ skin: 'galaxy', mode: 'day' });
    assert.equal(phone.querySelectorAll('.skin-art').length, 1, '切换不重复挂载');
    SK.mountArt({ skin: 'monet', mode: 'day' });
    art = phone.querySelector('.skin-art');
    assert.ok(art.classList.contains('skin-art-composed'), '日出·印象为场景皮肤');
    assert.ok(art.querySelector('img.skin-monet-bg'), '日出·印象使用整幅参考画（取景裁掉水印）');
    assert.equal(phone.querySelectorAll('.skin-art').length, 1, '素材切换不重复挂载');
    SK.mountArt({ skin: 'vangogh-night', mode: 'day' });
    art = phone.querySelector('.skin-art');
    assert.ok(art.classList.contains('skin-art-composed'), '星月夜为场景皮肤');
    assert.ok(art.querySelector('img.skin-vg-bg'), '星月夜使用整幅参考画（取景裁掉豆包水印）');
    assert.equal(phone.querySelectorAll('.skin-art').length, 1, '整画切换不重复挂载');
    SK.mountArt({ skin: 'salary-cat', mode: 'day' });
    art = phone.querySelector('.skin-art');
    assert.ok(art.classList.contains('skin-art-composed'), '场景皮肤标记 composed 层');
    assert.ok(art.querySelector('svg.skin-scene'), '场景皮肤内嵌重绘场景 SVG');
    assert.ok(art.querySelector('.skin-kit-heart img.skin-actor'), '爱心小猫为用户原图抠图');
    assert.ok(art.querySelector('.skin-kit-blow img.skin-actor'), '吹气小猫为用户原图抠图');
    assert.ok(art.querySelector('.skin-kit-nose img.skin-actor'), '捂鼻子小猫为用户原图抠图');
    assert.ok(art.querySelector('.skin-kit-loaf img.skin-actor'), '趴地小猫为原图抠图');
    assert.equal(art.querySelectorAll('img.skin-actor').length, 5, '四只猫+吹气团共 5 张原图抠图');
    assert.equal(phone.querySelectorAll('.skin-art').length, 1, '场景切换不重复挂载');
    SK.mountArt({ skin: 'sky', mode: 'night' });
    assert.equal(phone.querySelector('.skin-art'), null, '纯夜间移除背景画');
    SK.mountArt({ skin: 'qingci', mode: 'night', nightSkin: 'galaxy' });
    art = phone.querySelector('.skin-art');
    assert.ok(art && art.querySelector('svg'), '夜间星空皮肤挂载背景画');
    SK.mountArt({ skin: 'khaki', mode: 'day' });
    assert.equal(phone.querySelector('.skin-art'), null, '经典无背景画');
  } finally { phone.remove(); }
});

test('场景皮肤：抠图素材在底部空白带，功能区按键与卡片均不遮挡', async function () {
  const db = RS.storage.makeDefaultDb();
  const t = RS.model.createTable(db);
  RS.model.pinDoc(db, 'plans', 'table', t.id);
  const sandbox = await styledSandbox(db, function (app) { return RS.views.home(app); });
  const phone = sandbox.host.shadowRoot.querySelector('#phone');
  const view = sandbox.view;
  const gridRect = view.querySelector('.area-grid').getBoundingClientRect();
  const topRect = view.querySelector('.top-zone').getBoundingClientRect();
  ['salary-cat', 'nianhu', 'shinchan', 'monet', 'vangogh-night'].forEach(function (id) {
    const skin = SK.get(id);
    assert.ok(skin.scene, id + ' 标记为场景皮肤');
    const old = phone.querySelector('.skin-art');
    if (old) old.remove();
    const layer = document.createElement('div');
    layer.className = 'skin-art skin-art-composed';
    layer.innerHTML = skin.art();
    phone.prepend(layer);
    SK.applyTo(phone, { skin: id, mode: 'day' });
    if (id === 'monet') assert.ok(layer.querySelector('img.skin-monet-bg'), id + ' 为整幅参考画');
    else if (id === 'vangogh-night') assert.ok(layer.querySelector('img.skin-vg-bg'), id + ' 为整幅参考画');
    else assert.ok(layer.querySelector('svg.skin-scene'), id + ' 重绘场景为 SVG');
    const actors = Array.prototype.slice.call(layer.querySelectorAll('img.skin-actor'));
    if (id === 'salary-cat') {
      assert.equal(actors.length, 5, '月薪喵四只猫+吹气团共 5 张原图抠图');
      actors.forEach(function (im) {
        assert.ok(/kit-(heart|nose|blow|blow-puff|loaf)\.png$/.test(im.getAttribute('src')), '抠图来源为原图素材 kit-*.png');
      });
      const heart = layer.querySelector('.skin-kit-heart').getBoundingClientRect();
      assert.ok(heart.top > 0 && heart.bottom <= topRect.top + 8, '爱心小猫立在标题右侧、便签卡片上沿');
      Array.prototype.forEach.call(view.querySelectorAll('.head-actions button'), function (b) {
        const br = b.getBoundingClientRect();
        const hx = Math.min(heart.right, br.right) - Math.max(heart.left, br.left);
        const hy = Math.min(heart.bottom, br.bottom) - Math.max(heart.top, br.top);
        assert.ok(hx <= 0 || hy <= 0, '爱心小猫不与头部按钮冲突');
      });
      const blow = layer.querySelector('.skin-kit-blow').getBoundingClientRect();
      assert.ok(blow.top < topRect.bottom && blow.bottom > topRect.top, '吹气小猫卡在置顶卡片边缘（部分被卡片挡住）');
      const puff = layer.querySelector('.skin-kit-puff').getBoundingClientRect();
      assert.ok(puff.bottom <= blow.top + 2, '吹气团悬在小猫头顶上方');
      Array.prototype.forEach.call(view.querySelectorAll('.area-grid .area-btn'), function (b) {
        const br = b.getBoundingClientRect();
        const bx = Math.min(blow.right, br.right) - Math.max(blow.left, br.left);
        const by = Math.min(blow.bottom, br.bottom) - Math.max(blow.top, br.top);
        assert.ok(bx <= 0 || by <= 0, '吹气小猫不与功能区按键冲突');
      });
      const nose = layer.querySelector('.skin-kit-nose').getBoundingClientRect();
      assert.ok(nose.top >= gridRect.bottom - 0.5, '捂鼻子小猫在功能区下方空白带');
      assert.ok(nose.height >= 110, '捂鼻子小猫为放大形态：' + nose.height);
      const loaf = layer.querySelector('.skin-kit-loaf').getBoundingClientRect();
      assert.ok(loaf.top >= gridRect.bottom - 0.5, '趴地小猫也在功能区下方空白带');
      assert.ok(loaf.width >= 70, '趴地小猫保持原有体量：' + loaf.width);
      assert.ok(loaf.left >= nose.right - 10 && loaf.left - nose.right <= 40, '趴地小猫紧邻捂鼻子小猫');
      Array.prototype.forEach.call(view.querySelectorAll('.area-grid .area-btn'), function (b) {
        const br = b.getBoundingClientRect();
        const ox = Math.min(loaf.right, br.right) - Math.max(loaf.left, br.left);
        const oy = Math.min(loaf.bottom, br.bottom) - Math.max(loaf.top, br.top);
        assert.ok(ox <= 0 || oy <= 0, '趴地小猫不与功能区按键冲突');
      });
    } else if (id === 'monet') {
      assert.equal(actors.length, 0, '日出·印象无抠图素材');
      const bg = layer.querySelector('img.skin-monet-bg');
      const br = bg.getBoundingClientRect();
      const pr0 = phone.getBoundingClientRect();
      const sunX = br.left + br.width * 0.514;
      const sunY = br.top + br.height * 0.252;
      assert.ok(sunY > pr0.top && sunY < topRect.top, '太阳在主界面上方（便签卡片之上）');
      assert.ok(sunX > pr0.left && sunX < pr0.right, '太阳在屏宽内');
      const boatTop = br.top + br.height * 0.723;
      const boatBottom = br.top + br.height * 0.86;
      assert.ok(boatTop >= gridRect.bottom - 2, '小船落在功能区按键之下');
      assert.ok(boatBottom <= pr0.bottom + 2, '船身完整在屏内');
      const wmX = br.left + br.width * 0.85;
      const wmY = br.top + br.height * 0.965;
      assert.ok(wmX > pr0.right || wmY > pr0.bottom, '水印被取景裁出画面');
      assert.ok(br.left <= pr0.left && br.right >= pr0.right, '画面铺满屏宽');
    } else if (id === 'vangogh-night') {
      assert.equal(actors.length, 0, '星月夜无抠图素材');
      const bg = layer.querySelector('img.skin-vg-bg');
      const br = bg.getBoundingClientRect();
      const pr0 = phone.getBoundingClientRect();
      const moonX = br.left + br.width * 0.4936;
      const moonY = br.top + br.height * 0.1444;
      assert.ok(moonY > pr0.top && moonY < topRect.top, '月亮在页头空白（便签卡片之上）');
      assert.ok(moonX > pr0.left && moonX < pr0.right, '月亮在屏宽内');
      const roofY = br.top + br.height * 0.847;
      const houseBottom = br.top + br.height * 0.947;
      assert.ok(roofY >= gridRect.bottom - 2, '村庄房子落在功能区按键之下');
      assert.ok(houseBottom <= pr0.bottom + 2, '房子完整在屏内');
      const wmX = br.left + br.width * 0.868;
      const wmY = br.top + br.height * 0.978;
      assert.ok(wmX > pr0.right || wmY > pr0.bottom, '豆包水印被取景裁出画面');
      assert.ok(br.left <= pr0.left && br.right >= pr0.right, '画面铺满屏宽');
    } else {
      assert.equal(actors.length, 1, id + ' 单抠图素材');
    }
    const pr = phone.getBoundingClientRect();
    if (id !== 'salary-cat') actors.forEach(function (actor) {
      const ar = actor.getBoundingClientRect();
      if (id !== 'salary-cat') assert.ok(ar.width >= 150, id + ' 素材足够大：' + ar.width);
      assert.ok(ar.top >= gridRect.bottom - 0.5, id + ' 素材顶边在功能区之下：' + ar.top + ' vs ' + gridRect.bottom);
      assert.ok(ar.bottom <= pr.bottom - 4, id + ' 素材完整在屏内');
      Array.prototype.forEach.call(view.querySelectorAll('.area-grid .area-btn'), function (b) {
        const br = b.getBoundingClientRect();
        const ox = Math.min(ar.right, br.right) - Math.max(ar.left, br.left);
        const oy = Math.min(ar.bottom, br.bottom) - Math.max(ar.top, br.top);
        assert.ok(ox <= 0 || oy <= 0, id + ' 素材不被功能区按键遮挡');
      });
      const ox = Math.min(ar.right, topRect.right) - Math.max(ar.left, topRect.left);
      const oy = Math.min(ar.bottom, topRect.bottom) - Math.max(ar.top, topRect.top);
      assert.ok(ox <= 0 || oy <= 0, id + ' 素材不被顶部卡片遮挡');
    });
  });
  sandbox.host.remove();
});

test('萌宠：仓鼠替代面包猫、标题右侧浅爪印、面板缩略图含仓鼠', async function () {
  const db = RS.storage.makeDefaultDb();
  const sandbox = await styledSandbox(db, function (app) { return RS.views.home(app); });
  const phone = sandbox.host.shadowRoot.querySelector('#phone');
  const view = sandbox.view;
  const layer = document.createElement('div');
  layer.className = 'skin-art';
  layer.innerHTML = SK.get('pets').art();
  phone.prepend(layer);
  SK.applyTo(phone, { skin: 'pets', mode: 'day' });
  const hamster = layer.querySelector('.skin-hamster');
  assert.ok(hamster, '毛线球右边是小仓鼠');
  assert.ok(layer.querySelector('.skin-ball'), '毛线球保留');
  const gridRect = view.querySelector('.area-grid').getBoundingClientRect();
  const hr = hamster.getBoundingClientRect();
  assert.ok(hr.top >= gridRect.bottom - 0.5, '仓鼠在功能区下方空白带');
  assert.ok(hr.bottom <= phone.getBoundingClientRect().bottom, '仓鼠完整在屏内');
  const h1 = view.querySelector('.home-head h1');
  const range = document.createRange();
  range.selectNodeContents(h1);
  const titleRect = range.getBoundingClientRect();
  const headRect = view.querySelector('.home-head').getBoundingClientRect();
  const skinBtn = view.querySelector('.skin-btn').getBoundingClientRect();
  const headPaws = Array.from(layer.querySelectorAll('.skin-paw-head'));
  assert.equal(headPaws.length, 3, '标题右侧一串三枚小爪印');
  headPaws.forEach(function (p) {
    const pr = p.getBoundingClientRect();
    assert.ok(pr.left >= titleRect.right - 2, '爪印在标题文字右侧');
    assert.ok(pr.right <= skinBtn.left + 2, '爪印不侵入皮肤按钮');
    assert.ok(pr.top >= headRect.top && pr.bottom <= headRect.bottom, '爪印落在页头空白带');
    assert.ok(parseFloat(getComputedStyle(p).opacity) <= 0.2, '爪印足够浅');
  });
  sandbox.host.remove();

  const stubApp = { db: RS.storage.makeDefaultDb(), save: function () {}, rerender: function () {} };
  let handle = null;
  try {
    SK.apply({ skin: 'pets', mode: 'day', nightSkin: '' });
    handle = SK.openPanel(stubApp);
    const panel = document.querySelector('.skin-panel');
    panel.querySelectorAll('.skin-tabs .seg-btn')[1].dispatchEvent(new MouseEvent('click', { bubbles: true }));
    const card = panel.querySelector('.skin-card[data-skin-id="pets"]');
    assert.ok(card.querySelector('svg'), '萌宠缩略图为手绘 SVG');
    assert.ok(card.querySelector('.skin-thumb-hamster'), '萌宠缩略图含小仓鼠');
  } finally {
    if (handle) handle.close();
    skinCleanup();
  }
});

test('星月夜面板缩略图：与日出·印象一致用真实画作裁剪图（扁铭牌）', async function () {
  assert.equal(SK.get('vangogh-night').img, 'vangogh.jpg', '星月夜带画作缩略图字段');
  const stubApp = { db: RS.storage.makeDefaultDb(), save: function () {}, rerender: function () {} };
  let handle = null;
  try {
    SK.apply({ skin: SK.DEFAULT_ID, mode: 'day', nightSkin: '' });
    handle = SK.openPanel(stubApp);
    const panel = document.querySelector('.skin-panel');
    panel.querySelectorAll('.skin-tabs .seg-btn')[1].dispatchEvent(new MouseEvent('click', { bubbles: true }));
    const vg = panel.querySelector('.skin-card[data-skin-id="vangogh-night"]');
    const vgThumb = vg.querySelector('.skin-thumb .skin-thumb-bg.skin-thumb-img');
    assert.ok(vgThumb, '星月夜缩略图为真实画作底图（同日出·印象）');
    assert.notOk(vg.querySelector('.skin-thumb svg'), '星月夜缩略图不再用 SVG 漩涡示意');
    assert.ok(/img\/skins\/vangogh\.jpg/.test(vgThumb.getAttribute('style') || ''), '星月夜缩略图指向 vangogh.jpg');
    const monetThumb = panel.querySelector('.skin-card[data-skin-id="monet"] .skin-thumb-img');
    assert.ok(monetThumb && /img\/skins\/monet\.jpg/.test(monetThumb.getAttribute('style') || ''), '日出·印象缩略图对照仍为 monet.jpg');
    await new Promise(function (resolve, reject) {
      const img = new Image();
      img.onload = function () {
        try {
          assert.ok(img.naturalWidth > img.naturalHeight, 'vangogh.jpg 为横向取景：' + img.naturalWidth + '×' + img.naturalHeight);
          assert.ok(Math.abs(img.naturalWidth / img.naturalHeight - 2.1) < 0.05, 'vangogh.jpg 宽高比接近面板铭牌（≈2.1:1）');
          resolve();
        } catch (err) { reject(err); }
      };
      img.onerror = function () { reject(new Error('vangogh.jpg 加载失败')); };
      img.src = '../img/skins/vangogh.jpg';
    });
  } finally {
    if (handle) handle.close();
    skinCleanup();
  }
});

test('主页：皮肤键在备份键左侧，点击打开皮肤面板', async function () {
  const db = RS.storage.makeDefaultDb();
  const sandbox = await styledSandbox(db, function (app) { return RS.views.home(app); });
  const view = sandbox.view;
  const actions = view.querySelector('.head-actions');
  const skinBtn = actions.querySelector('.skin-btn');
  const backupBtn = Array.from(actions.querySelectorAll('.ghost-btn')).find(function (b) { return b.textContent === '备份'; });
  assert.ok(skinBtn && backupBtn, '皮肤键与备份键都在头部右侧');
  assert.equal(skinBtn.textContent, '皮肤');
  assert.ok(skinBtn.getBoundingClientRect().right <= backupBtn.getBoundingClientRect().left + 0.5, '皮肤键在备份键左侧');
  sandbox.host.remove();
});

test('皮肤面板：白天/夜间同一界面，白天全部开放，夜间仅星空两款开放', function () {
  const stubApp = { db: RS.storage.makeDefaultDb(), save: function () {}, rerender: function () {} };
  let handle = null;
  try {
    SK.apply({ skin: SK.DEFAULT_ID, mode: 'day', nightSkin: '' });
    handle = SK.openPanel(stubApp);
    const panel = document.querySelector('.skin-panel');
    assert.ok(panel, '面板已打开');
    assert.equal(panel.querySelectorAll('.skin-mode-btn').length, 2, '白天/夜间两个模式键');
    const tabs = panel.querySelectorAll('.skin-tabs .seg-btn');
    assert.equal(tabs.length, 2, '经典/个性两个分类键');
    assert.deep(Array.from(tabs).map(function (t) { return t.textContent; }), ['经典', '个性']);
    assert.equal(panel.querySelectorAll('.skin-card').length, SK.CLASSIC.length, '默认展示经典网格');
    assert.equal(panel.querySelectorAll('.skin-card.locked').length, 0, '白天经典全部开放');
    assert.ok(panel.querySelector('.skin-card[data-skin-id="qingci"]').classList.contains('active'), '青瓷默认选中');
    panel.querySelector('.skin-card[data-skin-id="khaki"]').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    assert.equal(SK.state.skin, 'khaki', '白天经典可自由点选');

    tabs[1].dispatchEvent(new MouseEvent('click', { bubbles: true }));
    assert.equal(panel.querySelectorAll('.skin-card').length, SK.PERSONAL.length, '切到个性网格');
    assert.equal(panel.querySelectorAll('.skin-card.locked').length, 0, '白天个性全部开放');
    panel.querySelector('.skin-card[data-skin-id="galaxy"]').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    assert.equal(SK.state.skin, 'galaxy', '白天星河宇宙也可选');
    panel.querySelector('.skin-card[data-skin-id="monet"]').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    assert.equal(SK.state.skin, 'monet', '点选日出·印象即应用');
    assert.equal(SK.state.mode, 'day');
    assert.ok(panel.querySelector('.skin-card[data-skin-id="monet"]').classList.contains('active'), '选中卡片高亮');
    assert.equal(document.documentElement.getAttribute('data-skin'), 'monet', '全局变量已应用');

    const nightBtn = panel.querySelectorAll('.skin-mode-btn')[1];
    nightBtn.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    assert.equal(SK.state.mode, 'night', '切到夜间');
    assert.equal(SK.state.nightSkin, '', '点夜间直接纯夜间');
    assert.ok(panel.classList.contains('night-on'), '夜间面板标记');
    assert.equal(document.documentElement.getAttribute('data-skin'), null, '纯夜间关闭皮肤');
    assert.equal(panel.querySelectorAll('.skin-tabs .seg-btn').length, 2, '夜间仍是同一套经典/个性界面');
    assert.equal(panel.querySelectorAll('.skin-card').length, SK.PERSONAL.length, '夜间保持当前分类网格');
    assert.equal(panel.querySelectorAll('.skin-card.locked').length, SK.PERSONAL.length - SK.NIGHT_SKINS.length, '夜间仅星空两款开放');
    SK.NIGHT_SKINS.forEach(function (id) {
      assert.notOk(panel.querySelector('.skin-card[data-skin-id="' + id + '"]').classList.contains('locked'), id + ' 夜间可选');
    });
    assert.ok(panel.querySelector('.skin-card[data-skin-id="monet"]').classList.contains('locked'), '日出·印象夜间封锁');
    panel.querySelector('.skin-card[data-skin-id="monet"]').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    assert.equal(SK.state.nightSkin, '', '夜间点击封锁皮肤无效');
    assert.equal(SK.state.skin, 'monet', '白天选择不受影响');

    tabs[0].dispatchEvent(new MouseEvent('click', { bubbles: true }));
    assert.equal(panel.querySelectorAll('.skin-card').length, SK.CLASSIC.length, '夜间经典页同样存在');
    assert.equal(panel.querySelectorAll('.skin-card.locked').length, SK.CLASSIC.length, '夜间经典全部封锁');
    tabs[1].dispatchEvent(new MouseEvent('click', { bubbles: true }));

    panel.querySelector('.skin-card[data-skin-id="galaxy"]').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    assert.equal(SK.state.nightSkin, 'galaxy', '夜间选星河宇宙');
    assert.equal(SK.state.mode, 'night', '仍处夜间');
    assert.equal(document.documentElement.getAttribute('data-skin'), 'galaxy', '夜空皮肤在夜间生效');
    assert.equal(document.documentElement.getAttribute('data-group'), 'personal');
    assert.ok(panel.querySelector('.skin-card[data-skin-id="galaxy"]').classList.contains('active'));

    panel.querySelector('.skin-card[data-skin-id="galaxy"]').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    assert.equal(SK.state.nightSkin, '', '再点已选星空皮肤回到纯夜间');
    assert.equal(document.documentElement.getAttribute('data-skin'), null);

    const dayBtn = panel.querySelectorAll('.skin-mode-btn')[0];
    dayBtn.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    assert.equal(SK.state.mode, 'day', '切回白天');
    assert.notOk(panel.classList.contains('night-on'));
    assert.equal(document.documentElement.getAttribute('data-skin'), 'monet', '白天选择保持不受影响');
    assert.equal(panel.querySelectorAll('.skin-card').length, SK.PERSONAL.length, '白天恢复分类网格');
    assert.equal(panel.querySelectorAll('.skin-card.locked').length, 0, '回到白天全部开放');
  } finally {
    if (handle) handle.close();
    skinCleanup();
  }
});

test('夜间星空皮肤：夜间仅开放两款，applyTo/mountArt 支持且白天目录不变', function () {
  SK.apply({ skin: SK.DEFAULT_ID, mode: 'day', nightSkin: '' });
  assert.deep(SK.NIGHT_SKINS, ['galaxy', 'vangogh-night']);
  SK.NIGHT_SKINS.forEach(function (id) {
    assert.ok(SK.get(id), '夜空皮肤仍在目录：' + id);
    assert.ok(SK.PERSONAL.some(function (s) { return s.id === id; }), '白天个性选择不变：' + id);
  });
  const root = document.createElement('div');
  document.body.append(root);
  const phone = document.createElement('div');
  phone.id = 'phone';
  document.body.append(phone);
  try {
    SK.applyTo(root, { skin: 'qingci', mode: 'night', nightSkin: 'galaxy' });
    assert.equal(root.getAttribute('data-mode'), 'night');
    assert.equal(root.getAttribute('data-skin'), 'galaxy');
    assert.equal(root.style.getPropertyValue('--bg'), SK.get('galaxy').vars['--bg']);
    SK.mountArt({ skin: 'qingci', mode: 'night', nightSkin: 'vangogh-night' });
    const art = phone.querySelector('.skin-art');
    assert.ok(art && art.querySelector('img.skin-vg-bg'), '星月夜挂载整幅夜空参考画');

    const s = SK.setNightSkin('vangogh-night');
    assert.deep(s, { skin: 'qingci', mode: 'night', nightSkin: 'vangogh-night' });
    assert.equal(document.documentElement.getAttribute('data-skin'), 'vangogh-night');
    const back = SK.setNightSkin('');
    assert.equal(back.nightSkin, '');
    assert.equal(document.documentElement.getAttribute('data-skin'), null);
  } finally {
    root.remove();
    phone.remove();
    skinCleanup();
  }
});

test('个性皮肤：功能区按键渐变+图标，圆点隐藏，卡片磨砂', async function () {
  const db = RS.storage.makeDefaultDb();
  const sandbox = await styledSandbox(db, function (app) { return RS.views.home(app); });
  const phone = sandbox.host.shadowRoot.querySelector('#phone');
  SK.applyTo(phone, { skin: 'sky', mode: 'day' });
  const view = sandbox.view;
  const btns = view.querySelectorAll('.area-grid .area-btn');
  assert.equal(btns.length, 4);
  const bgs = Array.from(btns).map(function (b) { return getComputedStyle(b).backgroundImage; });
  bgs.forEach(function (bg, i) { assert.ok(bg.indexOf('gradient') >= 0, '功能区按键 ' + i + ' 为渐变：' + bg); });
  assert.equal(new Set(bgs).size, 4, '四个按键渐变互不相同');
  const ico = view.querySelector('.area-ico');
  assert.notOk(getComputedStyle(ico).display === 'none', '个性皮肤显示功能区图标');
  assert.ok(ico.querySelector('svg'), '图标为 SVG');
  assert.equal(getComputedStyle(view.querySelector('.area-dot')).display, 'none', '个性皮肤隐藏圆点');
  assert.equal(getComputedStyle(btns[0]).color, 'rgb(255, 255, 255)', '按键文字为白');
  const top = view.querySelector('.top-zone');
  assert.ok(getComputedStyle(top).backdropFilter.indexOf('blur') >= 0, '卡片磨砂透出背景');
  sandbox.host.remove();
});

test('夜间模式：皮肤关闭，功能区回到深色卡片，类型词条换深色配色', async function () {
  const db = RS.storage.makeDefaultDb();
  const t = RS.model.createTable(db);
  RS.model.pinDoc(db, 'plans', 'table', t.id);
  const sandbox = await styledSandbox(db, function (app) { return RS.views.home(app); });
  const phone = sandbox.host.shadowRoot.querySelector('#phone');
  SK.applyTo(phone, { skin: 'sky', mode: 'night' });
  const view = sandbox.view;
  assert.equal(phone.getAttribute('data-mode'), 'night');
  assert.equal(phone.getAttribute('data-group'), null, '夜间不保留个性分组');
  const btn = view.querySelector('.area-grid .area-btn');
  assert.equal(getComputedStyle(btn).backgroundImage, 'none', '夜间功能区无渐变');
  assert.equal(getComputedStyle(view.querySelector('.area-ico')).display, 'none', '夜间隐藏个性图标');
  const chip = view.querySelector('.pin-item-area.type-table');
  assert.ok(chip, '存在表格置顶词条');
  const nightColor = getComputedStyle(chip).color;
  assert.equal(nightColor, 'rgb(143, 180, 214)', '夜间表格词条用深色配色亮字：' + nightColor);
  sandbox.host.remove();
});

test('对比度守卫：正文文字与磨砂卡片合成底色 ≥ 4.5', function () {
  const all = SK.CATALOG.concat([{ id: 'night', vars: SK.NIGHT.vars }]);
  all.forEach(function (s) {
    const vars = s.id === 'night' ? SK.NIGHT.vars : SK.varsFor({ skin: s.id, mode: 'day' });
    const bg = cardOverPaper(vars);
    [['--ink', '正文'], ['--ink-2', '次级'], ['--accent-ink', '强调']].forEach(function (pair) {
      const ratio = contrast(parseColor(vars[pair[0]]), bg);
      assert.ok(ratio >= 4.5, s.id + ' ' + pair[1] + '对比度 ' + ratio.toFixed(2) + ' ≥ 4.5');
    });
  });
});

test('对比度守卫：个性功能区白字与最浅渐变色停 ≥ 4.5', function () {
  SK.PERSONAL.forEach(function (s) {
    ['--a1', '--a2', '--a3', '--a4'].forEach(function (k) {
      const stops = (s.vars[k].match(/#[0-9a-f]{6}/gi) || []).map(parseColor);
      assert.ok(stops.length >= 2, s.id + ' ' + k + ' 含两个渐变色停');
      let lightest = stops[0];
      stops.forEach(function (c) { if (luminance(c) > luminance(lightest)) lightest = c; });
      const ratio = contrast({ r: 255, g: 255, b: 255, a: 1 }, lightest);
      assert.ok(ratio >= 4.5, s.id + ' ' + k + ' 白字对比度 ' + ratio.toFixed(2) + ' ≥ 4.5');
    });
  });
});

test('减少动效：存在关闭背景动画的媒体查询', async function () {
  const db = RS.storage.makeDefaultDb();
  const sandbox = await styledSandbox(db, function (app) { return RS.views.home(app); });
  const link = sandbox.host.shadowRoot.querySelector('link');
  const rules = Array.from(link.sheet.cssRules);
  const mq = rules.find(function (r) {
    if (r.type !== 4) return false;
    const text = r.conditionText || (r.media && r.media.mediaText) || '';
    return /prefers-reduced-motion:\s*reduce/.test(text);
  });
  assert.ok(mq, '存在 prefers-reduced-motion 媒体查询');
  const inner = Array.from(mq.cssRules);
  assert.ok(inner.some(function (r) { return /\.skin-art/.test(r.selectorText || ''); }), '减少动效时关闭背景动画');
  sandbox.host.remove();
});