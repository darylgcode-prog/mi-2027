'use strict';
/* Web version only: the same data on every device of one person.
   Each person has a key. From it the browser derives who they are for the server and the
   secret that encrypts every document before it leaves, so the server keeps what it cannot read. */
(function (M) {
  const { $, esc } = M;
  const API = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? 'http://' + location.hostname + ':8793' : 'https://mi2027.personalis.cl';
  const DOC = /^(config|progress|week|life|habits|d-\d{4}-\d{2})$/;
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   /* no 0, O, 1 or I: nothing to confuse when typing it */
  const can = !!(window.crypto && crypto.subtle && window.fetch && window.TextEncoder);
  const enc = can ? new TextEncoder() : null, dec = can ? new TextDecoder() : null;
  const err = code => Object.assign(new Error(code), { code });

  /* ----- bytes, key, secret ----- */
  const hex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
  function b64(bytes) { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s); }
  function unb64(text) { const s = atob(text), out = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i); return out; }
  const newKey = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), x => ALPHA[x & 31]).join('');
  const pretty = k => k.replace(/(.{4})(?=.)/g, '$1-');
  function clean(text) {
    const k = String(text || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    return k.length === 12 && Array.from(k).every(c => ALPHA.indexOf(c) >= 0) ? k : null;
  }
  /* One slow derivation gives three unrelated things: the encryption secret, the name of the
     person's space on the server, and the pass that proves a device belongs to it. */
  async function derive(key) {
    const base = await crypto.subtle.importKey('raw', enc.encode(key), 'PBKDF2', false, ['deriveBits']);
    const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('mi-2027/sync/v1'), iterations: 200000 }, base, 512));
    return { k: b64(bits.subarray(0, 32)), id: hex(bits.subarray(32, 48)), token: hex(bits.subarray(48, 64)) };
  }
  let aes = null, aesOf = '';
  async function secret(s) {
    if (aesOf !== s.k) { aes = await crypto.subtle.importKey('raw', unb64(s.k), 'AES-GCM', false, ['encrypt', 'decrypt']); aesOf = s.k; }
    return aes;
  }
  async function seal(s, name, doc) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(name) }, await secret(s), enc.encode(JSON.stringify(doc))));
    const out = new Uint8Array(12 + ct.length);
    out.set(iv); out.set(ct, 12);
    return b64(out);
  }
  async function unseal(s, name, data) {
    const raw = unb64(data);
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.subarray(0, 12), additionalData: enc.encode(name) }, await secret(s), raw.subarray(12));
    return JSON.parse(dec.decode(pt));
  }

  async function post(body) {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 20000);
    let res, data = null;
    try { res = await fetch(API + '/api/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), cache: 'no-store', credentials: 'omit', signal: ctl.signal }); }
    catch (e) { throw err('red'); }
    finally { clearTimeout(t); }
    try { data = await res.json(); } catch (e) { /* not an answer of ours */ }
    if (!res.ok || !data) throw err((data && data.error) || 'servidor');
    return data;
  }

  /* ----- the engine -----
     S is this device's link: the key and what derives from it, the last change number seen on the
     server (seq), and for each document the server version it holds (ver) and the edit time of the
     copy that matches it (sent). A document whose edit time differs from sent has changes to send. */
  let S = M.get('prefs').sync || null;
  if (S) ['ver', 'sent', 'gone'].forEach(f => { if (!S[f] || typeof S[f] !== 'object') S[f] = {}; });
  let running = false, again = false, timer = 0, last = 'ok', hold = 0, watch = 0;
  const keep = () => M.save('prefs');
  const fresh = (key, d) => ({ key, id: d.id, token: d.token, k: d.k, seq: 0, ver: {}, sent: {}, gone: {}, at: 0 });
  const names = () => M.keys().filter(n => DOC.test(n));
  const dirty = s => names().some(n => { const d = M.stored(n); return d && d._t && d._t !== s.sent[n]; }) || Object.keys(s.gone).length > 0;
  /* Someone is typing or has a sheet open: what arrives waits, so it never lands under their hands. */
  const mid = () => { if (M.sheet.isOpen()) return true; const a = document.activeElement; return !!(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)); };

  /* Redraws the screen with what arrived. If a sheet is open, as soon as it closes. */
  function show() {
    if (!M.sheet.isOpen()) { M.emit(true); return; }
    if (!watch) watch = setInterval(() => { if (!M.sheet.isOpen()) { clearInterval(watch); watch = 0; M.emit(true); } }, 250);
  }

  async function changes(s) {
    const put = [];
    for (const name of names()) {
      const d = M.stored(name);
      if (!d || !d._t || d._t === s.sent[name]) continue;
      put.push({ name, t: d._t, base: s.ver[name] || 0, data: await seal(s, name, d) });
    }
    Object.keys(s.gone).forEach(name => {
      if (M.stored(name)) delete s.gone[name];
      else put.push({ name, t: s.gone[name], base: s.ver[name] || 0, data: null });
    });
    return put;
  }
  function batches(put) {
    const out = [[]];
    let size = 0;
    put.forEach(p => {
      const n = p.data ? p.data.length : 0, cur = out[out.length - 1];
      if (cur.length && (size + n > 600000 || cur.length >= 30)) { out.push([p]); size = n; } else { cur.push(p); size += n; }
    });
    return out;
  }
  /* Takes the server's answer: what it kept of ours, and what changed elsewhere. Returns true when
     what arrived has to wait for a quiet moment (the change number is then left where it was). */
  async function absorb(s, res, batch, force) {
    const mine = {};
    batch.forEach(p => { mine[p.name] = p; });
    (res.guardados || []).forEach(g => {
      const p = mine[g.name];
      if (!p) return;
      s.ver[g.name] = g.v;
      if (p.data === null) { delete s.sent[g.name]; delete s.gone[g.name]; } else s.sent[g.name] = p.t;
    });
    const incoming = (res.docs || []).filter(d => s.ver[d.name] !== d.v);
    if (incoming.length && !force && mid()) { keep(); return true; }
    let changed = false;
    for (const d of incoming) {
      const cur = M.stored(d.name);
      s.ver[d.name] = d.v;
      if (cur && cur._t && cur._t !== s.sent[d.name] && cur._t > d.t) continue;   /* edited here later: ours goes up next */
      if (d.data === null) { M.forget(d.name); delete s.sent[d.name]; delete s.gone[d.name]; changed = true; continue; }
      let doc = null;
      try { doc = await unseal(s, d.name, d.data); } catch (e) { /* unreadable: left alone */ }
      if (doc && M.adopt(d.name, doc)) { s.sent[d.name] = doc._t; changed = true; }
    }
    s.seq = res.seq; s.at = Date.now();
    keep();
    if (changed) show();
    return false;
  }
  function plan(ms) { clearTimeout(timer); timer = setTimeout(() => run(), ms); }
  async function run(force) {
    const s = S;
    if (!s || !can || s.dead || (!force && Date.now() < hold)) return;
    if (running) { again = true; return; }
    running = true;
    let waiting = false;
    try {
      for (const batch of batches(await changes(s))) {
        const res = await post({ id: s.id, token: s.token, since: s.seq, put: batch });
        if (S !== s) return;
        waiting = (await absorb(s, res, batch, force)) || waiting;
      }
      last = 'ok';
    } catch (e) {
      if (S !== s) return;
      last = e.code || 'servidor';
      if (last === 'no-existe' || last === 'clave') { s.dead = last; keep(); }
      if (last === 'bloqueado' || last === 'despacio') hold = Date.now() + 120000;
    } finally {
      running = false;
      paint();
      if (S === s && again) { again = false; plan(1500); } else if (S === s && waiting) plan(8000);
    }
  }

  async function create(code) {
    const key = newKey(), s = fresh(key, await derive(key));
    const first = batches(await changes(s))[0];
    const res = await post({ id: s.id, token: s.token, since: 0, put: first, crear: code });
    M.get('prefs').sync = s; S = s; last = 'ok';
    await absorb(s, res, first, true);
    run(true);
  }
  /* A device joins a key that already exists: it ends up with what the key holds. What this
     device had is replaced, unless the key is still empty; then this device fills it. */
  async function link(text) {
    const key = clean(text);
    if (!key) throw err('forma-clave');
    const s = fresh(key, await derive(key));
    const res = await post({ id: s.id, token: s.token, since: 0, put: [] });
    const live = [];
    for (const d of res.docs || []) {
      if (d.data === null) continue;
      try { live.push([d, await unseal(s, d.name, d.data)]); } catch (e) { throw err('ilegible'); }
    }
    if (live.length) names().forEach(n => { if (!live.some(x => x[0].name === n)) M.forget(n); });
    live.forEach(x => { if (M.adopt(x[0].name, x[1])) s.sent[x[0].name] = x[1]._t; });
    (res.docs || []).forEach(d => { s.ver[d.name] = d.v; });
    s.seq = res.seq; s.at = Date.now();
    M.get('prefs').sync = s; S = s; last = 'ok';
    keep();
    run(true);
  }
  function unlink() { delete M.get('prefs').sync; S = null; last = 'ok'; keep(); paint(); }

  /* ----- starting over for someone else: example goals, week and habits ----- */
  function example() {
    const now = Date.now(), D = M.DEFAULTS;
    const c = M.clone(D.config), w = M.clone(D.week);
    c.name = '';
    [['Ganar clientes', 24, 'clientes nuevos', 'Carta', 'Responder mensajes'], ['Hacer crecer mis ingresos', 25, '% sobre 2026', 'Vitrina', 'Publicaciones y difusión'],
      ['Terminar proyectos', 12, 'proyectos entregados', 'Tinta', 'Dejar cada entrega lista'], ['Aprender', 12, 'cursos, uno al mes', 'Aula', 'Buscar cursos y agendar clases']
    ].forEach((x, i) => Object.assign(c.work[i], { title: x[0], target: x[1], unit: x[2], agent: x[3], role: x[4] }));
    const T = { 'Escribir capítulo': 'Trabajo de fondo', 'Escribir': 'Trabajo de fondo', 'Corregir capítulo': 'Revisar una entrega', 'Corregir capítulos': 'Revisar entregas', 'Sinopsis y ficha': 'Preparar una entrega',
      'Subir capítulos': 'Entregar', 'Portada y ficha': 'Detalles finales', 'Post del lunes': 'Publicación del lunes', 'Historias del libro': 'Historias', 'Adelanto del libro': 'Adelanto', 'Reel del libro': 'Video corto' };
    w.blocks.forEach(b => { if (T[b.t]) b.t = T[b.t]; });
    [['config', c], ['week', w], ['habits', M.clone(D.habits)], ['progress', M.clone(D.progress)]].forEach(x => { x[1]._t = now; M.adopt(x[0], x[1]); });
  }

  /* ----- the block inside "Tus datos" ----- */
  let box = null, mode = 'home', busy = false, flash = '';
  const SAY = {
    codigo: 'Ese código no es. Revísalo e intenta de nuevo.', 'sin-codigo': 'Todavía no hay código de la familia en el servidor.',
    bloqueado: 'Demasiados intentos. Espera unos minutos.', despacio: 'Demasiados intentos. Espera unos minutos.',
    lleno: 'No queda espacio en el servidor. Avísale a quien lo administra.', red: 'No pude conectar con el servidor. Revisa tu conexión.',
    'no-existe': 'No encontré esa clave. Revisa que esté bien escrita.', 'forma-clave': 'La clave tiene 12 letras y números, como ABCD-2345-WXYZ.',
    ilegible: 'No pude leer los datos de esa clave.'
  };
  const say = code => SAY[code] || 'Algo falló. Intenta de nuevo en un rato.';
  function when(t) {
    const m = Math.round((Date.now() - t) / 60000), d = new Date(t);
    return m < 1 ? 'hace un momento' : m < 60 ? 'hace ' + m + ' min' : 'el ' + M.fecha(d) + ' a las ' + M.hora(d.getHours() + d.getMinutes() / 60);
  }
  function state() {
    if (!S) return 'off';
    if (S.dead) return 'dead';
    if (last !== 'ok') return last === 'red' ? 'red' : 'error';
    return dirty(S) ? 'pend' : 'ok';
  }
  function line() {
    const st = state();
    if (st === 'off') return '';
    if (st === 'dead') return 'Esta clave ya no existe en el servidor. Tus datos siguen en este equipo.';
    if (st === 'red') return 'Sin conexión con el servidor. Lo que anotes se envía cuando vuelva.';
    if (st === 'error') return last === 'lleno' ? say('lleno') : last === 'bloqueado' || last === 'despacio' ? 'El servidor pidió esperar unos minutos.' : 'No pude sincronizar ahora. Se intenta de nuevo solo.';
    if (st === 'pend') return running ? 'Enviando tus cambios…' : 'Hay cambios por enviar.';
    return S.at ? 'Al día. Última sincronización ' + when(S.at) + '.' : 'Vinculado.';
  }
  function paint() {
    const btn = $('#btn-backup');
    if (btn) { if (S) btn.dataset.sync = state(); else delete btn.dataset.sync; }
    const out = box && box.isConnected && $('#sy-state', box);
    if (out) out.textContent = line();
  }
  function html() {
    const head = '<h3>En todos tus equipos</h3>', acts = a => '<div class="bk-acts">' + a + '</div>', back = '<button type="button" class="ghost-btn" data-sy="home">Volver</button>';
    const msg = '<div class="bk-msg" id="sy-msg" role="status" aria-live="polite">' + esc(flash) + '</div>';
    if (!can) return head + '<p class="note">Este navegador no puede sincronizar. Usa el respaldo para llevar tus datos a otro equipo.</p>';
    if (S) {
      return head + '<p class="sy-lab">Tu clave</p><div class="sy-row"><output class="sy-key" id="sy-out">' + esc(pretty(S.key)) + '</output><button type="button" class="ghost-btn" data-sy="copiar">Copiar</button></div>' +
        '<p class="note">Escríbela una vez en tu otro equipo: «Mis datos» y luego «Ya tengo una clave». Guárdala bien: quien la tenga puede ver y cambiar tu plan.</p>' +
        '<p class="sy-state" id="sy-state" role="status">' + esc(line()) + '</p>' +
        (mode === 'soltar'
          ? '<p class="note">Tus datos se quedan en este equipo, pero dejan de actualizarse con los demás.</p>' + acts('<button type="button" class="ghost-btn warn" data-sy="soltar-ok">Sí, dejar de sincronizar</button>' + back)
          : acts((S.dead ? '' : '<button type="button" class="ghost-btn" data-sy="ahora">Sincronizar ahora</button>') + '<button type="button" class="link" data-sy="soltar">Dejar de sincronizar aquí</button>')) + msg;
    }
    if (mode === 'crear') {
      return head + '<div class="fld"><label for="sy-code">Código de la familia</label><input class="in" id="sy-code" type="password" autocomplete="off" maxlength="80"></div>' +
        '<p class="note">Lo tiene quien instaló esta página. Se pide solo para crear una clave nueva.</p>' + acts('<button type="button" class="cta" data-sy="crear-ok">Crear mi clave</button>' + back) + msg;
    }
    if (mode === 'tengo') {
      return head + '<div class="fld"><label for="sy-key">Tu clave</label><input class="in sy-in" id="sy-key" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" maxlength="20" placeholder="ABCD-2345-WXYZ"></div>' +
        '<p class="note">' + (names().some(n => (M.stored(n) || {})._t) ? 'Lo que anotaste en este equipo se reemplaza por lo que hay en tu clave.' : 'La encuentras en tu otro equipo, en «Mis datos».') + '</p>' +
        acts('<button type="button" class="cta" data-sy="tengo-ok">Vincular este equipo</button>' + back) + msg;
    }
    if (mode === 'ejemplo') {
      return head + '<p>Cambia las metas, la semana y los hábitos de este equipo por unos de ejemplo, para que otra persona ponga los suyos. Lo ya anotado en cada día no se toca.</p>' +
        acts('<button type="button" class="ghost-btn warn" data-sy="ejemplo-ok">Poner metas de ejemplo</button>' + back) + msg;
    }
    return head + '<p>Para ver lo mismo en tu teléfono y en tu computador, crea una clave y escríbela una vez en cada equipo.</p>' +
      acts('<button type="button" class="cta" data-sy="crear">Crear mi clave</button><button type="button" class="ghost-btn" data-sy="tengo">Ya tengo una clave</button>') +
      '<button type="button" class="link sy-other" data-sy="ejemplo">¿Es para otra persona? Empezar con metas de ejemplo</button>' + msg;
  }
  function draw() {
    if (!box || !box.isConnected) return;
    box.innerHTML = html();
    flash = '';
    const first = $('input', box);
    if (first) first.focus();
  }
  const tell = text => { const m = box && $('#sy-msg', box); if (m) m.textContent = text; };
  const reopen = text => { flash = text || ''; mode = 'home'; M.backup.open(); };
  async function act(what) {
    if (busy) return;
    if (what === 'home' || what === 'crear' || what === 'tengo' || what === 'ejemplo' || what === 'soltar') { mode = what; draw(); return; }
    if (what === 'copiar') {
      try { await navigator.clipboard.writeText(pretty(S.key)); tell('Copiada.'); } catch (e) { tell('No pude copiarla: anótala a mano.'); }
      return;
    }
    if (what === 'ahora') { hold = 0; tell(''); await run(true); return; }
    if (what === 'soltar-ok') { unlink(); reopen('Este equipo dejó de sincronizar. Tus datos siguen aquí.'); return; }
    if (what === 'ejemplo-ok') { example(); M.sheet.close(); M.emit(true); M.editPlan(); return; }
    if (what === 'crear-ok') {
      const code = ($('#sy-code', box).value || '').trim();
      if (!code) { tell('Escribe el código de la familia.'); return; }
      busy = true; tell('Creando tu clave…');
      try { await create(code); busy = false; reopen('Listo. Anota tu clave en un lugar seguro.'); }
      catch (e) { busy = false; tell(say(e.code)); }
      return;
    }
    if (what === 'tengo-ok') {
      busy = true; tell('Buscando tu clave…');
      try {
        await link($('#sy-key', box).value);
        busy = false;
        M.sheet.close(); M.emit(true);          /* the screen behind shows what just arrived */
        reopen('Listo: este equipo ya muestra lo de tu clave.');
      } catch (e) { busy = false; tell(say(e.code)); }
    }
  }
  function mount(el) {
    box = el;
    mode = 'home';
    el.addEventListener('click', e => { const b = e.target.closest('[data-sy]'); if (b) act(b.dataset.sy); });
    draw();
  }
  /* Enter inside the sheet does what the visible form is for. */
  function enter() { if (mode === 'crear' && !S) act('crear-ok'); else if (mode === 'tengo' && !S) act('tengo-ok'); }

  M.sync = {
    mount, enter, paint, state,
    linked: () => !!S,
    /* A restored backup left these documents out: the other devices have to drop them too. */
    dropped(list, t) { if (!S) return; list.forEach(n => { if (DOC.test(n)) S.gone[n] = t; }); keep(); }
  };

  if (can) {
    M.onSave(k => { if (S && DOC.test(k)) { paint(); plan(1200); } });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') run(); });
    window.addEventListener('online', () => run());
    setInterval(() => { if (document.visibilityState === 'visible') run(); }, 30000);
    setTimeout(() => { paint(); run(); }, 600);
  }
})(window.M27);
