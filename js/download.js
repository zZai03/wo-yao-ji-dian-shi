(function () {
  const RS = (window.RS = window.RS || {});

  const DOWNLOAD_URL = RS.config.SITE_ORIGIN + '/download/index.html';

  function mount() {
    const phone = document.getElementById('phone');
    if (!phone || document.getElementById('download-fab')) return;
    const btn = RS.util.el('button', {
      id: 'download-fab',
      class: 'dl-fab',
      type: 'button',
      title: '跳转到官网',
      'aria-label': '跳转到官网',
      html: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13.5 4.5h6v6"/><path d="M19.5 4.5 11 13"/><path d="M18 13.5V18a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 5 18V8a1.5 1.5 0 0 1 1.5-1.5H11"/></svg>'
    });
    btn.addEventListener('click', function () { window.open(DOWNLOAD_URL, '_blank'); });
    phone.append(btn);
  }

  RS.download = { url: DOWNLOAD_URL, mount: mount };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();
