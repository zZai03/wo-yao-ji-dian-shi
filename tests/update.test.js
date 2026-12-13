(function () {
  const KEY = 'rsdg_update';

  function cleanup() {
    localStorage.removeItem(KEY);
    for (let i = 0; i < 4; i += 1) RS.ui.closeTopModal();
    const layer = document.getElementById('modal-layer');
    layer.innerHTML = '';
    layer.style.display = 'none';
  }

  function buttons() {
    return Array.from(document.querySelectorAll('#modal-layer .modal-actions .modal-btn'))
      .map(function (b) { return b.textContent; });
  }

  function click(label) {
    const btn = Array.from(document.querySelectorAll('#modal-layer .modal-actions .modal-btn'))
      .find(function (b) { return b.textContent === label; });
    assert.ok(btn, '找到按钮：' + label);
    btn.click();
  }

  test('更新：版本号按数字段比较，不按字符串', function () {
    assert.equal(RS.update.isNewer('1.3.0', '1.2.9'), true, '1.3.0 高于 1.2.9');
    assert.equal(RS.update.isNewer('1.10.0', '1.9.9'), true, '1.10.0 高于 1.9.9');
    assert.equal(RS.update.isNewer('1.2.0', '1.2.0'), false, '相同版本不提醒');
    assert.equal(RS.update.isNewer('1.2', '1.2.0'), false, '省略尾段视为相同');
    assert.equal(RS.update.isNewer('1.1.0', '1.2.0'), false, '旧版本不提醒');
  });

  test('更新：一天内不提醒写入 24 小时有效期', function () {
    cleanup();
    assert.equal(RS.update.isSnoozed(), false, '初始不处于暂停提醒');
    const now = 1000000000000;
    RS.update.snoozeOneDay(now);
    assert.equal(RS.update.isSnoozed(now + 1000), true, '一天内暂停');
    assert.equal(RS.update.isSnoozed(now + 24 * 3600 * 1000 - 1), true, '未满 24 小时仍暂停');
    assert.equal(RS.update.isSnoozed(now + 24 * 3600 * 1000 + 1), false, '超过 24 小时恢复提醒');
    cleanup();
  });

  test('更新：弹框提供立即/稍后，稍后可选下次启动或一天内不提醒', function () {
    cleanup();
    RS.update._showPrompt({ appVersion: '9.9.9' });
    const title = document.querySelector('#modal-layer .modal-title');
    assert.ok(title, '弹出更新弹框');
    assert.equal(title.textContent, '发现新版本');
    assert.deep(buttons(), ['稍后', '立即更新'], '首层两个选择');

    click('稍后');
    const second = document.querySelector('#modal-layer .modal-title');
    assert.equal(second.textContent, '稍后提醒', '稍后进入策略选择');
    assert.deep(buttons(), ['下次启动再提醒', '一天内不提醒'], '稍后两种策略');

    click('一天内不提醒');
    assert.equal(RS.update.isSnoozed(), true, '选择一天内不提醒后写入暂停');
    assert.equal(document.querySelector('#modal-layer .modal-title'), null, '选择后弹框关闭');
    cleanup();
  });

  test('更新：稍后选「下次启动再提醒」不写入暂停，下次打开还会提示', function () {
    cleanup();
    RS.update._showPrompt({ appVersion: '9.9.9' });
    click('稍后');
    click('下次启动再提醒');
    assert.equal(RS.update.isSnoozed(), false, '不写暂停时间');
    assert.equal(document.querySelector('#modal-layer .modal-title'), null, '弹框关闭');
    cleanup();
  });
})();
