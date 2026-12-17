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
    SY.setState({ email: 'a@b.co', cloudUpdatedAt: 123, auto: true });
    const s = SY.getState();
    assert.equal(s.email, 'a@b.co');
    assert.equal(s.cloudUpdatedAt, 123);
    assert.equal(s.auto, true);
    localStorage.setItem(key, '{bad json');
    const d = SY.getState();
    assert.equal(d.email, '', '损坏状态回退默认');
    assert.equal(d.auto, false);
  } finally {
    try {
      if (saved === null) localStorage.removeItem(key);
      else localStorage.setItem(key, saved);
    } catch (e) { /* ignore */ }
  }
});

test('云存档：上传成功更新时间戳并携带正确基线与版本号', async function () {
  await withSyncState({ email: 'a@b.co', cloudUpdatedAt: 100, auto: false, lastPushAt: 0, token: '' }, async function () {
    SY._armPassword('pw-12345678');
    const m = mockFetch(function () { return jsonResponse(201, { ok: true, updatedAt: 5000 }); });
    try {
      const r = await SY.doPush(syncStubApp());
      assert.ok(r.ok, '上传应成功');
      assert.equal(m.calls.length, 1);
      assert.equal(m.calls[0].url, RS.config.SITE_ORIGIN + '/api/snapshot', '请求发往自有站点的 /api，不再走原平台 /functions');
      assert.ok(m.calls[0].url.indexOf('qoder') < 0, '地址不包含 qoder');
      assert.equal(m.calls[0].opts.method, 'PUT');
      assert.equal(m.calls[0].opts.credentials, 'same-origin');
      assert.notOk(m.calls[0].opts.headers.Authorization, '未存令牌时不带 Authorization 头');
      const body = JSON.parse(m.calls[0].opts.body);
      assert.equal(body.baseUpdatedAt, 100, '基线来自本地记录的云端时间戳');
      assert.equal(body.schemaVersion, RS.storage.VERSION);
      assert.ok(/^[A-Za-z0-9_-]+$/.test(body.ciphertext));
      assert.equal(SY.getState().cloudUpdatedAt, 5000);
      assert.ok(SY.getState().lastPushAt > 0);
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
  await withSyncState({ email: 'bye@b.co', cloudUpdatedAt: 100, auto: false, lastPushAt: 0, token: token }, async function () {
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