'use strict';
/* Mi semana: a typical week by the hour. Work that an agent can carry leaves it with one button. */
(function (M) {
  const { $, $$, esc, clamp } = M;
  const H0 = 7, H1 = 21, SPAN = H1 - H0;
  const isAgent = a => /^[wx]\d$/.test(a);
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

  /* Free hours inside the working day (8 to 18), Monday to Friday. */
  function freeHours(wk) {
    let busy = 0;
    wk.blocks.forEach(b => {
      if (b.d > 4 || b.a === 'vida' || (wk.delegated && isAgent(b.a))) return;
      busy += Math.max(0, Math.min(b.s + b.h, 18) - Math.max(b.s, 8));
    });
    return Math.max(0, Math.floor(50 - busy));
  }

  M.blockSheet = function (b, after) {
    const cfg = M.get('config'), isNew = !b.id;
    const opt = (v, l, sel) => '<option value="' + v + '"' + (sel ? ' selected' : '') + '>' + esc(l) + '</option>';
    let starts = '', durs = '';
    for (let h = H0; h <= H1 - 0.5; h += 0.5) starts += opt(h, M.hora(h), h === b.s);
    [0.5, 1, 1.5, 2, 2.5, 3, 4].forEach(h => { durs += opt(h, h === 0.5 ? '30 min' : String(h).replace('.', ',') + ' h', h === b.h); });
    const who = opt('yo', 'Yo, y nadie más', b.a === 'yo') + M.agents(cfg).map(g => opt(g.id, g.agent + ' (' + g.role + ')', b.a === g.id)).join('') + opt('vida', 'Mi vida', b.a === 'vida');
    M.sheet.open({
      title: isNew ? 'Nuevo bloque' : 'Cambiar bloque', small: true,
      body: '<div class="fld"><label for="blk-t">Qué</label><input class="in" id="blk-t" maxlength="40" value="' + esc(b.t || '') + '"></div>' +
        '<div class="grow two"><div class="fld"><label for="blk-d">Día</label><select class="in" id="blk-d">' + M.DIAS_L.map((d, i) => opt(i, cap(d), i === b.d)).join('') + '</select></div>' +
        '<div class="fld"><label for="blk-a">Quién lo lleva</label><select class="in" id="blk-a">' + who + '</select></div></div>' +
        '<div class="grow two"><div class="fld"><label for="blk-s">Empieza</label><select class="in" id="blk-s">' + starts + '</select></div>' +
        '<div class="fld"><label for="blk-h">Dura</label><select class="in" id="blk-h">' + durs + '</select></div></div>',
      foot: (isNew ? '' : '<button type="button" class="link" data-act="del">Borrar</button>') + '<span class="sp"></span><button type="button" class="ghost-btn" data-act="cancel">Cancelar</button><button type="submit" class="cta">Guardar</button>',
      actions: { del() { const wk = M.get('week'); wk.blocks = wk.blocks.filter(x => x.id !== b.id); M.save('week'); if (after) after(); } },
      onSubmit(form) {
        const t = $('#blk-t', form).value.trim();
        if (!t) { $('#blk-t', form).focus(); return false; }
        const wk = M.get('week');
        const nb = { id: b.id || 'b' + Date.now().toString(36), d: Number($('#blk-d', form).value), s: Number($('#blk-s', form).value), h: Number($('#blk-h', form).value), t, a: $('#blk-a', form).value };
        nb.h = Math.min(nb.h, H1 - nb.s);
        const i = wk.blocks.findIndex(x => x.id === nb.id);
        if (i >= 0) wk.blocks[i] = nb; else wk.blocks.push(nb);
        M.save('week');
        if (after) after();
      }
    });
  };

  M.views.semana = function (root) {
    root.className = 'view semana';
    let busy = false;

    function draw(focus) {
      const cfg = M.get('config'), wk = M.get('week');
      const now = new Date(), todayI = (now.getDay() + 6) % 7;
      const days = [0, 1, 2, 3, 4, 5, 6].map(i => new Date(now.getFullYear(), now.getMonth(), now.getDate() - todayI + i));
      const mon = days[0], sun = days[6];
      const rango = mon.getMonth() === sun.getMonth() ? 'Del ' + mon.getDate() + ' al ' + M.fecha(sun) : 'Del ' + M.fecha(mon) + ' al ' + M.fecha(sun);
      const count = id => wk.blocks.filter(b => b.a === id).length;
      const blk = b => {
        const g = M.agents(cfg).find(w => w.id === b.a);
        return '<button type="button" class="blk' + (g ? '' : ' ' + (b.a === 'vida' ? 'b-vida' : 'b-yo')) + '" data-b="' + b.id + '" data-a="' + esc(b.a) + '" style="top:' + ((b.s - H0) / SPAN * 100) + '%;height:calc(' + (b.h / SPAN * 100) + '% - 2px)' + (g ? ';--c:' + M.TONE[g.id] : '') + '">' +
          (g ? '<span class="mini">' + M.icon(g.icon, 15) + '</span>' : '') + esc(b.t) + '<small>' + M.hora(b.s) + '</small></button>';
      };
      let hrs = '';
      for (let h = H0 + 1; h < H1; h++) hrs += '<span' + (h === 18 ? ' class="six"' : '') + ' style="top:' + ((h - H0) / SPAN * 100) + '%">' + ((h + 11) % 12 + 1) + (h < 12 ? ' am' : ' pm') + '</span>';

      root.innerHTML =
        '<aside class="card sem-side"><h2>Mi semana</h2><p class="rango">' + rango + '</p><ul class="agents">' +
        M.agents(cfg).map(g => { const n = count(g.id); return '<li data-agent="' + g.id + '">' + M.icon(g.icon, 44) + '<div><b>' + esc(g.agent) + '</b><small' + (wk.delegated ? ' class="n">' + n + (n === 1 ? ' cosa' : ' cosas') : '>' + esc(g.role)) + '</small></div></li>'; }).join('') +
        '</ul><div class="free"><b id="free-n">' + freeHours(wk) + '</b><span>horas libres,<br>de lunes a viernes</span></div>' +
        '<button type="button" class="cta" id="sem-go">' + (wk.delegated ? 'Traer todo de vuelta' : 'Dárselo a los agentes') + '</button>' +
        '<button type="button" class="link" id="sem-add" style="align-self:center;margin-top:8px">Sumar un bloque</button>' +
        (M.edited('week') ? '' : '<p class="note" style="margin-top:6px">Semana de ejemplo: toca un bloque para cambiarlo.</p>') + '</aside>' +
        '<section class="card cal" aria-label="La semana por horas"><div class="cal-head"><div></div>' +
        days.map((d, i) => '<div' + (i === todayI ? ' class="today"' : '') + '>' + M.DIAS[i] + ' <b>' + d.getDate() + '</b></div>').join('') + '</div>' +
        '<div class="cal-body"><div class="hrs" aria-hidden="true">' + hrs + '</div>' +
        days.map((d, i) => '<div class="day" data-d="' + i + '">' + wk.blocks.filter(b => b.d === i && !(wk.delegated && isAgent(b.a))).map(blk).join('') + '</div>').join('') +
        '<p class="cal-mark" aria-hidden="true">Después de las seis, la vida.</p></div></section>';
      if (focus) { const el = $(focus, root); if (el) el.focus(); }
    }

    function countTo(from, to) {
      const el = $('#free-n', root);
      if (!el || from === to || M.reduced()) return;
      const t0 = performance.now();
      (function tick(now) {
        const k = clamp((now - t0) / 700, 0, 1);
        if (!el.isConnected) return;
        el.textContent = Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3)));
        if (k < 1) requestAnimationFrame(tick);
      })(t0);
    }

    root.addEventListener('click', async e => {
      if (busy) return;
      if (e.target.closest('#sem-go')) {
        const wk = M.get('week'), before = freeHours(wk);
        if (!wk.delegated && !M.reduced()) {
          busy = true;
          const flights = $$('.blk', root).filter(el => isAgent(el.dataset.a) && el.animate).map((el, i) => {
            const to = $('[data-agent="' + el.dataset.a + '"] .ico', root);
            if (!to) return null;
            const a = el.getBoundingClientRect(), b = to.getBoundingClientRect();
            el.style.zIndex = 5;
            return el.animate([{ transform: 'none', opacity: 1 }, { transform: 'translate(' + (b.left + b.width / 2 - a.left - a.width / 2) + 'px,' + (b.top + b.height / 2 - a.top - a.height / 2) + 'px) scale(.12)', opacity: 0.1 }],
              { duration: 620, delay: i * 14, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'forwards' }).finished;
          }).filter(Boolean);
          try { await Promise.all(flights); } catch (err) { /* cancelled */ }
          busy = false;
        }
        wk.delegated = !wk.delegated;
        M.save('week');
        draw('#sem-go');
        countTo(before, freeHours(wk));
        return;
      }
      if (e.target.closest('#sem-add')) { M.blockSheet({ d: (new Date().getDay() + 6) % 7, s: 9, h: 1, t: '', a: 'yo' }, () => draw()); return; }
      const bEl = e.target.closest('.blk');
      if (bEl) { const b = M.get('week').blocks.find(x => x.id === bEl.dataset.b); if (b) M.blockSheet(M.clone(b), () => draw()); return; }
      const dEl = e.target.closest('.day');
      if (dEl) {
        const r = dEl.getBoundingClientRect();
        M.blockSheet({ d: Number(dEl.dataset.d), s: clamp(H0 + Math.floor((e.clientY - r.top) / r.height * SPAN * 2) / 2, H0, H1 - 1), h: 1, t: '', a: 'yo' }, () => draw());
      }
    });

    draw();
  };
})(window.M27);
