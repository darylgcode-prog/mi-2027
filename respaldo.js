'use strict';
/* Web version only: everything lives in this browser, so the person can keep a copy in a file
   and bring it back, here or on another computer. */
(function (M) {
  const { $, esc } = M;
  const LS = 'mi2027:';
  const DOC = /^(config|progress|week|life|habits|d-\d{4}-\d{2})$/;
  const dia = d => M.fecha(d) + ' de ' + d.getFullYear();

  function saved() {
    const docs = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || k.indexOf(LS) !== 0 || !DOC.test(k.slice(LS.length))) continue;
      try { const v = JSON.parse(localStorage.getItem(k)); if (v && typeof v === 'object') docs[k.slice(LS.length)] = v; } catch (e) { /* skip a broken entry */ }
    }
    return docs;
  }
  const daysIn = docs => Object.keys(docs).reduce((n, k) => n + (k.indexOf('d-') === 0 && docs[k].days ? Object.keys(docs[k].days).length : 0), 0);
  const count = n => (n === 1 ? '1 día anotado' : n + ' días anotados');

  /* What a chosen file holds, or null when it is not one of ours. */
  function parse(text) {
    let o;
    try { o = JSON.parse(text); } catch (e) { return null; }
    if (!o || o.app !== 'mi-2027' || !o.docs || typeof o.docs !== 'object') return null;
    const docs = {};
    Object.keys(o.docs).forEach(k => { if (DOC.test(k) && o.docs[k] && typeof o.docs[k] === 'object' && !Array.isArray(o.docs[k])) docs[k] = o.docs[k]; });
    if (!Object.keys(docs).length) return null;
    const when = new Date(o.guardado);
    return { docs, when: isNaN(when) ? null : when };
  }

  function download() {
    const docs = saved(), now = new Date();
    const blob = new Blob([JSON.stringify({ app: 'mi-2027', formato: 1, guardado: now.toISOString(), docs })], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'mi-2027-respaldo-' + M.ymd(now) + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    M.get('prefs').backupAt = now.getTime();
    M.save('prefs');
    return docs;
  }

  function restore(docs) {
    const old = [];
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf(LS) === 0 && DOC.test(k.slice(LS.length))) old.push(k); }
    old.forEach(k => localStorage.removeItem(k));
    Object.keys(docs).forEach(k => localStorage.setItem(LS + k, JSON.stringify(docs[k])));
    location.reload();
  }

  function open() {
    const last = M.get('prefs').backupAt;
    M.sheet.open({
      title: 'Respaldo', small: true,
      body: '<div class="bk"><p>Todo lo que anotas vive solo en este equipo. Guarda un respaldo de vez en cuando: es un archivo con tus metas, tu avance, tu semana y cada día anotado.</p>' +
        '<p class="note" id="bk-last">' + (last ? 'Último respaldo: ' + esc(dia(new Date(last))) + '.' : 'Aún no has guardado ninguno.') + '</p>' +
        '<div class="bk-acts"><button type="button" class="cta" id="bk-save">Guardar respaldo</button><button type="button" class="ghost-btn" id="bk-pick">Cargar un respaldo…</button></div>' +
        '<input type="file" id="bk-file" accept="application/json,.json" hidden>' +
        '<div class="bk-msg" id="bk-msg" role="status" aria-live="polite"></div></div>',
      foot: '<span class="sp"></span><button type="button" class="ghost-btn" data-act="cancel">Cerrar</button>'
    });
    const body = $('#sheet-body'), msg = $('#bk-msg', body), file = $('#bk-file', body);
    let found = null;
    $('#bk-save', body).addEventListener('click', () => {
      const docs = download(), n = daysIn(docs);
      $('#bk-last', body).textContent = 'Último respaldo: ' + dia(new Date()) + '.';
      msg.textContent = 'Listo: quedó en tu carpeta de descargas, con ' + count(n) + '. Guárdalo donde no se pierda.';
    });
    $('#bk-pick', body).addEventListener('click', () => file.click());
    file.addEventListener('change', async () => {
      const f = file.files && file.files[0];
      file.value = '';
      if (!f) return;
      let text = '';
      try { text = await f.text(); } catch (e) { /* unreadable */ }
      found = parse(text);
      if (!found) { msg.textContent = 'Ese archivo no es un respaldo de Mi 2027.'; return; }
      msg.innerHTML = '<p>Respaldo' + (found.when ? ' del ' + esc(dia(found.when)) : '') + ', con ' + count(daysIn(found.docs)) + '. Al cargarlo se reemplaza lo que hay ahora en este equipo.</p>' +
        '<button type="button" class="ghost-btn warn" id="bk-apply">Reemplazar mis datos</button>';
      $('#bk-apply', msg).focus();
    });
    msg.addEventListener('click', e => { if (e.target.closest('#bk-apply') && found) restore(found.docs); });
  }

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'chip-btn';
  btn.id = 'btn-backup';
  btn.title = 'Guardar o cargar un respaldo de tus datos';
  btn.innerHTML = '<svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true"><path d="M4.5 3.5h9l2.5 2.5v10.5h-11.5zM7 3.5v4h5.5v-4M7 16.5v-5h6v5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg><span>Respaldo</span>';
  const tools = $('.tools');
  tools.insertBefore(btn, tools.firstChild);
  btn.addEventListener('click', open);
  M.backup = { open, parse, saved };
})(window.M27);
