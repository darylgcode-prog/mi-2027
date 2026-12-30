'use strict';
/* Mi 2027: dates, saved data and small helpers shared by every screen. */
window.M27 = (function () {
  const YEAR = 2027;
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const MES3 = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
  const DIAS_L = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const clone = o => JSON.parse(JSON.stringify(o));
  const pad2 = n => String(n).padStart(2, '0');
  const ymd = d => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isNight = () => document.documentElement.getAttribute('data-sky') === 'night';

  /* ----- the year ----- */
  const Y0 = new Date(YEAR, 0, 1), Y1 = new Date(YEAR + 1, 0, 1);
  const DAYS = Math.round((Y1 - Y0) / 864e5);
  const dateAt = t => new Date(YEAR, 0, 1 + Math.round(clamp(t, 0, 1) * (DAYS - 1)));
  const tOf = d => clamp(Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - Y0) / 864e5) / (DAYS - 1), 0, 1);
  const yearState = now => (now < Y0 ? 'antes' : now >= Y1 ? 'despues' : 'durante');
  const fecha = d => d.getDate() + ' de ' + MESES[d.getMonth()];
  const hora = h => { const hh = Math.floor(h), mm = Math.round((h - hh) * 60); return ((hh + 11) % 12 + 1) + ':' + pad2(mm) + (hh < 12 ? ' a. m.' : ' p. m.'); };

  /* What the plan says each goal should read on the date at t (0 = 1 Jan, 1 = 31 Dec). */
  function planValue(g, t) {
    const T = Number(g.target) || 0;
    if (g.kind === 'bars') return Math.min(T, Math.floor(t * T + 1e-6));
    if (g.kind === 'books') return Math.min(T, Math.floor(t * T + 0.2));
    if (g.kind === 'window') { const d = dateAt(t); return (g.dates || []).filter(s => s && new Date(s + 'T00:00') <= d).length; }
    return Math.round(T * t);
  }
  const figure = (g, v) => (g.kind === 'line' ? '+' + v + ' %' : String(v));
  const unitOf = g => (g.kind === 'line' ? String(g.unit || '').replace(/^%\s*/, '') : g.unit || '');

  /* ----- starting content: the plan from the interview, and an example week and wheel -----
     PLAN marks which plan the saved goals, week, habits and progress belong to: data saved
     under an earlier plan is left aside, because its ids meant other goals. */
  const PLAN = 2;
  const DEFAULTS = {
    config: {
      plan: PLAN, name: '', custom: true,
      work: [
        { id: 'w1', kind: 'stairs', icon: 'bubble', title: 'Vender mis libros', target: 24, unit: 'libros vendidos (19 en 2026)', agent: 'Carta', role: 'Responder mensajes' },
        { id: 'w2', kind: 'line', icon: 'horn', title: 'Ganar lectores', target: 25, unit: '% en bibliotecas, sobre 2026', agent: 'Vitrina', role: 'Publicaciones para promocionar' },
        { id: 'w3', kind: 'grid', icon: 'drop', title: 'Publicar', target: 30, unit: 'libros: 24 digitales y 6 físicos', agent: 'Tinta', role: 'Dejar cada libro listo para subir' },
        { id: 'w4', kind: 'bars', icon: 'folder', title: 'Tomar cursos', target: 12, unit: 'cursos, uno al mes', agent: 'Aula', role: 'Buscar cursos y agendar clases' }
      ],
      /* Helpers that carry something outside the four work goals. */
      extra: [
        { id: 'x1', icon: 'pot', agent: 'Sazón', role: 'Menú y lista de compras' }
      ],
      life: [
        { id: 'l1', kind: 'sunset', title: 'Cerrar a las seis', target: 220, unit: 'tardes' },
        { id: 'l2', kind: 'books', title: 'Leer', target: 12, unit: 'libros' },
        { id: 'l3', kind: 'dots', title: 'Ir al gimnasio', target: 156, unit: 'sesiones' },
        { id: 'l4', kind: 'heart', title: 'Tiempo en familia', target: 52, unit: 'planes en familia' }
      ]
    },
    progress: { plan: PLAN, v: {} },
    week: {
      plan: PLAN, delegated: false,
      blocks: [
        [0, 8, 1, 'Responder mensajes', 'w1'], [0, 9, 2.5, 'Escribir capítulo', 'yo'], [0, 11.5, 1, 'Menú de la semana', 'x1'], [0, 12.5, 1, 'Cocinar', 'yo'], [0, 14, 2, 'Escribir capítulo', 'yo'], [0, 16, 1, 'Post del lunes', 'w2'], [0, 17, 1, 'Corregir capítulo', 'w3'], [0, 19, 1, 'Gimnasio', 'vida'],
        [1, 8, 1, 'Mensajes', 'w1'], [1, 9, 3, 'Escribir', 'yo'], [1, 12, 1, 'Lista de compras', 'x1'], [1, 13, 1, 'Cocinar', 'yo'], [1, 14.5, 1.5, 'Sinopsis y ficha', 'w3'], [1, 16, 1, 'Clase del curso', 'yo'], [1, 17, 1, 'Historias del libro', 'w2'], [1, 18.5, 1.5, 'Tarde en familia', 'vida'],
        [2, 8, 1, 'Mensajes', 'w1'], [2, 9, 3, 'Escribir', 'yo'], [2, 12.5, 1, 'Cocinar', 'yo'], [2, 14, 1.5, 'Corregir capítulos', 'w3'], [2, 15.5, 1.5, 'Escribir', 'yo'], [2, 17, 1, 'Adelanto del libro', 'w2'], [2, 19, 1, 'Gimnasio', 'vida'],
        [3, 8, 1, 'Mensajes', 'w1'], [3, 9, 2.5, 'Escribir', 'yo'], [3, 11.5, 1, 'Curso del mes', 'w4'], [3, 12.5, 1, 'Cocinar', 'yo'], [3, 14, 2, 'Subir capítulos', 'w3'], [3, 16, 1, 'Comentarios', 'w1'], [3, 17, 1, 'Reel del libro', 'w2'], [3, 19.5, 1.5, 'Leer', 'vida'],
        [4, 8, 1, 'Mensajes', 'w1'], [4, 9, 3, 'Escribir', 'yo'], [4, 12.5, 1, 'Cocinar', 'yo'], [4, 14, 1, 'Clase del curso', 'yo'], [4, 15, 1.5, 'Programar publicaciones', 'w2'], [4, 16.5, 1.5, 'Portada y ficha', 'w3'], [4, 19, 1, 'Gimnasio', 'vida'],
        [5, 10, 2, 'Feria y compras', 'vida'], [5, 16, 3, 'Paseo en familia', 'vida'],
        [6, 10, 1.5, 'Desayuno en familia', 'vida'], [6, 18, 1, 'Recetas de la semana', 'x1']
      ].map((b, i) => ({ id: 'b' + i, d: b[0], s: b[1], h: b[2], t: b[3], a: b[4] }))
    },
    life: { scores: { cuerpo: 6, mente: 7, familia: 8, pareja: 7, amigos: 8, trabajo: 8, dinero: 5, descanso: 6 } },
    habits: { plan: PLAN, list: ['Pausa activa de 10 minutos, en la mañana', 'Pausa activa de 10 minutos, en la tarde', 'Tomar mis 8 vasos de agua', 'Hacer ejercicio'].map((t, i) => ({ id: 'h' + i, t })) },
    prefs: { sky: null, foco: null }
  };
  const AREAS = [
    ['cuerpo', 'Cuerpo', '#5aa2ff'], ['mente', 'Mente', '#6f86ff'], ['familia', 'Familia', '#9a7bff'], ['pareja', 'Pareja', '#d27bf5'],
    ['amigos', 'Amigos', '#ff5f7c'], ['trabajo', 'Trabajo', '#ff7a3d'], ['dinero', 'Dinero', '#ffa726'], ['descanso', 'Descanso', '#ffcf4d']
  ];
  const TONE = { w1: '#ff6a4d', w2: '#ffb224', w3: '#a78bfa', w4: '#5aa2ff', x1: '#2fbf8a', l1: '#ff9f43', l2: '#ff6b8b', l3: '#ff7a3d', l4: '#ff5f8f' };
  /* Everyone who can carry a block: the agent of each work goal, then the extra helpers. */
  const agents = cfg => cfg.work.concat(cfg.extra || []);

  /* ----- saved data: this browser first, the person's account when the page has one ----- */
  const LS = 'mi2027:';
  const LOCAL_ONLY = { prefs: 1 };
  const mem = {};
  const subs = [], savers = [];
  let sync = 'local';

  function lsGet(k) { try { const s = localStorage.getItem(LS + k); return s ? JSON.parse(s) : null; } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(LS + k, JSON.stringify(v)); } catch (e) { /* storage may be off */ } }
  function lsKeys() {
    const out = [];
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf(LS) === 0) out.push(k.slice(LS.length)); } } catch (e) { /* none */ }
    return out;
  }
  function defaultFor(k) { return k.indexOf('d-') === 0 ? { days: {} } : clone(DEFAULTS[k] || {}); }
  function sound(k, d) {
    if (!d || typeof d !== 'object') return false;
    if (k === 'config') return d.plan === PLAN && Array.isArray(d.work) && d.work.length === 4 && Array.isArray(d.life) && d.life.length === 4;
    if (k === 'week') return d.plan === PLAN && Array.isArray(d.blocks);
    if (k === 'life') return !!d.scores;
    if (k === 'habits') return d.plan === PLAN && Array.isArray(d.list);
    if (k === 'progress') return d.plan === PLAN && !!d.v;
    if (k.indexOf('d-') === 0) return !!d.days;
    return true;
  }
  function get(k) {
    if (!mem[k]) { const l = lsGet(k); mem[k] = sound(k, l) ? l : defaultFor(k); }
    return mem[k];
  }
  function save(k) {
    const d = get(k);
    d._t = Date.now();
    lsSet(k, d);
    if (!LOCAL_ONLY[k]) { queue(k); savers.forEach(fn => { try { fn(k); } catch (e) { /* keep going */ } }); }
  }
  function reset(k) { mem[k] = defaultFor(k); save(k); }
  /* Data that arrives from another device takes its place here without counting as edited here.
     The object the screens already hold is refilled, so nothing keeps pointing at an old copy. */
  function refill(k, d) {
    const cur = mem[k];
    if (cur) { Object.keys(cur).forEach(p => { delete cur[p]; }); Object.assign(cur, d); } else mem[k] = d;
  }
  function adopt(k, d) {
    if (LOCAL_ONLY[k] || !sound(k, d)) return false;
    refill(k, d);
    lsSet(k, mem[k]);
    return true;
  }
  /* Back to the starting content, as if it had never been saved in this browser. */
  function forget(k) {
    if (mem[k]) refill(k, defaultFor(k));
    try { localStorage.removeItem(LS + k); } catch (e) { /* storage may be off */ }
  }
  const edited = k => !!get(k)._t;
  const monthKey = ds => 'd-' + ds.slice(0, 7);
  const peekDay = ds => get(monthKey(ds)).days[ds.slice(8)] || null;
  function day(ds) { const m = get(monthKey(ds)); return m.days[ds.slice(8)] || (m.days[ds.slice(8)] = {}); }
  const saveDay = ds => save(monthKey(ds));
  const onChange = fn => subs.push(fn);
  const emit = changed => subs.forEach(fn => { try { fn(!!changed); } catch (e) { /* keep going */ } });

  let col = null, ready = false, timer = 0;
  const pend = new Set(), busy = new Set(), tries = {};
  function queue(k) { if (!ready) return; pend.add(k); clearTimeout(timer); timer = setTimeout(flush, 900); }
  async function flush() {
    for (const k of Array.from(pend)) {
      if (busy.has(k)) continue;
      pend.delete(k); busy.add(k);
      try { await col.doc(k).set(clone(mem[k])); tries[k] = 0; }
      catch (e) {
        const code = e && e.code;
        if (code === 'unavailable') { tries[k] = (tries[k] || 0) + 1; if (tries[k] <= 1) pend.add(k); }
        else { ready = false; sync = 'local'; emit(); }
      }
      finally { busy.delete(k); }
    }
    if (ready && pend.size) { clearTimeout(timer); timer = setTimeout(flush, 1200 + Math.random() * 800); }
  }
  async function connect() {
    const c = window.claude;
    if (!c || typeof c.use !== 'function') return;
    let db, user, id = null, snap, ref;
    try { [db, user] = await Promise.all([c.use('db'), c.use('user')]); } catch (e) { return; }
    if (!db || !user) return;
    try { id = await user.id(); } catch (e) { /* no private space this visit */ }
    if (!id) return;
    try {
      ref = db.collection('data/users/' + id);
      snap = await Promise.race([ref.get(), new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 10000))]);
    } catch (e) { return; }
    const seen = {};
    let changed = false;
    snap.docs.forEach(d => {
      const r = d.data();
      if (!r || !sound(d.id, r)) return;
      seen[d.id] = r._t || 0;
      const l = lsGet(d.id);
      if (!l || (r._t || 0) > (l._t || 0)) { mem[d.id] = clone(r); lsSet(d.id, mem[d.id]); changed = true; }
    });
    col = ref; ready = true; sync = 'cuenta';
    /* Send what was edited here and the account has not seen. Never the untouched examples,
       and never on the word of a cached answer. */
    if (!(snap.metadata && snap.metadata.fromCache)) {
      lsKeys().forEach(k => {
        if (LOCAL_ONLY[k]) return;
        const l = lsGet(k);
        if (l && l._t && sound(k, l) && l._t > (seen[k] || 0)) { if (!mem[k]) mem[k] = l; queue(k); }
      });
    }
    emit(changed);
  }

  /* ----- asking Claude: resolves to null where the page cannot ----- */
  let asking = null;
  function sample(ms) {
    const c = window.claude;
    if (!c || typeof c.use !== 'function') return Promise.resolve(null);
    if (!asking) asking = Promise.resolve().then(() => c.use('sample')).catch(() => null);
    return Promise.race([asking, new Promise(ok => setTimeout(() => ok(null), ms || 2500))]);
  }

  /* ----- confetti ----- */
  function confetti(x, y) {
    if (reduced()) return;
    const cv = $('#confetti'), ctx = cv.getContext('2d'), dpr = window.devicePixelRatio || 1;
    cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
    const cols = ['#ffcf4d', '#ff7a3d', '#ff5f7c', '#a78bfa', '#5aa2ff', '#ffffff'];
    const ps = Array.from({ length: 90 }, () => {
      const a = Math.random() * Math.PI * 2, s = 3 + Math.random() * 8;
      return { x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 5, r: 3 + Math.random() * 4, c: cols[(Math.random() * cols.length) | 0], rot: Math.random() * 6, life: 1 };
    });
    let last = performance.now();
    (function tick(now) {
      const dt = Math.min(32, now - last) / 16; last = now;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      let alive = false;
      ps.forEach(p => {
        p.vy += 0.28 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += 0.2 * dt; p.life -= 0.011 * dt;
        if (p.life <= 0) return;
        alive = true;
        ctx.save(); ctx.globalAlpha = clamp(p.life * 1.6, 0, 1); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.fillStyle = p.c; ctx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); ctx.restore();
      });
      if (alive) requestAnimationFrame(tick); else ctx.clearRect(0, 0, innerWidth, innerHeight);
    })(last);
  }

  return {
    YEAR, MESES, MES3, DIAS, DIAS_L, AREAS, TONE, DEFAULTS, DAYS,
    $, $$, esc, clamp, clone, pad2, ymd, reduced, isNight,
    dateAt, tOf, yearState, fecha, hora, planValue, figure, unitOf, agents,
    get, save, reset, edited, day, peekDay, saveDay, onChange, emit, connect, confetti, sample,
    adopt, forget, stored: lsGet, keys: lsKeys, onSave: fn => savers.push(fn),
    syncState: () => sync,
    views: {}
  };
})();
