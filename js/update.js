// 新版本提醒：启动后从站点读取 version.json，发现更高版本就弹框询问。
// 「立即更新」重启应用加载最新内容；「稍后」可持续关闭本次提示（下次启动再问），
// 或一天内不再提醒。发版时必须同步 currentVersion、version.json 与打包版本号。
(function () {
  const RS = (window.RS = window.RS || {});
  const KEY = 'rsdg_update';
  const DAY = 24 * 60 * 60 * 1000;
  const currentVersion = '1.2.0';

  function available() {
    return location.protocol === 'https:';
  }

  function shellVersion() {
    try {
      return new URLSearchParams(location.search).get('shell') || '';
    } catch (e) {
      return '';
    }
  }

  function parseVersion(v) {
    return String(v || '').split('.').map(function (part) {
      return parseInt(part, 10) || 0;
    });
  }

  function isNewer(remote, local) {
    const a = parseVersion(remote);
    const b = parseVersion(local);
    const n = Math.max(a.length, b.length);
    for (let i = 0; i < n; i += 1) {
      const x = a[i] || 0;
      const y = b[i] || 0;
      if (x !== y) return x > y;
    }
    return false;
  }

  function readState() {
    try {
      const raw = localStorage.getItem(KEY);
      return raw ? JSON.parse(raw) || {} : {};
    } catch (e) {
      return {};
    }
  }

  function writeState(state) {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* 忽略写入失败 */ }
  }

  function isSnoozed(now) {
    const until = readState().snoozeUntil;
    return typeof until === 'number' && (now || Date.now()) < until;
  }

  function snoozeOneDay(now) {
    const state = readState();
    state.snoozeUntil = (now || Date.now()) + DAY;
    writeState(state);
  }

  let prompted = false;

  // 立即更新：等新版 Service Worker 装好并接管后刷新；离线或超时则直接刷新。
  function applyUpdate() {
    let done = false;
    function go() {
      if (done) return;
      done = true;
      location.reload();
    }
    const sw = navigator.serviceWorker;
    if (!sw || !sw.getRegistration) { go(); return; }
    sw.addEventListener('controllerchange', go);
    sw.getRegistration().then(function (reg) {
      if (!reg) { go(); return; }
      const p = reg.update();
      if (p && p.catch) p.catch(function () {});
      setTimeout(go, 2500);
    }).catch(go);
  }

  function askLater() {
    RS.ui.openModal({
      title: '稍后提醒',
      body: RS.util.el('p', {
        class: 'modal-msg',
        text: '「下次启动再提醒」关闭本次提示，下次打开应用时还会弹出；「一天内不提醒」则 24 小时内不再提示。'
      }),
      actions: [
        { label: '下次启动再提醒', onClick: function (close) { close(); } },
        { label: '一天内不提醒', kind: 'primary', onClick: function (close) { snoozeOneDay(); close(); } }
      ]
    });
  }

  function showInstallerPrompt(info) {
    RS.ui.openModal({
      title: '发现新版本',
      body: RS.util.el('div', null,
        RS.util.el('p', {
          class: 'modal-msg',
          text: '安装包新版本 v' + info.installerVersion + ' 已发布（当前 v' + shellVersion() + '）。'
        }),
        RS.util.el('p', { class: 'modal-msg', text: '下载安装包后运行，即可完成更新。' })
      ),
      actions: [
        { label: '稍后', onClick: function (close) { close(); askLater(); } },
        {
          label: '立即下载', kind: 'primary',
          onClick: function (close) {
            close();
            try { window.open(info.installerUrl, '_blank'); } catch (e) { /* 浏览器拦截时由用户手动打开 */ }
          }
        }
      ]
    });
  }

  function showContentPrompt(info) {
    RS.ui.openModal({
      title: '发现新版本',
      body: RS.util.el('div', null,
        RS.util.el('p', {
          class: 'modal-msg',
          text: '新版本 v' + info.appVersion + ' 已发布（当前 v' + currentVersion + '）。'
        }),
        RS.util.el('p', { class: 'modal-msg', text: '「立即更新」会重启应用并加载最新内容，请先保存正在编辑的内容。' })
      ),
      actions: [
        { label: '稍后', onClick: function (close) { close(); askLater(); } },
        {
          label: '立即更新', kind: 'primary',
          onClick: function (close) { close(); applyUpdate(); }
        }
      ]
    });
  }

  function showPrompt(info) {
    prompted = true;
    const shell = shellVersion();
    if (shell && info.installerVersion && info.installerUrl && isNewer(info.installerVersion, shell)) {
      showInstallerPrompt(info);
      return;
    }
    showContentPrompt(info);
  }

  function check() {
    if (!available() || prompted || typeof fetch !== 'function') return;
    if (isSnoozed()) return;
    fetch('version.json?ts=' + Date.now(), { cache: 'no-store' })
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (info) {
        if (!info || !info.appVersion) return;
        if (prompted || isSnoozed()) return;
        const shell = shellVersion();
        const shellNewer = !!shell && info.installerVersion && isNewer(info.installerVersion, shell);
        if (!shellNewer && !isNewer(info.appVersion, currentVersion)) return;
        showPrompt(info);
      })
      .catch(function () { /* 离线或站点未提供版本文件时静默跳过 */ });
  }

  RS.update = {
    currentVersion: currentVersion,
    available: available,
    isNewer: isNewer,
    isSnoozed: isSnoozed,
    snoozeOneDay: snoozeOneDay,
    shellVersion: shellVersion,
    check: check,
    _showPrompt: showPrompt
  };
})();
