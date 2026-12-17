(function () {
  const RS = (window.RS = window.RS || {});

  const ROUTES = {
    home: function (app) { return RS.views.home(app); },
    plans: function (app) { return RS.views.plans(app); },
    'plans-table': function (app, p) { return RS.views.plansTable(app, p); },
    'plans-flow': function (app, p) { return RS.views.plansFlow(app, p); },
    favorites: function (app) { return RS.views.favorites(app); },
    'favorites-node': function (app, p) { return RS.views.favoritesNode(app, p); },
    study: function (app) { return RS.views.study(app); },
    'study-lesson': function (app, p) { return RS.views.studyLesson(app, p); },
    'study-qa': function (app, p) { return RS.views.studyQa(app, p); },
    feelings: function (app) { return RS.views.feelings(app); },
    'feelings-doc': function (app, p) { return RS.views.feelingsDoc(app, p); }
  };

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    if (!/^https?:$/.test(location.protocol)) return;
    navigator.serviceWorker.register('sw.js').catch(function () { /* 忽略注册失败 */ });
  }

  async function boot() {
    const backend = await RS.storage.pickBrowserBackend();
    const loaded = await RS.storage.loadDb(backend);

    let db = loaded.db;
    let recoveredFromMirror = false;
    if (!loaded.hadRaw) {
      const mirror = RS.storage.readMirror();
      if (mirror) {
        try {
          const parsed = JSON.parse(mirror);
          db = RS.storage.normalizeDb(parsed);
          recoveredFromMirror = true;
        } catch (e) { /* 镜像损坏则忽略 */ }
      }
    }

    const saver = RS.storage.createAutoSaver(backend, { delay: 300 });
    saver.setErrorHandler(function (e) {
      RS.ui.toast('自动保存失败：' + (e && e.message ? e.message : '存储空间可能已满'));
    });

    const app = {
      db: db,
      backend: backend,
      saver: saver,
      stack: [{ view: 'home', params: {} }],
      save: function () { saver.schedule(app.db); },
      saveNow: function () { return saver.flush(app.db); },
      go: function (view, params) {
        app.stack.push({ view: view, params: params || {} });
        app.renderView(false);
      },
      replace: function (view, params) {
        app.stack[app.stack.length - 1] = { view: view, params: params || {} };
        app.renderView(false);
      },
      back: function () {
        if (app.stack.length > 1) {
          app.stack.pop();
          app.renderView(false);
        } else {
          app.home();
        }
      },
      home: function () {
        app.stack = [{ view: 'home', params: {} }];
        app.renderView(false);
      },
      rerender: function () { app.renderView(true); },
      renderView: function (keepScroll) {
        const root = document.getElementById('app');
        const oldScroller = keepScroll ? (root.querySelector('.doc-list') || root.querySelector('.view')) : null;
        const st = oldScroller ? oldScroller.scrollTop : 0;
        const cur = app.stack[app.stack.length - 1];
        const fn = ROUTES[cur.view];
        root.innerHTML = '';
        if (!fn) {
          app.stack = [{ view: 'home', params: {} }];
          root.append(ROUTES.home(app));
          return;
        }
        root.append(fn(app, cur.params));
        if (keepScroll) {
          const newScroller = root.querySelector('.doc-list') || root.querySelector('.view');
          if (newScroller) newScroller.scrollTop = st;
        }
      }
    };

    window.__APP = app;
    window.addEventListener('pagehide', function () { saver.flush(app.db); });
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') saver.flush(app.db);
    });

    app.renderView(false);
    RS.notePip.restore(app);
    RS.sync.attach(app);
    if (loaded.corrupted) RS.ui.toast('检测到本地数据异常，已恢复为安全格式');
    if (recoveredFromMirror) RS.ui.toast('已从本地镜像恢复数据');
    registerServiceWorker();
    RS.util.lockTouchRootScroll();
    // 稍晚检查更新，避免与首屏渲染抢网络与弹窗资源。
    setTimeout(function () { RS.update.check(); }, 1500);
    return app;
  }

  RS.boot = boot;
  RS.ready = boot().catch(function (e) {
    const root = document.getElementById('app');
    if (root) root.innerHTML = '<section class="view"><p class="hint">启动失败：' + (e && e.message ? e.message : '未知错误') + '</p></section>';
    throw e;
  });
})();
