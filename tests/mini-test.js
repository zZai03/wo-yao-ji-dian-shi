(function () {
  const tests = [];

  window.test = function (name, fn) { tests.push({ name: name, fn: fn }); };

  function renderResults(results, passed, failed) {
    const root = document.getElementById('results');
    root.innerHTML = '';
    const head = document.createElement('div');
    head.className = 'suite-head ' + (failed ? 'bad' : 'good');
    head.textContent = '共 ' + results.length + ' 个测试 · 通过 ' + passed + ' · 失败 ' + failed;
    root.append(head);
    for (const r of results) {
      const d = document.createElement('div');
      d.className = 'case ' + (r.ok ? 'ok' : 'fail');
      d.textContent = (r.ok ? '✓ ' : '✗ ') + r.name + (r.ok ? '' : ' — ' + r.error);
      root.append(d);
    }
  }

  window.__runTests = async function () {
    const results = [];
    for (const t of tests) {
      try {
        await t.fn();
        results.push({ name: t.name, ok: true });
      } catch (e) {
        results.push({ name: t.name, ok: false, error: String((e && e.stack) || e) });
      }
    }
    const passed = results.filter(function (r) { return r.ok; }).length;
    const failed = results.length - passed;
    renderResults(results, passed, failed);
    window.__TEST_RESULTS = { total: results.length, passed: passed, failed: failed, results: results };
    return window.__TEST_RESULTS;
  };

  window.assert = {
    ok: function (v, msg) {
      if (!v) throw new Error(msg || '断言失败：期望为真');
    },
    notOk: function (v, msg) {
      if (v) throw new Error(msg || '断言失败：期望为假');
    },
    equal: function (a, b, msg) {
      if (a !== b) throw new Error((msg ? msg + '：' : '') + '期望 ' + JSON.stringify(b) + '，实际 ' + JSON.stringify(a));
    },
    deep: function (a, b, msg) {
      const ja = JSON.stringify(a), jb = JSON.stringify(b);
      if (ja !== jb) throw new Error((msg ? msg + '：' : '') + '期望 ' + jb + '，实际 ' + ja);
    },
    throws: function (fn, msg) {
      let threw = false;
      try { fn(); } catch (e) { threw = true; }
      if (!threw) throw new Error(msg || '期望抛出异常');
    }
  };
})();
