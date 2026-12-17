(function () {
  const RS = (window.RS = window.RS || {});
  const el = RS.util.el;
  const ui = RS.ui;

  const API_BASE = RS.config.SITE_ORIGIN + '/api';
  const STATE_KEY = 'rsdg_sync';
  const PBKDF2_ITERATIONS = 310000;
  const AUTO_PUSH_DELAY = 3000;

  // 口令只在内存中用于加解密，绝不写入任何存储；刷新后需重新输入。
  let sessionPassword = null;
  let autoTimer = null;
  let pushing = false;

  function available() {
    return location.protocol === 'https:';
  }

  function getState() {
    try {
      const s = JSON.parse(localStorage.getItem(STATE_KEY) || '{}');
      return {
        email: typeof s.email === 'string' ? s.email : '',
        token: typeof s.token === 'string' ? s.token : '',
        cloudUpdatedAt: Number.isSafeInteger(s.cloudUpdatedAt) ? s.cloudUpdatedAt : 0,
        lastPushAt: Number.isSafeInteger(s.lastPushAt) ? s.lastPushAt : 0,
        auto: s.auto === true
      };
    } catch (e) {
      return { email: '', token: '', cloudUpdatedAt: 0, lastPushAt: 0, auto: false };
    }
  }

  function setState(patch) {
    const s = Object.assign(getState(), patch);
    try { localStorage.setItem(STATE_KEY, JSON.stringify(s)); } catch (e) { /* 存储满时忽略 */ }
    return s;
  }

  function b64urlEncode(bytes) {
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function b64urlDecode(text) {
    const b64 = String(text).replace(/-/g, '+').replace(/_/g, '/');
    const binary = atob(b64 + '='.repeat((4 - b64.length % 4) % 4));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }

  async function deriveKey(password, salt) {
    const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt: salt, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' }, material, 256);
    return crypto.subtle.importKey('raw', bits, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
  }

  // 信封 = salt(16) + iv(12) + AES-GCM 密文，整体 base64url；服务器只见不透明串。
  async function encryptDb(db, password) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveKey(password, salt);
    const plain = new TextEncoder().encode(JSON.stringify(db));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, plain));
    const out = new Uint8Array(28 + ct.length);
    out.set(salt, 0); out.set(iv, 16); out.set(ct, 28);
    return b64urlEncode(out);
  }

  async function decryptDb(envelope, password) {
    const bytes = b64urlDecode(envelope);
    if (bytes.length < 29) throw new Error('bad_envelope');
    const key = await deriveKey(password, bytes.subarray(0, 16));
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: bytes.subarray(16, 28) }, key, bytes.subarray(28));
    return RS.storage.normalizeDb(JSON.parse(new TextDecoder().decode(plain)));
  }

  const ERR_TEXT = {
    invalid_email: '邮箱格式不正确',
    invalid_password: '密码至少 8 位',
    email_taken: '该邮箱已注册，请直接登录',
    invalid_credentials: '邮箱或密码不正确',
    rate_limited: '尝试次数过多，请稍后再试',
    login_required: '登录已过期，请重新登录',
    origin_forbidden: '请求来源被拒绝，请从站点页面操作',
    snapshot_conflict: '云端存档与本机不一致',
    payload_too_large: '数据过大，超出云端单档上限（8MB）',
    network: '网络不可用，请检查连接后重试'
  };

  function errText(code) { return ERR_TEXT[code] || '服务暂时不可用，请稍后重试'; }

  async function api(path, opts) {
    opts = opts || {};
    const headers = {};
    if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
    // 安装包（app.wyjdsh / capacitor）跨域无 Cookie，用登录时下发的协作令牌；
    // 网页版同源也会带上令牌，服务端优先认令牌、否则认 Cookie。
    const token = getState().token;
    if (token) headers['Authorization'] = 'Bearer ' + token;
    let res;
    try {
      res = await fetch(API_BASE + path, {
        method: opts.method || 'GET',
        credentials: 'same-origin',
        headers: headers,
        body: opts.body === undefined ? undefined : JSON.stringify(opts.body)
      });
    } catch (e) {
      return { status: 0, body: { error: 'network' } };
    }
    let body = {};
    try { body = await res.json(); } catch (e) { /* 非 JSON 响应按空体处理 */ }
    return { status: res.status, body: body };
  }

  function passwordDialog(title, label) {
    return new Promise(function (resolve) {
      let settled = false;
      function done(v) { if (!settled) { settled = true; resolve(v); } }
      const input = el('input', { class: 'text-input', type: 'password', placeholder: '输入云端加密密码' });
      const body = el('div', null,
        el('div', { class: 'field-label', text: label }),
        input,
        el('div', { class: 'hint', text: '密码只在本机用于加解密，不会上传；忘记密码将无法恢复云端内容。' })
      );
      const m = ui.openModal({
        title: title,
        body: body,
        actions: [
          { label: '取消', onClick: function (c) { done(null); c(); } },
          { label: '确定', kind: 'primary', onClick: function (c) { done(input.value); c(); } }
        ],
        onClose: function () { done(null); }
      });
      setTimeout(function () { input.focus(); }, 60);
      input.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); done(input.value); m.close(); }
      });
    });
  }

  async function ensurePassword(title) {
    if (sessionPassword) return sessionPassword;
    const pw = await passwordDialog(title || '云端加密密码', '输入登录时设置的密码以加解密数据');
    if (pw) sessionPassword = pw;
    return pw || null;
  }

  async function doPush(app, opts) {
    opts = opts || {};
    if (pushing) return { ok: false, code: 'busy' };
    const pw = opts.auto ? sessionPassword : await ensurePassword('上传到云端');
    if (!pw) return { ok: false, code: 'cancelled' };
    pushing = true;
    try {
      await app.saveNow();
      const ciphertext = await encryptDb(app.db, pw);
      const state = getState();
      const payload = {
        ciphertext: ciphertext,
        schemaVersion: RS.storage.VERSION,
        updatedAt: Date.now(),
        baseUpdatedAt: state.cloudUpdatedAt || null
      };
      let r = await api('/snapshot', { method: 'PUT', body: payload });
      if (r.status === 409 && !opts.auto && r.body.error === 'snapshot_conflict') {
        const choice = await conflictDialog(r.body);
        if (choice === 'force') {
          payload.baseUpdatedAt = r.body.currentUpdatedAt || null;
          payload.updatedAt = Date.now();
          r = await api('/snapshot', { method: 'PUT', body: payload });
        } else if (choice === 'pull') {
          return await doPull(app);
        } else {
          return { ok: false, code: 'cancelled' };
        }
      }
      if (r.status === 200 || r.status === 201) {
        setState({ cloudUpdatedAt: r.body.updatedAt, lastPushAt: Date.now() });
        if (!opts.auto) ui.toast('已上传到云端');
        return { ok: true };
      }
      if (r.status === 409 && opts.auto) {
        setState({ auto: false });
        ui.toast('云端存档与本机不一致，已暂停自动上传，请打开云存档处理');
        return { ok: false, code: 'conflict' };
      }
      if (r.status === 401) {
        setState({ auto: false });
        ui.toast(errText('login_required'));
        return { ok: false, code: 'login_required' };
      }
      if (!opts.auto) ui.toast(errText(r.body.error));
      return { ok: false, code: r.body.error || 'unknown' };
    } catch (e) {
      if (!opts.auto) ui.toast('上传失败：' + (e && e.message ? e.message : '未知错误'));
      return { ok: false, code: 'exception' };
    } finally {
      pushing = false;
    }
  }

  function conflictDialog(info) {
    return new Promise(function (resolve) {
      let settled = false;
      function done(v) { if (!settled) { settled = true; resolve(v); } }
      const cloudTime = info.currentUpdatedAt ? RS.util.fmtTime(info.currentUpdatedAt) : '（云端暂无存档）';
      const localTime = getState().lastPushAt ? RS.util.fmtTime(getState().lastPushAt) : '从未上传';
      const body = el('div', null,
        el('p', { class: 'modal-msg', text: '云端存档时间：' + cloudTime + '\n本机最近上传：' + localTime }),
        el('div', { class: 'hint', text: '两端数据已分叉。覆盖云端会丢失云端版本；恢复云端会覆盖本机全部数据。' })
      );
      const m = ui.openModal({
        title: '存档冲突',
        body: body,
        actions: [
          { label: '取消', onClick: function (c) { done('cancel'); c(); } },
          { label: '拉取云端', onClick: function (c) { done('pull'); c(); } },
          { label: '覆盖云端', kind: 'danger', onClick: function (c) { done('force'); c(); } }
        ],
        onClose: function () { done('cancel'); }
      });
    });
  }

  async function doPull(app) {
    const r = await api('/snapshot');
    if (r.status === 401) { ui.toast(errText('login_required')); return { ok: false, code: 'login_required' }; }
    if (r.status !== 200) { ui.toast(errText(r.body.error)); return { ok: false, code: r.body.error }; }
    const snap = r.body.snapshot;
    if (!snap) { ui.toast('云端还没有存档，请先上传'); return { ok: false, code: 'empty' }; }
    const pw = await ensurePassword('从云端恢复');
    if (!pw) return { ok: false, code: 'cancelled' };
    let db;
    try {
      db = await decryptDb(snap.ciphertext, pw);
    } catch (e) {
      sessionPassword = null;
      ui.toast('解密失败：密码不正确或云端数据已损坏');
      return { ok: false, code: 'decrypt_failed' };
    }
    const yes = await ui.confirmDialog(
      '云端存档时间：' + RS.util.fmtTime(snap.updatedAt) + '。\n恢复将覆盖本机全部数据，且无法撤销。是否继续？',
      { danger: true, okText: '覆盖恢复' });
    if (!yes) return { ok: false, code: 'cancelled' };
    for (const k of Object.keys(app.db)) delete app.db[k];
    Object.assign(app.db, db);
    await app.saveNow();
    setState({ cloudUpdatedAt: snap.updatedAt });
    app.home();
    ui.toast('已从云端恢复');
    return { ok: true };
  }

  function scheduleAutoPush(app) {
    const s = getState();
    if (!s.auto || !s.email || !sessionPassword || pushing) return;
    if (autoTimer) clearTimeout(autoTimer);
    autoTimer = setTimeout(function () {
      autoTimer = null;
      doPush(app, { auto: true });
    }, AUTO_PUSH_DELAY);
  }

  function attach(app) {
    if (app.__syncAttached) return;
    app.__syncAttached = true;
    const origSave = app.save;
    app.save = function () {
      origSave();
      scheduleAutoPush(app);
    };
  }

  async function doLogout(app) {
    await api('/logout', { method: 'POST' });
    sessionPassword = null;
    if (autoTimer) { clearTimeout(autoTimer); autoTimer = null; }
    setState({ email: '', token: '', auto: false, cloudUpdatedAt: 0, lastPushAt: 0 });
    ui.toast('已退出云存档，本机数据不受影响');
  }

  function openPanel(app) {
    if (!available()) {
      ui.toast('云存档仅在网页版可用；本机版请用备份导出/导入迁移数据');
      return;
    }
    let m = null;
    const body = el('div');
    const state = getState();

    function renderLoggedIn(email) {
      body.innerHTML = '';
      body.append(el('div', { class: 'hint', text: '已登录：' + email }));
      const cloudLine = el('div', { class: 'hint', text: '云端存档：读取中……' });
      body.append(cloudLine);
      api('/snapshot').then(function (r) {
        if (r.status === 401) { cloudLine.textContent = '登录已过期，请退出后重新登录'; return; }
        const snap = r.body && r.body.snapshot;
        cloudLine.textContent = snap
          ? '云端存档时间：' + RS.util.fmtTime(snap.updatedAt)
          : '云端暂无存档';
      });
      body.append(el('button', {
        class: 'menu-item', text: '上传本机数据到云端',
        onclick: function () { m.close(); doPush(app); }
      }));
      body.append(el('button', {
        class: 'menu-item', text: '从云端恢复到本机（覆盖）',
        onclick: function () { m.close(); doPull(app); }
      }));
      const autoRow = el('label', { class: 'sync-auto-row' });
      const autoBox = el('input', { type: 'checkbox' });
      autoBox.checked = getState().auto;
      autoBox.addEventListener('change', async function () {
        if (autoBox.checked && !sessionPassword) {
          const pw = await passwordDialog('开启自动上传', '输入密码以在本机加密后自动上传');
          if (!pw) { autoBox.checked = false; return; }
        }
        setState({ auto: autoBox.checked });
        ui.toast(autoBox.checked ? '已开启：保存后自动上传云端' : '已关闭自动上传');
      });
      autoRow.append(autoBox, el('span', { text: '保存后自动上传（3 秒防抖，冲突时自动暂停）' }));
      body.append(autoRow);
      body.append(el('button', {
        class: 'menu-item danger-text', text: '退出登录',
        onclick: async function () { m.close(); await doLogout(app); }
      }));
      body.append(el('div', {
        class: 'hint',
        text: '数据先保存在本机，云端只存加密后的整体快照；服务器无法读取你的内容。'
      }));
    }

    function renderLoggedOut() {
      body.innerHTML = '';
      const emailInput = el('input', { class: 'text-input', type: 'email', placeholder: '邮箱', value: state.email });
      const pwInput = el('input', { class: 'text-input', type: 'password', placeholder: '密码（至少 8 位）' });
      body.append(
        el('div', { class: 'field-label', text: '邮箱' }), emailInput,
        el('div', { class: 'field-label', text: '密码' }), pwInput,
        el('div', { class: 'hint', text: '可选登录。密码同时用于加密云端数据，请务必牢记；忘记密码无法找回云端内容。' })
      );
      async function submit(mode) {
        const email = emailInput.value.trim();
        const pw = pwInput.value;
        if (!email || !pw) { ui.toast('请输入邮箱和密码'); return; }
        const r = await api(mode === 'register' ? '/register' : '/login', { method: 'POST', body: { email: email, password: pw } });
        if (r.status === 200 || r.status === 201) {
          sessionPassword = pw;
          setState({
            email: r.body.user.email,
            token: typeof r.body.sessionToken === 'string' ? r.body.sessionToken : ''
          });
          m.close();
          ui.toast(mode === 'register' ? '注册成功，已登录' : '登录成功');
          openPanel(app);
        } else {
          ui.toast(errText(r.body.error));
        }
      }
      m = ui.openModal({
        title: '云存档 · 登录',
        body: body,
        actions: [
          { label: '取消' },
          { label: '注册新账号', onClick: function () { submit('register'); } },
          { label: '登录', kind: 'primary', onClick: function () { submit('login'); } }
        ]
      });
    }

    if (state.email) {
      m = ui.openModal({ title: '云存档', body: body, actions: [{ label: '关闭' }] });
      api('/me').then(function (r) {
        if (r.status === 200 && r.body.user) renderLoggedIn(r.body.user.email);
        else { m.close(); renderLoggedOut(); }
      });
    } else {
      renderLoggedOut();
    }
  }

  RS.sync = {
    available: available,
    getState: getState,
    setState: setState,
    attach: attach,
    openPanel: openPanel,
    doPush: doPush,
    doLogout: doLogout,
    _armPassword: function (p) { sessionPassword = p; },
    _crypto: {
      b64urlEncode: b64urlEncode,
      b64urlDecode: b64urlDecode,
      encryptDb: encryptDb,
      decryptDb: decryptDb
    }
  };
})();