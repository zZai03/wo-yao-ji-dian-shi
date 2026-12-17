(function () {
  function withPhone(fn) {
    const old = document.getElementById('phone');
    if (old) old.remove();
    const phone = document.createElement('div');
    phone.id = 'phone';
    document.body.append(phone);
    try { return fn(phone); } finally { phone.remove(); }
  }

  test('下载入口：地址指向站点 /download/index.html（裸目录会被网关回落应用首页），且不再依附原托管平台', function () {
    assert.ok(RS.config && /^https:\/\/[a-z0-9.-]+\.[a-z]+$/.test(RS.config.SITE_ORIGIN), '站点地址来自 RS.config');
    assert.equal(RS.download.url, RS.config.SITE_ORIGIN + '/download/index.html');
    assert.ok(RS.download.url.indexOf('qoder') < 0, '下载地址不包含 qoder');
  });

  test('下载入口：挂载到 #phone 右下角，重复调用不产生多个按钮', function () {
    withPhone(function (phone) {
      RS.download.mount();
      RS.download.mount();
      const btns = phone.querySelectorAll('.dl-fab');
      assert.equal(btns.length, 1, '只挂一个按钮');
      assert.equal(btns[0].getAttribute('aria-label'), '跳转到官网');
      assert.equal(btns[0].getAttribute('title'), '跳转到官网');
      assert.equal(btns[0].parentElement, phone, '按钮在应用容器内');
    });
  });

  test('下载入口：右下角图标表达「跳转」（方框 + 指向右上方的外跳箭头）', function () {
    withPhone(function (phone) {
      RS.download.mount();
      const svg = phone.querySelector('.dl-fab svg');
      assert.ok(svg, '按钮内为 SVG 图标');
      const paths = Array.from(svg.querySelectorAll('path'));
      assert.equal(paths.length, 3, '图标由箭头拐角 / 斜向箭杆 / 方框三笔组成');
      const html = svg.innerHTML;
      assert.ok(/M13\.5 4\.5h6v6/.test(html), '右上角箭头拐角');
      assert.ok(/M19\.5 4\.5 11 13/.test(html), '斜向箭头指向右上方（跳转/外链）');
      assert.ok(/M18 13\.5V18/.test(html) && /H11/.test(html), '缺口方框表示从页面跳出');
      assert.ok(!/M6 3\.5v9/.test(html) && !/M17\.8 2\.6/.test(html), '不再使用下载箭头 + 铅笔旧图标');
      assert.ok(!paths.some(function (p) { return (p.getAttribute('fill') || '') !== ''; }), '全部为描边路径（无实心块）');
      assert.equal(svg.getAttribute('fill'), 'none');
      assert.equal(svg.getAttribute('stroke-width'), '2');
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
