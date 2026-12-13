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
    const e = makeEvent(location.origin + '/functions/v1/app/api/snapshot');
    listeners().fetch(e);
    assert.notOk(e.handled, 'API 请求必须原样走网络');
  });

  test('sw: API GET（app-d 哈希网关变体）同样不被拦截', function () {
    const e = makeEvent(location.origin + '/functions/v1/app-d0123456789abcdef0123456789abcdef/api/me');
    listeners().fetch(e);
    assert.notOk(e.handled, '网关变体路径也是 API');
  });

  test('sw: version.json 不经过缓存，保证每次都能发现新版本', function () {
    const e = makeEvent(location.origin + '/version.json?ts=123');
    listeners().fetch(e);
    assert.notOk(e.handled, '版本文件必须原样走网络');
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
})();