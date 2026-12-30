'use strict';
/* Hoy: the day's short list, a line to tell it what you did, water, sleep, movement, focus, habits and the sky. */
(function (M) {
  const { $, $$, esc, clamp } = M;
  const MOVE_GOAL = 30, WATER_GOAL = 8, PAGES_GOAL = 20, FOCUS_MIN = 25, SLEEP = [7, 9];
  const MOODS = [['sol', 'Soleado'], ['nubes', 'Nublado'], ['lluvia', 'Lluvia'], ['tormenta', 'Tormenta']];
  const WHO_INK = { w1: '#cf3a18', w2: '#a85a05', w3: '#6a3fd0', w4: '#1d5fd0', x1: '#0f7a55', yo: '#a85a05' };
  /* Words that point to each helper when the page cannot ask Claude. Checked in order. */
  const KEYS = {
    w1: /mensaje|respond|contest|whats|correo|mail|comentario|inbox|chat/i,
    w2: /post|promo|reel|historia|instagram|tiktok|facebook|anuncio|video|redes|adelanto|difund/i,
    w3: /cap[ií]tulo|correg|revis|sinopsis|portada|ficha|subir|manuscrito|maquet|public/i,
    w4: /curso|clase|taller|lecci[oó]n|inscrib|certific/i,
    x1: /men[uú]|receta|lista de (las )?compras|qu[eé] (cocinar|comer)|almuerzos? de la semana/i
  };
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const plain = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const num = n => n.toLocaleString('es', { maximumFractionDigits: 2 });
  const uid = () => 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  const CLOUD = 'M30 50a18 18 0 0 1 2-36 24 24 0 0 1 45-4 20 20 0 0 1 13 40z';
  const cloud = (l, t, w, o) => '<svg class="cl" viewBox="0 0 120 56" style="left:' + l + '%;top:' + t + '%;width:' + w + '%;opacity:' + o + '"><path d="' + CLOUD + '"/></svg>';
  const ARROW = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M2.5 8h10M8.5 4l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const X = '<svg viewBox="0 0 16 16" width="11" height="11" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
  const coach = (k, label) => M.coachChip(k, label);
  const MEDAL = {
    agua: '<path d="M8 1.8c2.6 3 4 5.2 4 7.2a4 4 0 0 1-8 0c0-2 1.4-4.2 4-7.2z" fill="currentColor"/>',
    mover: '<path d="M9.5 1L3.5 9h3.8L6.5 15l6-8H8.7z" fill="currentColor"/>',
    dormir: '<path d="M12.5 10.2A5.5 5.5 0 0 1 5.8 3.5a5.500 5.5 0 1 0 6.7 6.7z" fill="currentColor"/>',
    hab: '<path d="M3 8.5l3.200 3.200L13 4.800" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'
  };

  /* ----- sorting a brain dump: Claude when the page has it, word lists when it does not ----- */
  function guess(text, cfg) {
    const g = M.agents(cfg).find(w => KEYS[w.id] && KEYS[w.id].test(text));
    const p = plain(text);
    return { a: g ? g.id : 'yo', dia: M.DIAS_L.find(d => p.indexOf(plain(d)) >= 0) || '' };
  }
  async function sortLines(lines, cfg) {
    const local = lines.map(t => guess(t, cfg));
    const sample = await M.sample();
    if (!sample || typeof sample.json !== 'function') return local;
    const team = M.agents(cfg), ids = team.map(g => g.id).concat('yo');
    const prompt = 'Ordena los pendientes de una persona. Cada pendiente va a uno de sus ayudantes o se queda con la persona.\n' +
      'Ayudantes:\n' + team.map(g => g.id + ': ' + g.agent + ', se encarga de ' + g.role + (g.title ? ' (meta: ' + g.title + ')' : '')).join('\n') + '\n' +
      'yo: solo la persona puede hacerlo (escribir sus libros, cocinar, ir a comprar, vida personal, familia, salud, decisiones que no se delegan).\n' +
      'Responde solo JSON: un arreglo con un objeto por pendiente, en el mismo orden, con la forma {"a":"' + ids.join('|') + '","dia":""}. ' +
      '"dia" es el día de la semana en minúsculas si el pendiente lo nombra, o cadena vacía.\n' +
      'Pendientes:\n' + lines.map((l, i) => (i + 1) + '. ' + l).join('\n');
    try {
      const out = await sample.json(prompt, { modelTier: 'quick' });
      if (Array.isArray(out) && out.length === lines.length) {
        return out.map((o, i) => ({ a: o && ids.indexOf(o.a) >= 0 ? o.a : local[i].a, dia: o && M.DIAS_L.indexOf(o.dia) >= 0 ? o.dia : local[i].dia }));
      }
    } catch (e) { /* keep the local guess */ }
    return local;
  }

  /* ----- "cuéntame tu día": turn a sentence into entries ----- */
  const NUMS = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, media: 0.5, medio: 0.5 };
  const N = '(\\d+(?:[.,]\\d+)?|un|una|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|media|medio)';
  const toN = s => (s in NUMS ? NUMS[s] : Number(String(s).replace(',', '.')) || 0);
  function parseLocal(text) {
    const out = { w: 0, m: 0, s: null, p: 0, mood: '', todo: [] };
    plain(text).split(/[,;.\n]+|\s+y\s+/).forEach(c => {
      let x;
      c = c.trim();
      if (!c) return;
      if ((x = c.match(new RegExp('dorm\\w*\\s+(?:como\\s+|unas\\s+)?' + N + '\\s*(?:hs?\\b|horas?)')))) { out.s = toN(x[1]); return; }
      if ((x = c.match(new RegExp('le\\w*\\s+' + N + '\\s*pag')))) { out.p += Math.round(toN(x[1])); return; }
      if ((x = c.match(new RegExp(N + '\\s*vasos?')))) { out.w += Math.round(toN(x[1])); return; }
      if (/botella/.test(c)) { x = c.match(new RegExp(N + '\\s*botellas?')); out.w += Math.round((x ? toN(x[1]) : 1) * 2); return; }
      if ((x = c.match(new RegExp(N + '\\s*(?:l\\b|litros?)')))) { out.w += Math.round(toN(x[1]) * 4); return; }
      if (/camin|corr|entren|gym|gimnasio|bici|nad|yoga|estir|movi|ejercicio|trot|pesas|bail/.test(c)) {
        x = c.match(new RegExp(N + '\\s*(min|minutos?|hs?\\b|horas?)'));
        out.m += x ? Math.round(toN(x[1]) * (/^h/.test(x[2]) ? 60 : 1)) : 30;
        return;
      }
      if (/tormenta/.test(c)) out.mood = 'tormenta'; else if (/lluvi|llovi/.test(c)) out.mood = 'lluvia'; else if (/nubla|nubes/.test(c)) out.mood = 'nubes'; else if (/solead|\bsol\b/.test(c)) out.mood = 'sol';
    });
    return out;
  }
  async function understand(text) {
    const local = parseLocal(text);
    const sample = await M.sample();
    if (!sample || typeof sample.json !== 'function') return local;
    const prompt = 'Extrae lo que una persona cuenta de su día. Responde solo JSON con esta forma exacta: {"vasos":0,"minutos":0,"sueno":null,"paginas":0,"cielo":"","pendientes":[]}\n' +
      '- vasos: vasos de agua que dice haber tomado (una botella de medio litro son 2, un litro son 4).\n' +
      '- minutos: minutos de ejercicio o movimiento (si lo hizo y no dice cuánto, 30).\n' +
      '- sueno: horas que durmió anoche, o null.\n- paginas: páginas leídas.\n' +
      '- cielo: cómo estuvo su día, uno de "sol", "nubes", "lluvia", "tormenta", o "".\n' +
      '- pendientes: cosas por hacer que menciona, cada una {"t":"texto corto","dia":"hoy, mañana o un día de la semana","hora":"HH:MM o vacío"}.\n' +
      'No inventes nada que el texto no diga.\nTexto: ' + JSON.stringify(text);
    try {
      const o = await sample.json(prompt, { modelTier: 'quick' });
      if (o && typeof o === 'object' && !Array.isArray(o)) {
        const int = (v, max) => clamp(Math.round(Number(v) || 0), 0, max);
        return {
          w: int(o.vasos, 20), m: int(o.minutos, 300), p: int(o.paginas, 500),
          s: o.sueno == null || isNaN(Number(o.sueno)) ? null : Number(o.sueno),
          mood: ['sol', 'nubes', 'lluvia', 'tormenta'].indexOf(o.cielo) >= 0 ? o.cielo : '',
          todo: (Array.isArray(o.pendientes) ? o.pendientes : []).slice(0, 6).map(x => ({ t: String((x && x.t) || '').slice(0, 80), dia: plain(String((x && x.dia) || 'hoy')), h: /^\d{1,2}:\d{2}$/.test((x && x.hora) || '') ? ('0' + x.hora).slice(-5) : '' })).filter(x => x.t)
        };
      }
    } catch (e) { /* keep the local reading */ }
    return local;
  }

  M.views.hoy = function (root) {
    const now = new Date(), ds = M.ymd(now), todayI = (now.getDay() + 6) % 7;
    const cfg = M.get('config');
    const moveGoal = cfg.life.find(g => g.kind === 'dots') || cfg.life[2];
    const rec = () => M.peekDay(ds) || {};
    const KEYS_C = ['agua', 'dia', 'cuenta', 'dormir', 'mover', 'foco', 'dump', 'hab', 'animo'];
    const C = {};
    let selNight = 6, timer = 0;

    root.className = 'view hoy';
    root.innerHTML = KEYS_C.map(k => '<article class="card ' + k + (k === 'dormir' || k === 'animo' ? ' painted' : '') + '" id="c-' + k + '"></article>').join('');
    KEYS_C.forEach(k => { C[k] = $('#c-' + k, root); });
    $('#app').classList.add('tall');

    /* which date a spoken day means: today, tomorrow, or the next such weekday */
    function dateFor(dia) {
      const p = plain(dia || '');
      let add = 0;
      if (p === 'manana') add = 1;
      else { const i = M.DIAS_L.map(plain).indexOf(p); if (i >= 0) add = (i - todayI + 7) % 7; }
      return M.ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() + add));
    }
    function addTodo(t, h, dia) {
      const d2 = dateFor(dia), r = M.day(d2);
      (r.todo = r.todo || []).push({ id: uid(), t: t.slice(0, 80), h: h || '', d: false });
      M.saveDay(d2);
      return d2;
    }
    function addMove(n) {
      const r = M.day(ds), prog = M.get('progress');
      r.m = clamp((r.m || 0) + n, 0, 600); (r.mh = r.mh || []).push(n);
      if (!r.cnt && r.m >= MOVE_GOAL) {
        r.cnt = true; prog.v[moveGoal.id] = (Number(prog.v[moveGoal.id]) || 0) + 1; M.save('progress');
        const box = C.mover.getBoundingClientRect(); M.confetti(box.left + box.width * 0.4, box.top + box.height * 0.5);
      }
    }

    /* ----- agua ----- */
    let ticks = '', bubs = '';
    for (let i = 1; i <= WATER_GOAL; i++) ticks += '<i style="bottom:' + (i / WATER_GOAL * 100) + '%"></i>';
    for (let i = 0; i < 7; i++) bubs += '<b style="--x:' + Math.round(8 + M.rnd(i) * 80) + '%;--s:' + Math.round(5 + M.rnd(i + 9) * 9) + 'px;--d:' + (2.6 + M.rnd(i + 4) * 2.6).toFixed(1) + 's;--w:' + (M.rnd(i + 2) * 3).toFixed(1) + 's"></b>';
    C.agua.innerHTML = '<div class="head"><div><h3>Agua</h3><div class="fig"><b id="agua-n"></b><span>de ' + WATER_GOAL + '<br>vasos</span></div><p class="foot" id="agua-l"></p></div></div>' +
      '<div class="ticks" aria-hidden="true">' + ticks + '</div><i class="pour" id="agua-pour" aria-hidden="true"></i>' +
      '<div class="water" aria-hidden="true">' + bubs + '</div>' +
      '<svg class="lemon" id="agua-lemon" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="20" fill="#ffad1f"/><circle cx="22" cy="22" r="16.5" fill="#ffe99a"/>' +
      '<path d="M22 6v32M6 22h32M10.7 10.7l22.6 22.6M33.3 10.7L10.7 33.3" stroke="#ffad1f" stroke-width="1.6"/><circle cx="22" cy="22" r="2.4" fill="#ffad1f"/></svg>' +
      '<div class="btns">' + coach('agua', 'Coach de agua') + '<button type="button" class="wbtn" data-w="1">+ vaso</button><button type="button" class="wbtn" data-w="2">+ botella ½ L</button><button type="button" class="wbtn undo" id="agua-undo">Deshacer</button></div>';
    function agua() {
      const r = rec(), w = r.w || 0;
      $('#agua-n', C.agua).textContent = w;
      $('#agua-l', C.agua).textContent = num(w * 0.25) + ' de 2 L';
      C.agua.style.setProperty('--lvl', Math.min(w, WATER_GOAL) / WATER_GOAL);
      $('#agua-lemon', C.agua).style.opacity = w > 0 ? 1 : 0;
      $('#agua-undo', C.agua).hidden = !(r.wh && r.wh.length);
    }
    C.agua.addEventListener('click', e => {
      const add = e.target.closest('[data-w]'), undo = e.target.closest('#agua-undo');
      if (!add && !undo) return;
      const r = M.day(ds);
      if (add) {
        const n = Number(add.dataset.w);
        r.w = clamp((r.w || 0) + n, 0, 24); (r.wh = r.wh || []).push(n);
        const p = $('#agua-pour', C.agua); p.classList.remove('go'); void p.offsetWidth; p.classList.add('go');
      } else r.w = clamp((r.w || 0) - ((r.wh || []).pop() || 0), 0, 24);
      M.saveDay(ds); agua(); rings();
    });

    /* ----- tu día ----- */
    const dateLine = () => { const n = new Date(); return cap(M.DIAS_L[todayI]) + ' ' + M.fecha(now) + ' · ' + M.pad2(n.getHours()) + ':' + M.pad2(n.getMinutes()); };
    function dia(focus) {
      const r = rec(), key = x => x.h || '99';
      const list = (r.todo || []).slice().sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));
      const done = list.filter(x => x.d).length, wk = M.get('week');
      const fromWeek = !r.imp && wk.blocks.some(b => b.d === todayI && !(wk.delegated && /^w\d$/.test(b.a)));
      C.dia.innerHTML = '<div class="head"><div><h3>Tu día</h3><small id="dia-date">' + dateLine() + '</small></div><span class="tally">' + (list.length ? done + ' de ' + list.length + ' listo' : 'Nada anotado') + '</span></div>' +
        '<ul class="todo">' + (list.length ? list.map(it => '<li class="' + (it.d ? 'done' : '') + '" data-id="' + it.id + '"><button type="button" class="chk" aria-pressed="' + !!it.d + '" aria-label="' + esc(it.t) + '"></button>' +
          '<span class="h">' + esc(it.h || '') + '</span><span class="t">' + esc(it.t) + '</span><button type="button" class="del" aria-label="Quitar ' + esc(it.t) + '">' + X + '</button></li>').join('') : '<li class="empty">Anota aquí lo único que hoy importa.</li>') + '</ul>' +
        '<div class="add"><input class="in" id="dia-new" maxlength="80" placeholder="Algo para hoy" aria-label="Algo para hoy"><input class="in" id="dia-h" type="time" aria-label="A qué hora"><button type="button" class="ghost-btn" id="dia-add">Agregar</button></div>' +
        (fromWeek ? '<button type="button" class="link imp" id="dia-imp">Traer lo de hoy desde Mi semana</button>' : '');
      if (focus) { const el = $(focus, C.dia); if (el) el.focus(); }
    }
    function diaAdd() {
      const t = $('#dia-new', C.dia).value.trim();
      if (!t) { $('#dia-new', C.dia).focus(); return; }
      addTodo(t, $('#dia-h', C.dia).value, 'hoy');
      dia('#dia-new'); rings();
    }
    C.dia.addEventListener('click', e => {
      const li = e.target.closest('li[data-id]'), r = M.day(ds);
      if (e.target.closest('#dia-add')) { diaAdd(); return; }
      if (e.target.closest('#dia-imp')) {
        const wk = M.get('week');
        r.todo = r.todo || [];
        wk.blocks.filter(b => b.d === todayI && !(wk.delegated && /^w\d$/.test(b.a))).forEach(b => r.todo.push({ id: uid(), t: b.t, h: M.pad2(Math.floor(b.s)) + ':' + M.pad2(Math.round((b.s % 1) * 60)), d: false }));
        r.imp = true; M.saveDay(ds); dia('#dia-new'); rings();
        return;
      }
      if (!li) return;
      const it = (r.todo || []).find(x => x.id === li.dataset.id);
      if (!it) return;
      if (e.target.closest('.del')) { r.todo = r.todo.filter(x => x !== it); M.saveDay(ds); dia('#dia-new'); rings(); }
      else if (e.target.closest('.chk')) { it.d = !it.d; M.saveDay(ds); dia('li[data-id="' + it.id + '"] .chk'); rings(); }
    });
    C.dia.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.closest('.add')) { e.preventDefault(); diaAdd(); } });

    /* ----- cuéntame tu día + anillos ----- */
    C.cuenta.innerHTML = '<h3><label for="cu-text">Cuéntame tu día</label></h3><div class="tell"><input class="in" id="cu-text" maxlength="240" placeholder="Tomé 3 vasos, caminé 20 min y dormí 7 horas"><button type="button" class="cta" id="cu-go">Anotar</button></div>' +
      '<div class="chips">' + ['Tomé 2 vasos de agua', 'Me moví 30 min', 'Dormí 7 horas', 'Leí 10 páginas'].map(s => '<button type="button" data-say="' + s + '">' + s + '</button>').join('') + '</div>' +
      '<p class="note" id="cu-msg" role="status"></p><div class="rings" id="cu-rings"></div>';
    function rings() {
      const r = rec(), todo = r.todo || [], habs = M.get('habits').list, hd = r.hab || {};
      const vals = [
        ['Plan del día', todo.filter(x => x.d).length, todo.length, '#ffb224'],
        ['Agua', Math.min(r.w || 0, WATER_GOAL), WATER_GOAL, '#5aa2ff'],
        ['Hábitos', habs.filter(h => hd[h.id]).length, habs.length, '#b08bff']
      ];
      const medals = [['agua', (r.w || 0) >= WATER_GOAL, 'Agua completa'], ['mover', (r.m || 0) >= MOVE_GOAL, 'Te moviste ' + MOVE_GOAL + ' min'], ['dormir', r.s != null && r.s >= SLEEP[0] && r.s <= SLEEP[1], 'Dormiste entre ' + SLEEP[0] + ' y ' + SLEEP[1] + ' h'], ['hab', habs.length > 0 && vals[2][1] === habs.length, 'Todos los hábitos']];
      $('#cu-rings', C.cuenta).innerHTML = '<svg viewBox="0 0 120 120" aria-hidden="true">' + vals.map((v, i) => {
        const rad = 52 - i * 13, c = 2 * Math.PI * rad, f = v[2] ? clamp(v[1] / v[2], 0, 1) : 0;
        return '<circle cx="60" cy="60" r="' + rad + '" fill="none" stroke="var(--ghost)" stroke-width="9"/>' + (f > 0 ? '<circle cx="60" cy="60" r="' + rad + '" fill="none" stroke="' + v[3] + '" stroke-width="9" stroke-linecap="round" stroke-dasharray="' + (f * c) + ' ' + c + '"/>' : '');
      }).join('') + '</svg><div class="rings-side"><ul class="legend">' + vals.map(v => '<li style="--c:' + v[3] + '"><b>' + v[0] + '</b><span>' + v[1] + ' de ' + v[2] + '</span></li>').join('') + '</ul>' +
        '<div class="medals">' + medals.map(m => '<span class="medal' + (m[1] ? ' on' : '') + '" role="img" aria-label="' + m[2] + (m[1] ? ': lograda' : ': pendiente') + '" title="' + m[2] + '"><svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">' + MEDAL[m[0]] + '</svg></span>').join('') + '</div></div>';
    }
    async function tell(text) {
      const go = $('#cu-go', C.cuenta), msg = $('#cu-msg', C.cuenta), inp = $('#cu-text', C.cuenta);
      text = (text || '').trim();
      if (!text) { msg.textContent = 'Escribe qué hiciste, con tus palabras.'; inp.focus(); return; }
      go.disabled = true; msg.textContent = 'Anotando…';
      const o = await understand(text);
      if (!C.cuenta.isConnected) return;
      const r = M.day(ds), said = [];
      if (o.w > 0) { r.w = clamp((r.w || 0) + o.w, 0, 24); (r.wh = r.wh || []).push(o.w); said.push('+' + o.w + (o.w === 1 ? ' vaso' : ' vasos')); }
      if (o.m > 0) { addMove(o.m); said.push('+' + o.m + ' min'); }
      if (o.s != null) { r.s = clamp(Math.round(o.s * 2) / 2, 0, 14); said.push(num(r.s) + ' h de sueño'); }
      if (o.p > 0) { r.p = clamp((r.p || 0) + o.p, 0, 999); said.push('+' + o.p + ' páginas'); }
      if (o.mood) { r.mood = o.mood; said.push('día de ' + (MOODS.find(m => m[0] === o.mood) || ['', ''])[1].toLowerCase()); }
      M.saveDay(ds);
      (o.todo || []).forEach(x => { const d2 = addTodo(x.t, x.h, x.dia); said.push('«' + x.t + '»' + (d2 === ds ? ' para hoy' : ' para el ' + M.fecha(new Date(d2 + 'T00:00')))); });
      go.disabled = false;
      msg.textContent = said.length ? 'Anotado: ' + said.join(', ') + '.' : 'No encontré nada que anotar. Prueba con «tomé 2 vasos» o «caminé 20 min».';
      if (said.length) inp.value = '';
      agua(); mover(); dormir(); animo(); dia(); hab(); rings();
    }
    C.cuenta.addEventListener('click', e => {
      const chip = e.target.closest('[data-say]');
      if (chip) tell(chip.dataset.say); else if (e.target.closest('#cu-go')) tell($('#cu-text', C.cuenta).value);
    });
    C.cuenta.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'cu-text') { e.preventDefault(); tell(e.target.value); } });

    /* ----- dormir ----- */
    const nights = [];
    for (let i = 6; i >= 0; i--) { const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i); nights.push({ ds: M.ymd(d), lab: i === 0 ? 'Anoche' : 'DLMMJVS'[d.getDay()], full: M.fecha(d) }); }
    const sleepWord = h => (h == null ? 'Sin dato' : h < 6 ? 'Poco' : h < SLEEP[0] ? 'Justo' : h <= SLEEP[1] ? 'Bien' : 'De sobra');
    function dormir(focus) {
      const hs = nights.map(n => { const r = M.peekDay(n.ds); return r && r.s != null ? r.s : null; });
      const got = hs.filter(h => h != null), cur = hs[selNight];
      const avg = got.length ? (got.reduce((a, b) => a + b, 0) / got.length).toLocaleString('es', { maximumFractionDigits: 1 }) : '–';
      C.dormir.innerHTML = '<div class="top-row"><div><h3>Dormir</h3><div class="fig"><b>' + avg + '</b><span>horas<br>de promedio</span></div></div>' +
        '<div class="edit"><button type="button" class="round" id="sl-less" aria-label="Media hora menos">−</button><span id="sl-val">' + (cur == null ? 'Sin dato' : num(cur) + ' h') + '</span>' +
        '<button type="button" class="round" id="sl-more" aria-label="Media hora más">+</button></div></div>' +
        '<div class="tags"><span class="tag">Meta: ' + SLEEP[0] + ' a ' + SLEEP[1] + ' h</span><span class="tag">' + nights[selNight].lab + ': ' + sleepWord(cur).toLowerCase() + '</span>' + coach('sueno', 'Coach de sueño') + '</div>' +
        '<div class="moons">' + nights.map((n, i) => '<button type="button" class="moon-b" data-i="' + i + '" aria-pressed="' + (i === selNight) + '" aria-label="' + n.full + (hs[i] == null ? ', sin dato' : ', ' + num(hs[i]) + ' horas') + '">' +
          '<span>' + (hs[i] == null ? '·' : num(hs[i])) + '</span><i class="moon' + (hs[i] == null ? ' none' : '') + '" style="--f:' + (hs[i] == null ? 0 : clamp(hs[i] / 8, 0, 1)) + '"></i><small>' + n.lab + '</small></button>').join('') + '</div>';
      if (focus) { const b = $(focus, C.dormir); if (b) b.focus(); }
    }
    C.dormir.addEventListener('click', e => {
      const moon = e.target.closest('.moon-b'), less = e.target.closest('#sl-less'), more = e.target.closest('#sl-more');
      if (moon) { selNight = Number(moon.dataset.i); dormir('.moon-b[data-i="' + selNight + '"]'); return; }
      if (!less && !more) return;
      const n = nights[selNight], r = M.day(n.ds);
      r.s = r.s == null ? 7 : clamp(r.s + (more ? 0.5 : -0.5), 0, 14);
      M.saveDay(n.ds);
      dormir(more ? '#sl-more' : '#sl-less'); rings();
    });

    /* ----- moverme ----- */
    function mover(focus) {
      const r = rec(), m = r.m || 0, f = clamp(m / MOVE_GOAL, 0, 1), c = 2 * Math.PI * 52;
      let week = 0;
      for (let i = 0; i <= todayI; i++) { const x = M.peekDay(M.ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() - i))); if (x && x.cnt) week++; }
      const perWeek = Math.max(1, Math.round((Number(moveGoal.target) || 52) / 52));
      C.mover.innerHTML = '<div class="head"><div><h3>' + esc(moveGoal.title) + '</h3><small>' + week + ' de ' + perWeek + ' esta semana</small></div>' + coach('mover', 'Coach') + '</div>' +
        '<div class="row"><div class="mring"><svg viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id="mv-g" x1="0" y1="0" x2="1" y2="1">' +
        '<stop offset="0" stop-color="#ffcf4d"/><stop offset=".55" stop-color="#ff6a3d"/><stop offset="1" stop-color="#c79bff"/></linearGradient></defs>' +
        '<circle cx="60" cy="60" r="52" fill="none" stroke="var(--ghost)" stroke-width="9"/>' +
        (m > 0 ? '<circle cx="60" cy="60" r="52" fill="none" stroke="url(#mv-g)" stroke-width="9" stroke-linecap="round" stroke-dasharray="' + (f * c) + ' ' + c + '"/>' : '') +
        '</svg><div class="mid"><b>' + m + '</b><span>de ' + MOVE_GOAL + ' min</span></div></div>' +
        '<div class="btns"><button type="button" class="cta" data-add="10" aria-label="Sumar 10 minutos">+10</button><button type="button" class="cta b5" data-add="5" aria-label="Sumar 5 minutos">+5</button>' +
        '<button type="button" class="link" id="mv-undo"' + (r.mh && r.mh.length ? '' : ' hidden') + '>Deshacer</button></div></div>';
      if (focus) { const b = $(focus, C.mover); if (b && !b.hidden) b.focus(); }
    }
    C.mover.addEventListener('click', e => {
      const add = e.target.closest('[data-add]'), undo = e.target.closest('#mv-undo');
      if (!add && !undo) return;
      if (add) addMove(Number(add.dataset.add));
      else {
        const r = M.day(ds), prog = M.get('progress'), n = (r.mh || []).pop() || 0;
        r.m = clamp((r.m || 0) - n, 0, 600);
        if (r.cnt && r.m < MOVE_GOAL) { r.cnt = false; prog.v[moveGoal.id] = Math.max(0, (Number(prog.v[moveGoal.id]) || 0) - 1); M.save('progress'); }
      }
      M.saveDay(ds);
      mover(add ? '[data-add="' + add.dataset.add + '"]' : '#mv-undo'); rings();
    });

    /* ----- foco: one block of 25 minutes at a time ----- */
    const running = () => { const p = M.get('prefs'); return p.foco && p.foco.end ? p.foco.end : 0; };
    const clock = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return M.pad2(Math.floor(s / 60)) + ':' + M.pad2(s % 60); };
    function closeBlock(end) {
      const p = M.get('prefs'), d2 = M.ymd(new Date(end)), r = M.day(d2);
      r.fo = (r.fo || 0) + 1; M.saveDay(d2);
      p.foco = null; M.save('prefs');
    }
    function foco(focus) {
      const end = running(), n = rec().fo || 0;
      C.foco.innerHTML = '<h3>Foco</h3><p class="foot">' + (n === 1 ? '1 bloque hoy' : n + ' bloques hoy') + '</p>' +
        '<div class="foco-t" id="fo-t" role="timer" aria-label="Tiempo que queda del bloque">' + clock(end ? end - Date.now() : FOCUS_MIN * 60000) + '</div>' +
        '<button type="button" class="' + (end ? 'ghost-btn' : 'cta') + '" id="fo-go">' + (end ? 'Soltar' : 'Bloque de ' + FOCUS_MIN) + '</button>';
      if (focus) $('#fo-go', C.foco).focus();
    }
    C.foco.addEventListener('click', e => {
      if (!e.target.closest('#fo-go')) return;
      const p = M.get('prefs');
      p.foco = running() ? null : { end: Date.now() + FOCUS_MIN * 60000 };
      M.save('prefs'); foco(true);
    });
    if (running() && running() <= Date.now()) closeBlock(running());
    timer = setInterval(() => {
      const end = running();
      if (end) {
        if (end <= Date.now()) { closeBlock(end); foco(); const b = C.foco.getBoundingClientRect(); M.confetti(b.left + b.width / 2, b.top + b.height / 2); }
        else { const t = $('#fo-t', C.foco); if (t) t.textContent = clock(end - Date.now()); }
      }
      const dl = $('#dia-date', C.dia), s = dateLine();
      if (dl && dl.textContent !== s) dl.textContent = s;
    }, 500);

    /* ----- vaciar la cabeza ----- */
    function dump(focus) {
      const r = rec();
      if (r.sorted && r.sorted.length) {
        C.dump.innerHTML = '<div class="head"><h3>Vacía tu cabeza</h3><small>Cada cosa, con quien la lleva</small></div><ul class="sorted">' + r.sorted.map((it, i) => {
          const g = M.agents(cfg).find(w => w.id === it.a);
          const who = g ? esc(g.agent) + ' lo lleva' : it.dia ? 'Tú, el ' + esc(it.dia) : 'Tú, hoy';
          return '<li style="--i:' + i + ';--c:' + (WHO_INK[g ? g.id : 'yo']) + '">' + (g ? M.icon(g.icon, 26) : '<span class="dot-ico" style="--c:#ffc433;width:22px;height:22px;margin:2px"></span>') +
            '<span class="t">' + esc(cap(it.t)) + '</span><span class="who">' + who + '</span></li>';
        }).join('') + '</ul><div class="act"><button type="button" class="ghost-btn" id="dump-again">Vaciar otra vez</button></div>';
        $('#dump-again', C.dump).addEventListener('click', () => { const d = M.day(ds); d.sorted = null; d.dump = ''; M.saveDay(ds); dump(true); });
        if (focus) $('#dump-again', C.dump).focus();
        return;
      }
      C.dump.innerHTML = '<div class="head"><h3><label for="dump-text">Vacía tu cabeza</label></h3><small>Una cosa por línea</small></div>' +
        '<textarea id="dump-text" maxlength="1200" placeholder="Escribe lo que te está dando vueltas"></textarea>' +
        '<div class="act"><span class="note" id="dump-msg" role="status"></span><button type="button" class="cta" id="dump-go">Ordenar ' + ARROW + '</button></div>';
      const ta = $('#dump-text', C.dump), go = $('#dump-go', C.dump), msg = $('#dump-msg', C.dump);
      ta.value = r.dump || '';
      ta.addEventListener('input', () => { M.day(ds).dump = ta.value; M.saveDay(ds); msg.textContent = ''; });
      go.addEventListener('click', async () => {
        const lines = ta.value.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 12);
        if (!lines.length) { msg.textContent = 'Escribe al menos una cosa.'; ta.focus(); return; }
        go.disabled = true; go.firstChild.textContent = 'Ordenando ';
        const res = await sortLines(lines, cfg);
        const d = M.day(ds);
        d.sorted = lines.map((t, i) => ({ t: t.slice(0, 80), a: res[i].a, dia: res[i].dia }));
        M.saveDay(ds);
        /* what stays with the person lands on the list of the day it names */
        d.sorted.filter(it => it.a === 'yo').forEach(it => addTodo(cap(it.t), '', it.dia || 'hoy'));
        if (C.dump.isConnected) { dump(true); dia(); rings(); }
      });
      if (focus) ta.focus();
    }

    /* ----- hábitos y lectura ----- */
    function hab(focus) {
      const r = rec(), list = M.get('habits').list, hd = r.hab || {}, p = r.p || 0;
      C.hab.innerHTML = '<div class="head"><div><h3>Hábitos</h3><small>' + list.filter(h => hd[h.id]).length + ' de ' + list.length + ' hoy</small></div>' + coach('habitos', 'Coach') + '</div>' +
        '<div class="pages"><span><b>' + p + '</b> páginas hoy <small>meta ' + PAGES_GOAL + '</small></span><span class="track" style="--w:' + clamp(p / PAGES_GOAL * 100, 0, 100) + '%;--c:#ff6b8b"><i></i></span>' +
        '<button type="button" class="round" data-p="-5" aria-label="Cinco páginas menos">−</button><button type="button" class="round" data-p="5" aria-label="Cinco páginas más">+</button></div>' +
        '<ul class="todo">' + list.map(h => '<li class="' + (hd[h.id] ? 'done' : '') + '" data-id="' + h.id + '"><button type="button" class="chk" aria-pressed="' + !!hd[h.id] + '" aria-label="' + esc(h.t) + '"></button>' +
          '<span class="t">' + esc(h.t) + '</span><button type="button" class="del" aria-label="Quitar ' + esc(h.t) + '">' + X + '</button></li>').join('') + '</ul>' +
        '<div class="add"><input class="in" id="hab-new" maxlength="60" placeholder="Otro hábito" aria-label="Otro hábito"><button type="button" class="ghost-btn" id="hab-add">Agregar</button></div>' +
        (M.edited('habits') ? '' : '<p class="note">Suma o borra los que quieras.</p>');
      if (focus) { const el = $(focus, C.hab); if (el) el.focus(); }
    }
    function habAdd() {
      const t = $('#hab-new', C.hab).value.trim();
      if (!t) { $('#hab-new', C.hab).focus(); return; }
      M.get('habits').list.push({ id: uid(), t: t.slice(0, 60) }); M.save('habits');
      hab('#hab-new'); rings();
    }
    C.hab.addEventListener('click', e => {
      const li = e.target.closest('li[data-id]'), pg = e.target.closest('[data-p]');
      if (e.target.closest('#hab-add')) { habAdd(); return; }
      if (pg) { const r = M.day(ds); r.p = clamp((r.p || 0) + Number(pg.dataset.p), 0, 999); M.saveDay(ds); hab('[data-p="' + pg.dataset.p + '"]'); return; }
      if (!li) return;
      if (e.target.closest('.del')) { const hb = M.get('habits'); hb.list = hb.list.filter(h => h.id !== li.dataset.id); M.save('habits'); hab('#hab-new'); rings(); }
      else if (e.target.closest('.chk')) { const r = M.day(ds); r.hab = r.hab || {}; if (r.hab[li.dataset.id]) delete r.hab[li.dataset.id]; else r.hab[li.dataset.id] = 1; M.saveDay(ds); hab('li[data-id="' + li.dataset.id + '"] .chk'); rings(); }
    });
    C.hab.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'hab-new') { e.preventDefault(); habAdd(); } });

    /* ----- el cielo del día ----- */
    function animo(focus) {
      const mood = rec().mood || '';
      const label = (MOODS.find(m => m[0] === mood) || [])[1];
      const art = mood === 'sol' ? '<i class="sunny"></i>'
        : mood === 'nubes' ? cloud(46, 12, 46, 0.95) + cloud(8, 40, 38, 0.7) + cloud(60, 52, 34, 0.55)
        : mood === 'lluvia' ? cloud(42, 10, 50, 0.9) + cloud(10, 22, 36, 0.6) + '<i class="rain"></i>'
        : mood === 'tormenta' ? cloud(38, 8, 56, 0.95) + cloud(4, 20, 42, 0.75) + '<i class="rain"></i><svg class="bolt" viewBox="0 0 30 60"><path d="M18 0L2 34h11L9 60l19-36H16z"/></svg>'
        : cloud(52, 16, 40, 0.28) + cloud(12, 46, 30, 0.18);
      C.animo.dataset.mood = mood;
      C.animo.innerHTML = '<div class="wx" aria-hidden="true">' + art + '</div><h3>¿Cómo estuvo el día?</h3><p class="word">' + (label || 'Elige su cielo') + '</p>' +
        '<div class="opts" role="group" aria-label="El cielo de hoy">' + MOODS.map(m => '<button type="button" data-mood="' + m[0] + '" aria-pressed="' + (m[0] === mood) + '">' + m[1] + '</button>').join('') + '</div>';
      if (focus) { const b = $('[data-mood="' + focus + '"]', C.animo); if (b) b.focus(); }
    }
    C.animo.addEventListener('click', e => {
      const b = e.target.closest('button[data-mood]');
      if (!b) return;
      const r = M.day(ds); r.mood = r.mood === b.dataset.mood ? null : b.dataset.mood; M.saveDay(ds);
      animo(b.dataset.mood);
    });

    root.addEventListener('click', e => { const c = e.target.closest('[data-coach]'); if (c) M.coach(c.dataset.coach); });

    agua(); dia(); rings(); dormir(); mover(); foco(); dump(); hab(); animo();
    return function () { clearInterval(timer); $('#app').classList.remove('tall'); };
  };
})(window.M27);
