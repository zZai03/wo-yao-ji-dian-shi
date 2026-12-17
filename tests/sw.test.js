(function () {
  function listeners() { return window.__SW_LISTENERS; }

  function makeEvent(url, method) {
    let handled = null;
    return {
      request: { method: method || 'GET', url: String(url) },
      respondWith: function (p) {
        handled = p;
        if (p && p.catch) p.catch(function () { /* 吞掉离线回退 rejection */ });
      },
      get handled() { return handled; }
    };
  }

  test('sw: API GET（snapshot）不被拦截，绝不进缓存', function () {
    const e = makeEvent(location.origin + '/api/snapshot');
    listeners().fetch(e);
    assert.notOk(e.handled, 'API 请求必须原样走网络');
  });

  test('sw: /api 根路径与带查询串的 API 请求同样不被拦截', function () {
    const root = makeEvent(location.origin + '/api');
    listeners().fetch(root);
    assert.notOk(root.handled, '/api 根路径不是静态资源');
    const me = makeEvent(location.origin + '/api/me?x=1');
    listeners().fetch(me);
    assert.notOk(me.handled, '/api/me 带查询串也不进缓存');
  });

  test('sw: version.json 不经过缓存，保证每次都能发现新版本', function () {
    const e = makeEvent(location.origin + '/version.json?ts=123');
    listeners().fetch(e);
    assert.notOk(e.handled, '版本文件必须原样走网络');
  });

  test('sw: 下载中心页面与二维码不经过缓存，也不回落应用首页', function () {
    const page = makeEvent(location.origin + '/download/index.html');
    listeners().fetch(page);
    assert.notOk(page.handled, '下载页原样走网络');
    const qr = makeEvent(location.origin + '/download/qr-iphone.png');
    listeners().fetch(qr);
    assert.notOk(qr.handled, '下载站资源不被应用缓存接管');
  });

  test('sw: 非 GET 请求不被拦截', function () {
    const e = makeEvent(new URL('index.html', location.href), 'POST');
    listeners().fetch(e);
    assert.notOk(e.handled);
  });

  test('sw: 跨域 GET 请求不被拦截', function () {
    const e = makeEvent('https://example.com/index.html');
    listeners().fetch(e);
    assert.notOk(e.handled);
  });

  test('sw: 同源外壳 GET 仍走缓存优先并运行时缓存 ok 响应', async function () {
    const origFetch = window.fetch;
    const cachesDesc = Object.getOwnPropertyDescriptor(window, 'caches');
    let putCalled = false;
    window.fetch = function () { return Promise.resolve(new Response('ok', { status: 200 })); };
    Object.defineProperty(window, 'caches', {
      configurable: true,
      value: {
        match: function () { return Promise.resolve(null); },
        open: function () { return Promise.resolve({ put: function () { putCalled = true; } }); }
      }
    });
    try {
      const e = makeEvent(new URL('index.html', location.href));
      listeners().fetch(e);
      assert.ok(e.handled, '同源外壳 GET 应由 sw 处理');
      await e.handled;
      await new Promise(function (r) { setTimeout(r, 30); });
      assert.ok(putCalled, 'ok 响应应写入运行时缓存');
    } finally {
      window.fetch = origFetch;
      if (cachesDesc) Object.defineProperty(window, 'caches', cachesDesc);
      else delete window.caches;
    }
  });
  // 伪造「经过 308 重定向」的响应（fetch 跟随重定向后 redirected=true）
  function fakeRedirectedResponse(body) {
    const headers = new Headers({ 'content-type': 'text/html' });
    const make = function () {
      return { ok: true, status: 200, statusText: 'OK', redirected: true, headers: headers, body: body, clone: make };
    };
    return make();
  }

  test('sw: 308 重定向后的导航响应返回前净化 redirected 标记（Safari 拒绝 redirect 响应）', async function () {
    const origFetch = window.fetch;
    const cachesDesc = Object.getOwnPropertyDescriptor(window, 'caches');
    window.fetch = function () { return Promise.resolve(fakeRedirectedResponse('<html>ok</html>')); };
    Object.defineProperty(window, 'caches', {
      configurable: true,
      value: {
        match: function () { return Promise.resolve(null); },
        open: function () { return Promise.resolve({ put: function () {} }); }
      }
    });
    try {
      const e = makeEvent(location.origin + '/index.html');
      listeners().fetch(e);
      assert.ok(e.handled, '同源导航应由 sw 处理');
      const res = await e.handled;
      assert.equal(res.redirected, false, '返回给导航的响应不得带 redirected 标记');
      assert.equal(res.status, 200, '状态保持 200');
      assert.equal(await res.text(), '<html>ok</html>', '响应体原样保留');
    } finally {
      window.fetch = origFetch;
      if (cachesDesc) Object.defineProperty(window, 'caches', cachesDesc);
      else delete window.caches;
    }
  });

  test('sw: 缓存命中的重定向响应（预缓存 index.html 经 308）同样净化后再返回', async function () {
    const cachesDesc = Object.getOwnPropertyDescriptor(window, 'caches');
    Object.defineProperty(window, 'caches', {
      configurable: true,
      value: {
        match: function () { return Promise.resolve(fakeRedirectedResponse('<html>cached</html>')); },
        open: function () { return Promise.resolve({ put: function () {} }); }
      }
    });
    try {
      const e = makeEvent(location.origin + '/index.html');
      listeners().fetch(e);
      assert.ok(e.handled, '同源导航应由 sw 处理');
      const res = await e.handled;
      assert.equal(res.redirected, false, '缓存里的重定向响应返回前必须净化');
      assert.equal(await res.text(), '<html>cached</html>', '缓存内容原样返回');
    } finally {
      if (cachesDesc) Object.defineProperty(window, 'caches', cachesDesc);
      else delete window.caches;
    }
  });
})();