// 云存档前端：加密信封、状态持久化、上传/冲突逻辑（mock fetch）、自动上传挂钩
const SY = RS.sync;
const SYC = SY._crypto;

function syncStubApp() {
  const db = RS.storage.makeDefaultDb();
  db.note = '云端测试便签';
  return { db: db, saveNow: function () { return Promise.resolve(); }, home: function () {} };
}

function mockFetch(handler) {
  const orig = window.fetch;
  const calls = [];
  window.fetch = function (url, opts) {
    calls.push({ url: String(url), opts: opts || {} });
    return Promise.resolve(handler(String(url), opts || {}, calls.length));
  };
  return {
    calls: calls,
    restore: function () { window.fetch = orig; }
  };
}

function jsonResponse(status, body) {
  return { status: status, json: function () { return Promise.resolve(body); } };
}

function withSyncState(patch, fn) {
  const key = 'rsdg_sync';
  let saved = null;
  try { saved = localStorage.getItem(key); } catch (e) { /* ignore */ }
  SY.setState(patch);
  return Promise.resolve().then(fn).finally(function () {
    try {
      if (saved === null) localStorage.removeItem(key);
      else localStorage.setItem(key, saved);
    } catch (e) { /* ignore */ }
    SY._armPassword(null);
  });
}

function withFullSyncState(patch, fn) {
  return withSyncState(Object.assign({
    email: 'a@b.co', token: '', cloudUpdatedAt: 0, lastPushAt: 0,
    cloudManualUpdatedAt: 0, lastManualPushAt: 0, auto: false
  }, patch || {}), fn);
}

function stubConfirm(answer) {
  const orig = RS.ui.confirmDialog;
  const seen = [];
  RS.ui.confirmDialog = function (msg, opts) {
    seen.push({ msg: msg, opts: opts });
    return Promise.resolve(answer);
  };
  return { seen: seen, restore: function () { RS.ui.confirmDialog = orig; } };
}

function stubToast() {
  const orig = RS.ui.toast;
  const seen = [];
  RS.ui.toast = function (text) { seen.push(String(text)); };
  return { seen: seen, restore: function () { RS.ui.toast = orig; } };
}

function stubModalAction(label) {
  const orig = RS.ui.openModal;
  const seen = [];
  RS.ui.openModal = function (opts) {
    seen.push(opts);
    const act = (opts.actions || []).find(function (a) { return a.label === label; });
    if (act && act.onClick) act.onClick(function () {});
    return { close: function () {} };
  };
  return { seen: seen, restore: function () { RS.ui.openModal = orig; } };
}

test('云存档：base64url 编解码往返一致（含大数组）', function () {
  const bytes = new Uint8Array(100000);
  for (let i = 0; i < bytes.length; i++) bytes[i] = i % 256;
  const text = SYC.b64urlEncode(bytes);
  assert.ok(/^[A-Za-z0-9_-]+$/.test(text), '只含 base64url 字符');
  const back = SYC.b64urlDecode(text);
  assert.equal(back.length, bytes.length);
  let same = true;
  for (let i = 0; i < bytes.length; i += 997) if (back[i] !== bytes[i]) same = false;
  assert.ok(same, '抽样字节一致');
});

test('云存档：整库加密后可用同一密码完整解回', async function () {
  const db = RS.storage.makeDefaultDb();
  RS.model.setNote(db, '<b>加密往返</b>');
  const t = RS.model.createTable(db);
  RS.model.setCell(t, 0, 0, '机密单元格');
  const envelope = await SYC.encryptDb(db, 'pw-12345678');
  assert.ok(/^[A-Za-z0-9_-]+$/.test(envelope), '信封为 base64url 不透明串');
  assert.ok(envelope.length > 40, '信封包含 salt/iv/密文');
  const back = await SYC.decryptDb(envelope, 'pw-12345678');
  assert.deep(back, RS.storage.normalizeDb(JSON.parse(JSON.stringify(db))));
});

test('云存档：错误密码解密失败，损坏信封解密失败', async function () {
  const db = RS.storage.makeDefaultDb();
  const envelope = await SYC.encryptDb(db, 'pw-12345678');
  let wrongPwFailed = false;
  try { await SYC.decryptDb(envelope, 'wrong-password'); } catch (e) { wrongPwFailed = true; }
  assert.ok(wrongPwFailed, '错误密码必须解密失败');
  let corruptFailed = false;
  try { await SYC.decryptDb('QUJD', 'pw-12345678'); } catch (e) { corruptFailed = true; }
  assert.ok(corruptFailed, '过短/损坏信封必须失败');
});

test('云存档：file:// 与本机虚拟主机下不可用', function () {
  assert.notOk(SY.available(), 'file:// 下云存档不可用');
});

test('云存档：状态持久化读写与非法值兜底', function () {
  const key = 'rsdg_sync';
  let saved = null;
  try { saved = localStorage.getItem(key); } catch (e) { /* ignore */ }
  try {
    SY.setState({ email: 'a@b.co', cloudUpdatedAt: 123, auto: true, cloudManualUpdatedAt: 456, lastManualPushAt: 789 });
    const s = SY.getState();
    assert.equal(s.email, 'a@b.co');
    assert.equal(s.cloudUpdatedAt, 123);
    assert.equal(s.cloudManualUpdatedAt, 456, '主动存档时间戳独立持久化');
    assert.equal(s.lastManualPushAt, 789, '主动存档最近上传时间独立持久化');
    assert.equal(s.auto, true);
    localStorage.setItem(key, JSON.stringify({ email: 'a@b.co', cloudManualUpdatedAt: 'bad', lastManualPushAt: 'oops' }));
    const bad = SY.getState();
    assert.equal(bad.cloudManualUpdatedAt, 0, '非法主动存档时间戳回退 0');
    assert.equal(bad.lastManualPushAt, 0, '非法主动存档上传时间回退 0');
    assert.equal(bad.cloudUpdatedAt, 0, '缺失的自动存档时间戳回退 0');
    localStorage.setItem(key, '{bad json');
    const d = SY.getState();
    assert.equal(d.email, '', '损坏状态回退默认');
    assert.equal(d.auto, false);
    assert.equal(d.cloudManualUpdatedAt, 0, '损坏状态主动存档时间戳回退 0');
    assert.equal(d.lastManualPushAt, 0, '损坏状态主动存档上传时间回退 0');
  } finally {
    try {
      if (saved === null) localStorage.removeItem(key);
      else localStorage.setItem(key, saved);
    } catch (e) { /* ignore */ }
  }
});

test('云存档：上传成功更新时间戳并携带正确基线与版本号', async function () {
  await withFullSyncState({ cloudUpdatedAt: 100, cloudManualUpdatedAt: 300 }, async function () {
    SY._armPassword('pw-12345678');
    const m = mockFetch(function (url) {
      return jsonResponse(201, { ok: true, updatedAt: url.indexOf('slot=auto') >= 0 ? 5000 : 6000 });
    });
    try {
      const rAuto = await SY.doPush(syncStubApp(), { auto: true });
      assert.ok(rAuto.ok, '自动上传应成功');
      assert.equal(m.calls.length, 1);
      assert.equal(m.calls[0].url, RS.config.SITE_ORIGIN + '/api/snapshot?slot=auto', '自动上传写入自动存档槽');
      assert.ok(m.calls[0].url.indexOf('qoder') < 0, '地址不包含 qoder');
      assert.equal(m.calls[0].opts.method, 'PUT');
      assert.equal(m.calls[0].opts.credentials, 'same-origin');
      assert.notOk(m.calls[0].opts.headers.Authorization, '未存令牌时不带 Authorization 头');
      const bodyAuto = JSON.parse(m.calls[0].opts.body);
      assert.equal(bodyAuto.baseUpdatedAt, 100, '自动存档基线来自 cloudUpdatedAt');
      assert.equal(bodyAuto.schemaVersion, RS.storage.VERSION);
      assert.ok(/^[A-Za-z0-9_-]+$/.test(bodyAuto.ciphertext));
      let s = SY.getState();
      assert.equal(s.cloudUpdatedAt, 5000);
      assert.ok(s.lastPushAt > 0);
      assert.equal(s.cloudManualUpdatedAt, 300, '自动上传不动主动存档时间戳');

      const rManual = await SY.doPush(syncStubApp());
      assert.ok(rManual.ok, '主动上传应成功（无 opts 默认写入主动存档）');
      assert.equal(m.calls.length, 2);
      assert.equal(m.calls[1].url, RS.config.SITE_ORIGIN + '/api/snapshot?slot=manual', '主动上传写入主动存档槽');
      const bodyManual = JSON.parse(m.calls[1].opts.body);
      assert.equal(bodyManual.baseUpdatedAt, 300, '主动存档基线来自 cloudManualUpdatedAt');
      s = SY.getState();
      assert.equal(s.cloudManualUpdatedAt, 6000);
      assert.ok(s.lastManualPushAt > 0);
      assert.equal(s.cloudUpdatedAt, 5000, '主动上传不动自动存档时间戳');
    } finally { m.restore(); }
  });
});

test('云存档：登录保存会话令牌，后续请求带 Bearer 头（离线壳跨域认证）', async function () {
  const token = 'T'.repeat(43);
  await withSyncState({ email: 'a@b.co', cloudUpdatedAt: 100, auto: false, lastPushAt: 0, token: '' }, async function () {
    assert.equal(SY.getState().token, '', '默认无令牌');
    SY.setState({ token: token });
    assert.equal(SY.getState().token, token, '令牌随状态持久化');
    SY._armPassword('pw-12345678');
    const m = mockFetch(function () { return jsonResponse(200, { ok: true, updatedAt: 6000 }); });
    try {
      const r = await SY.doPush(syncStubApp());
      assert.ok(r.ok, '带令牌上传成功');
      assert.equal(m.calls[0].opts.headers.Authorization, 'Bearer ' + token, 'Authorization 头为 Bearer + 会话令牌');
    } finally { m.restore(); }
  });
});

test('云存档：退出登录请求带 Bearer 令牌，成功后清空本地令牌与账号', async function () {
  const token = 'K'.repeat(43);
  await withFullSyncState({ email: 'bye@b.co', cloudUpdatedAt: 100, cloudManualUpdatedAt: 300, lastManualPushAt: 400, token: token }, async function () {
    const m = mockFetch(function () { return jsonResponse(200, { ok: true }); });
    try {
      await SY.doLogout(syncStubApp());
      assert.equal(m.calls.length, 1, '调用退出接口');
      assert.equal(m.calls[0].url, RS.config.SITE_ORIGIN + '/api/logout');
      assert.equal(m.calls[0].opts.method, 'POST');
      assert.equal(m.calls[0].opts.headers.Authorization, 'Bearer ' + token, '退出请求携带会话令牌');
      const s = SY.getState();
      assert.equal(s.token, '', '退出后清空令牌');
      assert.equal(s.email, '', '退出后清空账号');
      assert.equal(s.auto, false, '退出后关闭自动上传');
      assert.equal(s.cloudUpdatedAt, 0, '退出后清空自动存档时间戳');
      assert.equal(s.cloudManualUpdatedAt, 0, '退出后清空主动存档时间戳');
      assert.equal(s.lastPushAt, 0, '退出后清空自动存档上传时间');
      assert.equal(s.lastManualPushAt, 0, '退出后清空主动存档上传时间');
    } finally { m.restore(); }
  });
});

test('云存档：自动上传遇冲突立即暂停且不覆盖云端', async function () {
  await withSyncState({ email: 'a@b.co', cloudUpdatedAt: 100, auto: true, lastPushAt: 0 }, async function () {
    SY._armPassword('pw-12345678');
    const m = mockFetch(function () {
      return jsonResponse(409, { error: 'snapshot_conflict', currentUpdatedAt: 200, currentSchemaVersion: 1 });
    });
    try {
      const r = await SY.doPush(syncStubApp(), { auto: true });
      assert.notOk(r.ok);
      assert.equal(r.code, 'conflict');
      assert.equal(m.calls.length, 1, '自动模式不做任何覆盖重试');
      assert.equal(m.calls[0].url, RS.config.SITE_ORIGIN + '/api/snapshot?slot=auto', '自动上传只读写自动存档槽');
      assert.equal(SY.getState().auto, false, '冲突后自动上传必须暂停');
    } finally { m.restore(); }
  });
});

test('云存档：登录过期时上传返回 login_required 并暂停自动', async function () {
  await withSyncState({ email: 'a@b.co', cloudUpdatedAt: 100, auto: true, lastPushAt: 0 }, async function () {
    SY._armPassword('pw-12345678');
    const m = mockFetch(function () { return jsonResponse(401, { error: 'login_required' }); });
    try {
      const r = await SY.doPush(syncStubApp(), { auto: true });
      assert.equal(r.code, 'login_required');
      assert.equal(SY.getState().auto, false);
    } finally { m.restore(); }
  });
});

test('云存档：attach 只包装一次 save，未开启自动时不触发网络', async function () {
  await withSyncState({ email: '', cloudUpdatedAt: 0, auto: false, lastPushAt: 0 }, async function () {
    let origCalls = 0;
    const app = { save: function () { origCalls += 1; } };
    SY.attach(app);
    SY.attach(app);
    const m = mockFetch(function () { return jsonResponse(200, {}); });
    try {
      app.save();
      app.save();
      assert.equal(origCalls, 2, '原始 save 每次恰好调用一次');
      assert.equal(m.calls.length, 0, '未开启自动上传不应有网络请求');
      assert.ok(app.__syncAttached);
    } finally { m.restore(); }
  });
});

test('云存档：下载主动存档前自动把当前本机数据上传到自动存档', async function () {
  const pw = 'pw-12345678';
  const manualDb = RS.storage.makeDefaultDb();
  manualDb.note = '主动存档里的便签';
  const manualEnvelope = await SYC.encryptDb(manualDb, pw);
  await withFullSyncState({}, async function () {
    SY._armPassword(pw);
    const app = syncStubApp();
    app.db.note = '下载前的本机数据';
    let homeCalls = 0;
    let saveCalls = 0;
    app.home = function () { homeCalls += 1; };
    app.saveNow = function () { saveCalls += 1; return Promise.resolve(); };
    const confirm = stubConfirm(true);
    const m = mockFetch(function (url, opts) {
      if (opts.method === 'PUT' && url.indexOf('slot=auto') >= 0) return jsonResponse(201, { ok: true, updatedAt: 8000 });
      if ((opts.method || 'GET') === 'GET' && url.indexOf('slot=manual') >= 0) {
        return jsonResponse(200, { snapshot: { ciphertext: manualEnvelope, schemaVersion: 1, updatedAt: 7000 } });
      }
      return jsonResponse(500, { error: 'unexpected' });
    });
    try {
      const r = await SY.doPull(app, { slot: 'manual' });
      assert.ok(r.ok, '下载主动存档成功');
      assert.equal(confirm.seen.length, 1, '覆盖前弹出确认');
      assert.ok(confirm.seen[0].msg.indexOf('主动存档') >= 0, '确认框写明恢复的是主动存档');
      assert.ok(confirm.seen[0].msg.indexOf('自动上传到自动存档') >= 0, '确认框预告会先把当前本机数据备份到自动存档');
      assert.equal(m.calls.length, 2, '先 GET 主动存档，再 PUT 自动存档备份，共两次请求');
      assert.equal(m.calls[0].url, RS.config.SITE_ORIGIN + '/api/snapshot?slot=manual');
      assert.equal(m.calls[0].opts.method, 'GET');
      assert.equal(m.calls[1].url, RS.config.SITE_ORIGIN + '/api/snapshot?slot=auto', '备份写入自动存档槽');
      assert.equal(m.calls[1].opts.method, 'PUT');
      const backupBody = JSON.parse(m.calls[1].opts.body);
      assert.equal(backupBody.baseUpdatedAt, null, '首次自动备份基线为 null');
      assert.equal(backupBody.schemaVersion, RS.storage.VERSION);
      const backupDb = await SYC.decryptDb(backupBody.ciphertext, pw);
      assert.equal(backupDb.note, '下载前的本机数据', '自动存档收到的是下载前的本机数据');
      assert.equal(app.db.note, '主动存档里的便签', '本机已覆盖为主动存档内容');
      assert.equal(homeCalls, 1, '恢复后回到主页');
      assert.ok(saveCalls >= 1, '恢复后已保存');
      const s = SY.getState();
      assert.equal(s.cloudManualUpdatedAt, 7000, '主动存档基线更新为下载到的时间戳');
      assert.equal(s.cloudUpdatedAt, 8000, '自动存档基线更新为本次备份的时间戳');
      assert.ok(s.lastPushAt > 0, '自动备份更新最近上传时间');
    } finally { m.restore(); confirm.restore(); }
  });
});

test('云存档：备份到自动存档失败时中止恢复，本机数据保持不变', async function () {
  const pw = 'pw-12345678';
  const manualDb = RS.storage.makeDefaultDb();
  manualDb.note = '主动存档里的便签';
  const manualEnvelope = await SYC.encryptDb(manualDb, pw);
  await withFullSyncState({}, async function () {
    SY._armPassword(pw);
    const app = syncStubApp();
    app.db.note = '不能丢的本机数据';
    let homeCalls = 0;
    app.home = function () { homeCalls += 1; };
    const confirm = stubConfirm(true);
    const toast = stubToast();
    const m = mockFetch(function (url, opts) {
      if (opts.method === 'PUT' && url.indexOf('slot=auto') >= 0) return jsonResponse(500, { error: 'service_unavailable' });
      if ((opts.method || 'GET') === 'GET' && url.indexOf('slot=manual') >= 0) {
        return jsonResponse(200, { snapshot: { ciphertext: manualEnvelope, schemaVersion: 1, updatedAt: 7000 } });
      }
      return jsonResponse(500, { error: 'unexpected' });
    });
    try {
      const r = await SY.doPull(app, { slot: 'manual' });
      assert.notOk(r.ok, '备份失败必须中止恢复');
      assert.equal(r.code, 'backup_failed');
      assert.equal(m.calls.length, 2, '非 409 失败不重试备份');
      assert.equal(app.db.note, '不能丢的本机数据', '本机数据未被覆盖');
      assert.equal(homeCalls, 0, '未回主页、未发生恢复');
      assert.ok(toast.seen.some(function (t) { return t.indexOf('未能把当前数据备份到自动存档') >= 0; }), '提示备份失败已取消恢复');
      const s = SY.getState();
      assert.equal(s.cloudManualUpdatedAt, 0, '主动存档基线未变');
      assert.equal(s.cloudUpdatedAt, 0, '自动存档基线未变');
    } finally { m.restore(); confirm.restore(); toast.restore(); }
  });
});

test('云存档：主动存档下载前备份遇冲突时以云端当前时间戳强制重试一次', async function () {
  const pw = 'pw-12345678';
  const manualDb = RS.storage.makeDefaultDb();
  manualDb.note = '主动存档里的便签';
  const manualEnvelope = await SYC.encryptDb(manualDb, pw);
  await withFullSyncState({ cloudUpdatedAt: 100 }, async function () {
    SY._armPassword(pw);
    const app = syncStubApp();
    app.db.note = '下载前的本机数据';
    const confirm = stubConfirm(true);
    let putCount = 0;
    const m = mockFetch(function (url, opts) {
      if (opts.method === 'PUT' && url.indexOf('slot=auto') >= 0) {
        putCount += 1;
        if (putCount === 1) return jsonResponse(409, { error: 'snapshot_conflict', currentUpdatedAt: 555, currentSchemaVersion: 1 });
        return jsonResponse(201, { ok: true, updatedAt: 9000 });
      }
      if ((opts.method || 'GET') === 'GET' && url.indexOf('slot=manual') >= 0) {
        return jsonResponse(200, { snapshot: { ciphertext: manualEnvelope, schemaVersion: 1, updatedAt: 7000 } });
      }
      return jsonResponse(500, { error: 'unexpected' });
    });
    try {
      const r = await SY.doPull(app, { slot: 'manual' });
      assert.ok(r.ok, '备份冲突重试成功后完成恢复');
      assert.equal(m.calls.length, 3, 'GET 主动存档 + PUT 自动备份 ×2');
      assert.equal(JSON.parse(m.calls[1].opts.body).baseUpdatedAt, 100, '首次备份使用本机记录的基线');
      assert.equal(JSON.parse(m.calls[2].opts.body).baseUpdatedAt, 555, '冲突后以云端当前时间戳强制重试');
      assert.equal(m.calls[1].url, m.calls[2].url, '重试仍写入自动存档槽');
      assert.equal(app.db.note, '主动存档里的便签');
      const s = SY.getState();
      assert.equal(s.cloudUpdatedAt, 9000);
      assert.equal(s.cloudManualUpdatedAt, 7000);
    } finally { m.restore(); confirm.restore(); }
  });
});

test('云存档：下载自动存档不触发备份上传，不传 slot 时默认自动存档槽', async function () {
  const pw = 'pw-12345678';
  const autoDb = RS.storage.makeDefaultDb();
  autoDb.note = '自动存档里的便签';
  const autoEnvelope = await SYC.encryptDb(autoDb, pw);
  await withFullSyncState({}, async function () {
    SY._armPassword(pw);
    const app = syncStubApp();
    app.db.note = '本机旧数据';
    const confirm = stubConfirm(true);
    const m = mockFetch(function (url, opts) {
      if ((opts.method || 'GET') === 'GET' && url.indexOf('slot=auto') >= 0) {
        return jsonResponse(200, { snapshot: { ciphertext: autoEnvelope, schemaVersion: 1, updatedAt: 6000 } });
      }
      return jsonResponse(500, { error: 'unexpected' });
    });
    try {
      const r = await SY.doPull(app);
      assert.ok(r.ok, '下载自动存档成功');
      assert.equal(m.calls.length, 1, '只读自动存档，不发任何上传');
      assert.equal(m.calls[0].url, RS.config.SITE_ORIGIN + '/api/snapshot?slot=auto', '不传 slot 时默认自动存档槽');
      assert.equal(m.calls[0].opts.method, 'GET');
      assert.ok(confirm.seen[0].msg.indexOf('自动存档') >= 0 && confirm.seen[0].msg.indexOf('自动上传到自动存档') < 0, '自动存档恢复不提示额外备份');
      assert.equal(app.db.note, '自动存档里的便签');
      const s = SY.getState();
      assert.equal(s.cloudUpdatedAt, 6000);
      assert.equal(s.cloudManualUpdatedAt, 0, '自动存档恢复不改主动存档基线');
    } finally { m.restore(); confirm.restore(); }
  });
});

test('云存档：空存档按槽提示（主动/自动各自提示）', async function () {
  await withFullSyncState({}, async function () {
    SY._armPassword('pw-12345678');
    const toast = stubToast();
    const confirm = stubConfirm(true);
    const m = mockFetch(function () { return jsonResponse(200, { snapshot: null }); });
    try {
      const r1 = await SY.doPull(syncStubApp(), { slot: 'manual' });
      assert.equal(r1.code, 'empty');
      assert.ok(toast.seen[0].indexOf('云端还没有主动存档') >= 0, '主动存档为空提示主动存档');
      const r2 = await SY.doPull(syncStubApp(), { slot: 'auto' });
      assert.equal(r2.code, 'empty');
      assert.ok(toast.seen[1].indexOf('云端还没有自动存档') >= 0, '自动存档为空提示自动存档');
      assert.equal(m.calls.length, 2, '空存档不弹密码/确认，也不上传');
      assert.equal(confirm.seen.length, 0);
      assert.equal(m.calls[0].url, RS.config.SITE_ORIGIN + '/api/snapshot?slot=manual');
      assert.equal(m.calls[1].url, RS.config.SITE_ORIGIN + '/api/snapshot?slot=auto');
    } finally { m.restore(); confirm.restore(); toast.restore(); }
  });
});

test('云存档：主动存档上传冲突对话框按槽显示，选「覆盖云端」仅重传主动存档槽', async function () {
  await withFullSyncState({ cloudUpdatedAt: 50, lastPushAt: 111, cloudManualUpdatedAt: 100, lastManualPushAt: 222 }, async function () {
    SY._armPassword('pw-12345678');
    let n = 0;
    const m = mockFetch(function () {
      n += 1;
      if (n === 1) return jsonResponse(409, { error: 'snapshot_conflict', currentUpdatedAt: 200, currentSchemaVersion: 1 });
      return jsonResponse(200, { ok: true, updatedAt: 400 });
    });
    const modal = stubModalAction('覆盖云端');
    try {
      const r = await SY.doPush(syncStubApp(), { slot: 'manual' });
      assert.ok(r.ok, '覆盖云端后上传成功');
      assert.equal(modal.seen.length, 1, '冲突时弹出三选对话框');
      assert.ok(modal.seen[0].title.indexOf('主动存档') >= 0, '冲突对话框标明主动存档');
      const text = modal.seen[0].body.textContent;
      assert.ok(text.indexOf('云端主动存档时间') >= 0, '正文显示主动存档云端时间');
      assert.equal(m.calls.length, 2);
      assert.equal(m.calls[0].url, RS.config.SITE_ORIGIN + '/api/snapshot?slot=manual');
      assert.equal(m.calls[1].url, RS.config.SITE_ORIGIN + '/api/snapshot?slot=manual', '重传仍写主动存档槽');
      assert.equal(JSON.parse(m.calls[0].opts.body).baseUpdatedAt, 100);
      assert.equal(JSON.parse(m.calls[1].opts.body).baseUpdatedAt, 200, '覆盖时使用云端当前时间戳');
      const s = SY.getState();
      assert.equal(s.cloudManualUpdatedAt, 400);
      assert.equal(s.cloudUpdatedAt, 50, '主动存档冲突处理不影响自动存档基线');
    } finally { m.restore(); modal.restore(); }
  });
});

test('云存档：主动存档上传冲突选「拉取云端」→ 下载主动存档并先备份本机到自动存档', async function () {
  const pw = 'pw-12345678';
  const manualDb = RS.storage.makeDefaultDb();
  manualDb.note = '云端主动存档';
  const manualEnvelope = await SYC.encryptDb(manualDb, pw);
  await withFullSyncState({}, async function () {
    SY._armPassword(pw);
    const app = syncStubApp();
    app.db.note = '本机待备份数据';
    let putManual = 0;
    const m = mockFetch(function (url, opts) {
      if (opts.method === 'PUT' && url.indexOf('slot=manual') >= 0) {
        putManual += 1;
        return jsonResponse(409, { error: 'snapshot_conflict', currentUpdatedAt: 200, currentSchemaVersion: 1 });
      }
      if ((opts.method || 'GET') === 'GET' && url.indexOf('slot=manual') >= 0) {
        return jsonResponse(200, { snapshot: { ciphertext: manualEnvelope, schemaVersion: 1, updatedAt: 7000 } });
      }
      if (opts.method === 'PUT' && url.indexOf('slot=auto') >= 0) return jsonResponse(201, { ok: true, updatedAt: 8000 });
      return jsonResponse(500, { error: 'unexpected' });
    });
    const modal = stubModalAction('拉取云端');
    const confirm = stubConfirm(true);
    try {
      const r = await SY.doPush(app, { slot: 'manual' });
      assert.ok(r.ok, '冲突后拉取主动存档成功');
      assert.equal(putManual, 1, '只发起一次主动存档上传（冲突后不强制覆盖）');
      assert.equal(m.calls.length, 3, 'PUT 主动冲突 → GET 主动存档 → PUT 自动存档备份');
      assert.equal(m.calls[1].url, RS.config.SITE_ORIGIN + '/api/snapshot?slot=manual');
      assert.equal(m.calls[1].opts.method, 'GET');
      assert.equal(m.calls[2].url, RS.config.SITE_ORIGIN + '/api/snapshot?slot=auto');
      const backupDb = await SYC.decryptDb(JSON.parse(m.calls[2].opts.body).ciphertext, pw);
      assert.equal(backupDb.note, '本机待备份数据', '自动存档收到下载前的本机数据');
      assert.equal(app.db.note, '云端主动存档', '本机已恢复为云端主动存档');
    } finally { m.restore(); modal.restore(); confirm.restore(); }
  });
});