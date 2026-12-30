'use strict';
/* Web version only: keeps the page working without a connection and offers to install it as an app. */
(function (M) {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => { /* still works online */ }); });
  }

  const standalone = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  const box = document.createElement('div');
  box.className = 'install';
  box.id = 'install';
  box.hidden = true;
  box.innerHTML =
    '<button type="button" class="go" id="install-go"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M8 2v8M4.5 6.8L8 10.3l3.5-3.5M3 13.2h10" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>Instalar en este equipo</button>' +
    '<button type="button" class="no" id="install-no" aria-label="Ahora no"><svg viewBox="0 0 16 16" width="10" height="10" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>';
  document.body.appendChild(box);

  /* A newer copy took over while this page was open. If nobody has touched the page yet it reloads
     by itself, once; otherwise a button offers it, so nothing being written is lost. */
  const fresh = document.createElement('div');
  fresh.className = 'install update';
  fresh.id = 'update';
  fresh.hidden = true;
  fresh.innerHTML = '<button type="button" class="go" id="update-go"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M13 8a5 5 0 1 1-1.6-3.7M13 2.6v2.9h-2.9" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>Hay una versión nueva: actualizar</button>';
  document.body.appendChild(fresh);
  fresh.querySelector('#update-go').addEventListener('click', () => location.reload());
  let touched = false;
  ['pointerdown', 'keydown'].forEach(n => window.addEventListener(n, () => { touched = true; }, { capture: true, passive: true }));
  if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      let last = 0;
      try { last = Number(sessionStorage.getItem('mi2027:reloaded')) || 0; } catch (e) { /* private mode */ }
      if (!touched && !M.sheet.isOpen() && Date.now() - last > 60000) {
        try { sessionStorage.setItem('mi2027:reloaded', String(Date.now())); } catch (e) { /* private mode */ }
        location.reload();
        return;
      }
      fresh.hidden = false;
      show();
    });
  }

  let offer = null;
  const show = () => { box.hidden = !fresh.hidden || !offer || standalone() || !!M.get('prefs').noInstall; };
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; show(); });
  window.addEventListener('appinstalled', () => { offer = null; show(); });
  box.querySelector('#install-go').addEventListener('click', async () => {
    if (!offer) return;
    const o = offer;
    offer = null;
    show();
    try { o.prompt(); await o.userChoice; } catch (e) { /* closed */ }
  });
  box.querySelector('#install-no').addEventListener('click', () => {
    M.get('prefs').noInstall = true;
    M.save('prefs');
    show();
  });
})(window.M27);
