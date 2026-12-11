(() => {
  const host = document.getElementById('m8-shell');
  const battle = document.getElementById('battle-panel');
  if (!host) return;
  const button = (label, action) => {
    const node = document.createElement('button');
    node.type = 'button';
    node.textContent = label;
    node.onclick = action;
    return node;
  };
  const actions = document.createElement('div');
  actions.className = 'pwa-actions';
  const guide = document.createElement('dialog');
  guide.className = 'pwa-guide';
  guide.setAttribute('aria-label', 'Thêm vào màn hình chính');
  const help = document.createElement('p');
  guide.append(help, button('Đóng', () => guide.close()));
  document.body.append(actions, guide);

  let installEvent, registration, updating = false;
  let installed = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  const mobile = matchMedia('(pointer: coarse)');
  if (mobile.matches) {
    const approvedFiles = new Set();
    window.bangBangMobileDownload = async (files, signal) => {
      const unique = new Map();
      for (const file of files) {
        if (!file?.url || !file.sha256 || !(file.bytes > 0)) continue;
        const url = new URL(file.url, location.href);
        url.searchParams.set('v', file.sha256);
        unique.set(url.href, file.bytes);
      }
      let remaining = 0;
      for (const [url, bytes] of unique) {
        let hit;
        try { hit = await caches.match(url); } catch {}
        if (!hit && !approvedFiles.has(url)) remaining += bytes;
      }
      if (remaining < 5 * 1024 * 1024) return;
      if (signal.aborted) throw new DOMException('Đã rời trận.', 'AbortError');
      const dialog = document.createElement('dialog');
      dialog.className = 'pwa-guide';
      dialog.setAttribute('aria-label', 'Tải dữ liệu trận');
      const message = document.createElement('p');
      message.textContent = 'Bản đồ và đội hình cần tối đa ' + (remaining / 1000000).toFixed(1) + ' MB. Tải ngay bằng kết nối hiện tại?';
      const accepted = await new Promise(resolve => {
        const abort = () => dialog.close('cancel');
        dialog.addEventListener('close', () => {
          signal.removeEventListener('abort', abort);
          dialog.remove();
          resolve(dialog.returnValue === 'download');
        }, {once:true});
        dialog.append(message, button('Tải ngay', () => dialog.close('download')), button('Để sau', abort));
        document.body.append(dialog);
        dialog.showModal();
        signal.addEventListener('abort', abort, {once:true});
      });
      if (!accepted) throw new DOMException('Đã dừng tải dữ liệu trận.', 'AbortError');
      for (const url of unique.keys()) approvedFiles.add(url);
    };
  }
  const ios = /iPhone|iPod|iPad/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const install = button('Thêm vào màn hình chính', async () => {
    if (installEvent) {
      const prompt = installEvent;
      installEvent = null;
      try { await prompt.prompt(); await prompt.userChoice; return; } catch {}
    }
    help.textContent = ios
      ? 'Trong Safari, chạm Chia sẻ → Thêm vào Màn hình chính → Thêm. Chọn “Mở dưới dạng ứng dụng web” nếu có. Nếu mở từ ứng dụng chat, hãy mở liên kết bằng Safari trước.'
      : 'Mở menu trình duyệt (⋮), chọn “Cài đặt ứng dụng” hoặc “Thêm vào màn hình chính”.';
    guide.showModal();
  });
  const update = button('Có bản mới · Tải lại', () => {
    if (safeScreen() && registration?.waiting) {
      updating = true;
      registration.waiting.postMessage('activate');
    }
  });
  const safeScreen = () => !host.hidden && (!battle || battle.hidden) && ['login','lobby'].includes(host.dataset.screen);
  const render = () => {
    install.hidden = installed || !mobile.matches || !safeScreen();
    update.hidden = !registration?.waiting || !safeScreen();
    if (!safeScreen() && guide.open) guide.close();
    const slot = document.querySelector('#mobile-lobby [data-pwa-actions]');
    if (slot && actions.parentNode !== slot) slot.append(actions);
    else if (!slot && actions.parentNode !== document.body) document.body.append(actions);
  };
  actions.append(install, update);
  const observer = new MutationObserver(render);
  observer.observe(host, {attributes:true, attributeFilter:['hidden','data-screen'], childList:true});
  const slots = new MutationObserver(() => {
    if (!actions.isConnected || (actions.parentNode === document.body && host.querySelector('[data-pwa-actions]'))) render();
  });
  slots.observe(host, {childList:true, subtree:true});
  if (battle) observer.observe(battle, {attributes:true, attributeFilter:['hidden']});
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault(); installEvent = event; render();
  });
  window.addEventListener('appinstalled', () => { installed = true; render(); });
  render();
  if (!navigator.serviceWorker) return;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (updating && safeScreen()) location.reload();
  });
  navigator.serviceWorker.register('./sw.js', {updateViaCache:'none'}).then(reg => {
    registration = reg;
    const watch = () => reg.installing?.addEventListener('statechange', render);
    reg.addEventListener('updatefound', watch);
    watch();
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && navigator.onLine) reg.update().catch(() => {});
    });
    render();
  }).catch(() => {});
})();
