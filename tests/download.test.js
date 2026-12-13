(function () {
  function withPhone(fn) {
    const old = document.getElementById('phone');
    if (old) old.remove();
    const phone = document.createElement('div');
    phone.id = 'phone';
    document.body.append(phone);
    try { return fn(phone); } finally { phone.remove(); }
  }

  test('下载入口：地址指向站点 /download/index.html（裸目录会被网关回落应用首页）', function () {
    assert.equal(RS.download.url, 'https://wo-yao-ji-dian-shi-puzjit4zg4a.qoder.zone/download/index.html');
  });

  test('下载入口：挂载到 #phone 右下角，重复调用不产生多个按钮', function () {
    withPhone(function (phone) {
      RS.download.mount();
      RS.download.mount();
      const btns = phone.querySelectorAll('.dl-fab');
      assert.equal(btns.length, 1, '只挂一个按钮');
      assert.equal(btns[0].getAttribute('aria-label'), '下载最新版本');
      assert.equal(btns[0].parentElement, phone, '按钮在应用容器内');
    });
  });

  test('下载入口：点击按钮新窗口打开下载站', function () {
    withPhone(function (phone) {
      RS.download.mount();
      const orig = window.open;
      let opened = null;
      window.open = function (url, target) { opened = { url: url, target: target }; };
      try {
        phone.querySelector('.dl-fab').click();
      } finally {
        window.open = orig;
      }
      assert.ok(opened, '触发 window.open');
      assert.equal(opened.url, RS.download.url);
      assert.equal(opened.target, '_blank');
    });
  });

  test('下载入口：样式为右下角小圆钮，且不遮挡弹窗层', async function () {
    const sandbox = await styledSandbox({}, function () { return document.createElement('div'); });
    const phone = sandbox.host.shadowRoot.getElementById('phone');
    const btn = document.createElement('button');
    btn.className = 'dl-fab';
    phone.append(btn);
    const cs = getComputedStyle(btn);
    assert.equal(cs.position, 'absolute');
    assert.equal(cs.width, '30px');
    assert.equal(cs.height, '30px');
    assert.equal(cs.borderRadius, '50%');
    assert.ok(Math.abs(parseFloat(cs.right) - 10) <= 1, '距右 10px');
    assert.ok(parseFloat(cs.bottom) >= 10, '距底至少 10px（含安全区）');
    assert.ok(parseFloat(cs.zIndex) < 50, '低于弹窗层，弹窗不被遮挡');
    const phoneRect = phone.getBoundingClientRect();
    const btnRect = btn.getBoundingClientRect();
    assert.ok(btnRect.right <= phoneRect.right && btnRect.bottom <= phoneRect.bottom, '按钮在容器右下角内');
    sandbox.host.remove();
  });
})();
