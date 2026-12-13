(function () {
  const RS = (window.RS = window.RS || {});

  const DOWNLOAD_URL = 'https://wo-yao-ji-dian-shi-puzjit4zg4a.qoder.zone/download/index.html';

  function mount() {
    const phone = document.getElementById('phone');
    if (!phone || document.getElementById('download-fab')) return;
    const btn = RS.util.el('button', {
      id: 'download-fab',
      class: 'dl-fab',
      type: 'button',
      title: '下载最新版本',
      'aria-label': '下载最新版本',
      html: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v10"/><path d="M8 9l4 4 4-4"/><path d="M5 19h14"/></svg>'
    });
    btn.addEventListener('click', function () { window.open(DOWNLOAD_URL, '_blank'); });
    phone.append(btn);
  }

  RS.download = { url: DOWNLOAD_URL, mount: mount };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();
