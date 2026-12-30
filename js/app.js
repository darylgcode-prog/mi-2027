'use strict';
/* Mi 2027: the shell. Tabs, day and night, the sheet, and the editor for name, goals and agents. */
(function (M) {
  const { $, $$, esc, clamp } = M;
  const TABS = ['plan', 'avance', 'hoy', 'semana', 'vida'];
  const view = $('#view');
  let tab = null, cleanup = null, started = false;

  /* ----- sheet ----- */
  M.sheet = (function () {
    const back = $('#sheet-back'), form = $('#sheet'), title = $('#sheet-title'), body = $('#sheet-body'), foot = $('#sheet-foot');
    let cur = null, opener = null;
    function open(o) {
      cur = o; opener = document.activeElement;
      title.textContent = o.title; body.innerHTML = o.body; foot.innerHTML = o.foot;
      form.classList.toggle('small', !!o.small);
      back.hidden = false;
      const first = $('input,select,textarea', body);
      if (first) first.focus();
    }
    function close() {
      if (back.hidden) return;
      back.hidden = true; body.innerHTML = ''; foot.innerHTML = ''; cur = null;
      if (opener && opener.isConnected && opener.focus) opener.focus();
    }
    form.addEventListener('submit', e => { e.preventDefault(); if (cur && cur.onSubmit && cur.onSubmit(form) === false) return; close(); });
    foot.addEventListener('click', e => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const fn = b.dataset.act !== 'cancel' && cur && cur.actions && cur.actions[b.dataset.act];
      if (fn && fn() === false) return;
      close();
    });
    $('#sheet-x').addEventListener('click', close);
    back.addEventListener('mousedown', e => { if (e.target === back) close(); });
    document.addEventListener('keydown', e => {
      if (back.hidden) return;
      if (e.key === 'Escape') { close(); return; }
      if (e.key !== 'Tab') return;
      const f = $$('button,input,select,textarea', form).filter(x => !x.disabled && x.offsetParent !== null);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { f[f.length - 1].focus(); e.preventDefault(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { f[0].focus(); e.preventDefault(); }
    });
    return { open, close, isOpen: () => !back.hidden };
  })();

  /* ----- the editor: what do you want for the year ----- */
  M.editPlan = function () {
    const cfg = M.get('config');
    const f = (id, label, val, attrs) => '<div class="fld"><label for="' + id + '">' + label + '</label><input class="in" id="' + id + '" value="' + esc(val == null ? '' : val) + '" ' + (attrs || '') + '></div>';
    const qty = 'type="number" min="1" max="999" inputmode="numeric"', day = 'type="date" min="' + M.YEAR + '-01-01" max="' + M.YEAR + '-12-31"';
    const work = cfg.work.map((g, i) => '<div class="grow w">' + f('cf-w' + i + '-t', 'Meta', g.title, 'maxlength="28"') + f('cf-w' + i + '-n', g.kind === 'line' ? 'Cuánto (%)' : 'Cuánto', g.target, qty) +
      f('cf-w' + i + '-u', 'Se cuenta en', g.unit, 'maxlength="34"') + f('cf-w' + i + '-a', 'Agente', g.agent, 'maxlength="14"') + f('cf-w' + i + '-r', 'Se encarga de', g.role, 'maxlength="34"') + '</div>').join('');
    const extra = (cfg.extra || []).map((g, i) => '<div class="grow two">' + f('cf-x' + i + '-a', 'Ayudante de la casa', g.agent, 'maxlength="14"') + f('cf-x' + i + '-r', 'Se encarga de', g.role, 'maxlength="34"') + '</div>').join('');
    const life = cfg.life.map((g, i) => g.kind === 'window'
      ? '<div class="grow l trip">' + f('cf-l' + i + '-t', 'Meta', g.title, 'maxlength="28"') + f('cf-l' + i + '-u', 'Se cuenta en', g.unit, 'maxlength="34"') + f('cf-l' + i + '-d0', 'Primera fecha', (g.dates || [])[0], day) + f('cf-l' + i + '-d1', 'Segunda fecha', (g.dates || [])[1], day) + '</div>'
      : '<div class="grow l">' + f('cf-l' + i + '-t', 'Meta', g.title, 'maxlength="28"') + f('cf-l' + i + '-n', 'Cuánto', g.target, qty) + f('cf-l' + i + '-u', 'Se cuenta en', g.unit, 'maxlength="34"') + '</div>').join('');
    M.sheet.open({
      title: '¿Qué quieres para el ' + M.YEAR + '?',
      body: '<div class="grow two">' + f('cf-name', 'Tu nombre', cfg.name, 'maxlength="24" autocomplete="given-name"') +
        '<p class="sync">' + (M.syncState() === 'cuenta' ? 'Lo que cambies se guarda en tu cuenta de Claude.' : 'Lo que cambies se guarda en este navegador.') + '</p></div>' +
        '<div class="grp"><h3>Arriba, el trabajo</h3>' + work + extra + '</div><div class="grp"><h3>Abajo, la vida</h3>' + life + '</div>',
      foot: '<button type="button" class="link" data-act="reset">Volver al plan inicial</button><span class="sp"></span><button type="button" class="ghost-btn" data-act="cancel">Cancelar</button><button type="submit" class="cta">Guardar</button>',
      actions: { reset() { M.reset('config'); refresh(); } },
      onSubmit(form) {
        const val = id => ($('#' + id, form).value || '').trim();
        const c = M.get('config');
        c.name = val('cf-name').slice(0, 24);
        c.work.forEach((g, i) => {
          g.title = val('cf-w' + i + '-t') || g.title;
          g.target = clamp(Math.round(Number(val('cf-w' + i + '-n'))) || g.target, 1, 999);
          g.unit = val('cf-w' + i + '-u');
          g.agent = val('cf-w' + i + '-a') || g.agent;
          g.role = val('cf-w' + i + '-r');
        });
        (c.extra || []).forEach((g, i) => {
          g.agent = val('cf-x' + i + '-a') || g.agent;
          g.role = val('cf-x' + i + '-r');
        });
        c.life.forEach((g, i) => {
          g.title = val('cf-l' + i + '-t') || g.title;
          g.unit = val('cf-l' + i + '-u');
          if (g.kind === 'window') { g.dates = [val('cf-l' + i + '-d0'), val('cf-l' + i + '-d1')].filter(Boolean).sort(); g.target = g.dates.length || 1; }
          else g.target = clamp(Math.round(Number(val('cf-l' + i + '-n'))) || g.target, 1, 999);
        });
        c.custom = true;
        M.save('config');
        refresh();
      }
    });
  };

  /* ----- coach: Claude reads the last week and answers in a few lines ----- */
  const COACH = {
    agua: ['Coach de agua', 'hidratación'], sueno: ['Coach de sueño', 'sueño y descanso'], mover: ['Coach de movimiento', 'movimiento y ejercicio'],
    habitos: ['Coach de hábitos', 'hábitos diarios'], vida: ['Coach de vida', 'equilibrio entre las áreas de la vida']
  };
  M.coach = async function (area) {
    const who = COACH[area];
    const sample = await M.sample(6000);
    if (!who || !sample) return;
    const now = new Date(), days = [], cfg = M.get('config');
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i), r = M.peekDay(M.ymd(d)) || {};
      days.push({ fecha: M.ymd(d), vasos: r.w || 0, minutos: r.m || 0, sueno: r.s == null ? null : r.s, paginas: r.p || 0, cielo: r.mood || '', habitosHechos: Object.keys(r.hab || {}).length, pendientes: (r.todo || []).length, listos: (r.todo || []).filter(x => x.d).length });
    }
    const facts = {
      hoy: M.ymd(now), nombre: cfg.name || null,
      metasDiarias: { vasos: 8, minutosDeMovimiento: 30, sueno: '7 a 9 h', paginas: 20 },
      ultimos7dias: days, habitos: M.get('habits').list.map(h => h.t), ruedaDeLaVida: M.get('life').scores,
      metasDelAno: cfg.work.concat(cfg.life).map(g => g.title + ': ' + g.target + ' ' + g.unit)
    };
    const msgs = [{ role: 'user', content: 'Eres un coach de ' + who[1] + ' dentro de la agenda personal de alguien. Hablas en español, de tú, con calidez y sin sermones. No das consejo médico. ' +
      'Estos son sus datos en JSON. Si casi no hay datos, dilo en una frase y propón cómo empezar.\n' + JSON.stringify(facts) +
      '\n\nDame tu lectura en dos o tres frases y un solo paso concreto para hoy. Texto plano, sin listas ni asteriscos.' }];
    let busy = false;
    async function ask() {
      const out = () => $('#coach-out');
      if (!out() || busy) return;
      busy = true; out().textContent = 'Pensando…';
      try {
        const r = await sample(msgs, { cache: false, onText: o => { if (out() && o && o.text) out().textContent = o.text; } });
        if (r && r.text) { msgs.push({ role: 'assistant', content: r.text }); if (out()) out().textContent = r.text; }
        else if (out()) out().textContent = 'No llegó respuesta. Prueba otra vez.';
      } catch (e) {
        if (msgs.length > 1) msgs.pop();
        if (out()) out().textContent = e && e.code === 'not_granted' ? 'Para usar el coach, permite que esta página consulte a Claude.' : e && e.code === 'rate_limited' ? 'Claude está ocupado. Prueba en un rato.' : 'No pude consultar a Claude ahora.';
      }
      busy = false;
    }
    M.sheet.open({
      title: who[0], small: true,
      body: '<div class="coach-out" id="coach-out" aria-live="polite"></div><div class="fld"><label for="coach-q">Pregúntale algo más</label><input class="in" id="coach-q" maxlength="200" autocomplete="off"></div>',
      foot: '<span class="sp"></span><button type="button" class="ghost-btn" data-act="cancel">Cerrar</button><button type="submit" class="cta">Preguntar</button>',
      onSubmit(form) {
        const q = $('#coach-q', form).value.trim();
        if (!q || busy) return false;
        if (msgs[msgs.length - 1].role === 'user') msgs[msgs.length - 1].content += '\n\n' + q; else msgs.push({ role: 'user', content: q });
        $('#coach-q', form).value = '';
        ask();
        return false;
      }
    });
    ask();
  };

  /* ----- header ----- */
  function hello() {
    const el = $('#hello');
    el.classList.toggle('named', tab === 'plan' && !!M.get('config').name);
    if (tab !== 'plan') { el.innerHTML = '<a class="pill" href="#plan"><svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><path d="M13.5 8h-10M7.5 4l-4 4 4 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>Volver</a>'; return; }
    const h = new Date().getHours(), name = M.get('config').name;
    const greet = h < 5 || h >= 20 ? 'Buenas noches' : h < 12 ? 'Buenos días' : 'Buenas tardes';
    el.innerHTML = name ? '<span>' + greet + ',</span> <em>' + esc(name) + '</em>' : '<span>' + greet + '</span> <button type="button" class="link" id="ask-name">¿Cómo te llamas?</button>';
    const ask = $('#ask-name', el);
    if (ask) ask.addEventListener('click', M.editPlan);
  }
  function sky(next) {
    if (next) { document.documentElement.setAttribute('data-sky', next); const p = M.get('prefs'); p.sky = next; M.save('prefs'); }
    $('#btn-sky').setAttribute('aria-checked', String(M.isNight()));
  }

  /* ----- tabs ----- */
  function mount(next) {
    if (cleanup) { try { cleanup(); } catch (e) { /* gone */ } cleanup = null; }
    tab = next;
    $$('#tabs a').forEach(a => { if (a.dataset.tab === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    hello();
    view.innerHTML = '';
    const el = document.createElement('section');
    view.appendChild(el);
    cleanup = M.views[tab](el) || null;
  }
  function refresh() { mount(tab); }
  function route() {
    const h = location.hash.replace('#', '');
    mount(TABS.indexOf(h) >= 0 ? h : 'plan');
  }

  function start(data) {
    if (started) return;
    started = true;
    if (data && TABS.indexOf(data.tab) >= 0 && !location.hash) { try { location.hash = '#' + data.tab; } catch (e) { /* keep the start view */ } }
    sky();
    route();
    window.addEventListener('hashchange', route);
    $('#btn-plan').addEventListener('click', M.editPlan);
    $('#btn-sky').addEventListener('click', () => { sky(M.isNight() ? 'day' : 'night'); refresh(); });
    /* Data from the account can land a moment after the first paint: show it, unless the person is mid-edit. */
    M.onChange(changed => {
      if (!changed || M.sheet.isOpen()) return;
      const a = document.activeElement;
      if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return;
      refresh();
    });
    M.connect();
    M.sample(90000).then(s => { if (s) document.documentElement.classList.add('has-coach'); });
  }

  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) { try { hot.snapshot(() => ({ tab })); } catch (e) { /* optional */ } }
  if (hot && hot.ready) { try { hot.ready(start); } catch (e) { start({}); } setTimeout(() => start({}), 1500); }
  else start((hot && hot.data) || {});
})(window.M27);
