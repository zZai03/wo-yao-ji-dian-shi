(function () {
  const API_BASE = '/functions/v1/app/api';
  const ERR = {
    invalid_email: '邮箱格式不正确',
    invalid_password: '密码至少 8 位',
    email_taken: '该邮箱已注册，请直接登录',
    invalid_credentials: '邮箱或密码不正确',
    rate_limited: '尝试次数过多，请稍后再试',
    network: '网络不可用，请检查连接后重试'
  };

  const icons = {
    apple: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.7 12.9c0-2.4 2-3.6 2.1-3.7-1.1-1.7-2.9-1.9-3.5-1.9-1.5-.2-2.9.9-3.7.9-.8 0-1.9-.9-3.2-.8-1.6 0-3.1 1-4 2.4-1.7 3-.4 7.4 1.2 9.8.8 1.2 1.8 2.5 3.1 2.4 1.2 0 1.7-.8 3.2-.8 1.5 0 1.9.8 3.2.8 1.3 0 2.2-1.2 3-2.4.9-1.4 1.3-2.7 1.3-2.8-.1 0-2.6-1-2.7-3.9zM14.4 5.3c.7-.8 1.1-1.9 1-3.1-1 0-2.2.7-2.9 1.5-.6.7-1.1 1.9-1 3 1.1.1 2.2-.6 2.9-1.4z"/></svg>',
    windows: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 4.6l7.6-1v7.8H3V4.6zm0 14.8l7.6 1v-7.7H3v6.7zm8.6 1.2L21 22V12.7h-9.4v7.9zm0-16.9v8H21V2l-9.4 1.7z"/></svg>',
    android: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.6 9.5H6.4c-.6 0-1 .4-1 1v6.2c0 .6.4 1 1 1h.7v2.7c0 .9.7 1.6 1.6 1.6s1.6-.7 1.6-1.6v-2.7h3.4v2.7c0 .9.7 1.6 1.6 1.6s1.6-.7 1.6-1.6v-2.7h.7c.6 0 1-.4 1-1v-6.2c0-.6-.4-1-1-1zM5.2 9.4c-.9 0-1.6.7-1.6 1.6v4.2c0 .9.7 1.6 1.6 1.6s1.6-.7 1.6-1.6V11c0-.9-.7-1.6-1.6-1.6zm13.6 0c-.9 0-1.6.7-1.6 1.6v4.2c0 .9.7 1.6 1.6 1.6s1.6-.7 1.6-1.6V11c0-.9-.7-1.6-1.6-1.6zM6.9 8.2h10.2c-.2-1.6-1.1-3-2.5-3.8l1.1-2c.1-.2 0-.4-.2-.5-.2-.1-.4 0-.5.2l-1.1 2c-.6-.2-1.2-.4-1.9-.4s-1.3.1-1.9.4l-1.1-2c-.1-.2-.3-.3-.5-.2-.2.1-.3.3-.2.5l1.1 2c-1.4.8-2.3 2.2-2.5 3.8zM9.4 6.1c-.3 0-.5-.2-.5-.5s.2-.5.5-.5.5.2.5.5-.2.5-.5.5zm5.2 0c-.3 0-.5-.2-.5-.5s.2-.5.5-.5.5.2.5.5-.2.5-.5.5z"/></svg>',
    generic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v11"/><path d="M8 10l4 4 4-4"/><path d="M5 19h14"/></svg>'
  };

  const $ = function (id) { return document.getElementById(id); };
  const loginView = $('login-view');
  const memberView = $('member-view');

  let busy = false;

  function errText(code) { return ERR[code] || '服务暂时不可用，请稍后重试'; }

  async function api(path, opts) {
    opts = opts || {};
    const headers = {};
    if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
    try {
      const res = await fetch(API_BASE + path, {
        method: opts.method || 'GET',
        credentials: 'same-origin',
        headers: headers,
        body: opts.body === undefined ? undefined : JSON.stringify(opts.body)
      });
      let body = {};
      try { body = await res.json(); } catch (e) { /* 空响应 */ }
      return { status: res.status, body: body };
    } catch (e) {
      return { status: 0, body: { error: 'network' } };
    }
  }

  function setMsg(text) { $('login-msg').textContent = text || ''; }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function showLogin() {
    memberView.hidden = true;
    loginView.hidden = false;
  }

  function showMember(email) {
    loginView.hidden = true;
    memberView.hidden = false;
    $('who-email').textContent = email;
    loadReleases();
  }

  function renderReleases(manifest) {
    const box = $('platforms');
    const items = Array.isArray(manifest.items) ? manifest.items : [];
    $('latest-version').textContent = 'v' + (manifest.latest || '—');
    $('latest-date').textContent = manifest.updatedAt ? '更新于 ' + manifest.updatedAt : '';
    if (!items.length) {
      box.innerHTML = '<p class="loading">暂无版本信息。</p>';
      return;
    }
    box.innerHTML = items.map(function (it) {
      const isLatest = it.version && it.version === manifest.latest;
      const canDownload = typeof it.url === 'string' && it.url !== '';
      const action = canDownload
        ? '<a class="btn primary" href="' + esc(it.url) + '" download>' + esc(it.action || '下载') + '</a>'
        : '<span class="btn disabled">' + esc(it.action || '即将上线') + '</span>';
      return '' +
        '<article class="plat">' +
          '<div class="plat-head">' +
            '<span class="plat-icon">' + (icons[it.kind] || icons.generic) + '</span>' +
            '<div><div class="plat-name">' + esc(it.name || it.platform) + '</div>' +
            '<div class="plat-os">' + esc(it.platform || '') + '</div></div>' +
            (isLatest ? '<span class="badge">最新</span>' : '') +
          '</div>' +
          '<div class="plat-meta">v' + esc(it.version || '—') + (it.date ? ' · ' + esc(it.date) : '') + '</div>' +
          '<p class="plat-note">' + esc(it.note || '') + '</p>' +
          action +
        '</article>';
    }).join('');
  }

  async function loadReleases() {
    try {
      const res = await fetch('releases.json?ts=' + Date.now(), { cache: 'no-store' });
      if (!res.ok) throw new Error('status ' + res.status);
      renderReleases(await res.json());
    } catch (e) {
      $('platforms').innerHTML = '<p class="loading">版本信息读取失败，请刷新页面重试。</p>';
    }
  }

  async function submit(mode) {
    if (busy) return;
    const email = $('email').value.trim();
    const password = $('password').value;
    if (!email || !password) { setMsg('请输入邮箱和密码'); return; }
    busy = true;
    $('btn-login').disabled = true;
    $('btn-register').disabled = true;
    setMsg('');
    const r = await api(mode === 'register' ? '/register' : '/login', {
      method: 'POST', body: { email: email, password: password }
    });
    busy = false;
    $('btn-login').disabled = false;
    $('btn-register').disabled = false;
    if (r.status === 200 || r.status === 201) {
      $('password').value = '';
      showMember(r.body.user.email);
    } else {
      setMsg(errText(r.body.error));
    }
  }

  async function checkSession() {
    const r = await api('/me');
    if (r.status === 200 && r.body.user) showMember(r.body.user.email);
    else showLogin();
  }

  $('btn-login').addEventListener('click', function () { submit('login'); });
  $('btn-register').addEventListener('click', function () { submit('register'); });
  $('password').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); submit('login'); }
  });
  $('btn-logout').addEventListener('click', async function () {
    await api('/logout', { method: 'POST' });
    showLogin();
    setMsg('');
    $('email').value = '';
    $('password').value = '';
  });

  checkSession();
})();
