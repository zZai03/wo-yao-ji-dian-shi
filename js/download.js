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
      html: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3.5v9"/><path d="M3 9.5 6 12.5 9 9.5"/><path d="M3.5 20h17"/><path d="M17.8 2.6 19.8 4.6 14.2 10.2 12.2 8.2 Z" fill="currentColor" stroke="none"/><path d="M13.1 9.3 11.6 8 10.4 11.7 Z" fill="currentColor" stroke="none"/></svg>'
    });
    btn.addEventListener('click', function () { window.open(DOWNLOAD_URL, '_blank'); });
    phone.append(btn);
  }

  RS.download = { url: DOWNLOAD_URL, mount: mount };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();
