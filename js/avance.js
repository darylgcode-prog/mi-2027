'use strict';
/* Mi avance: what is really done, next to what the plan asks for by today. */
(function (M) {
  const { $, esc, clamp } = M;

  M.views.avance = function (root) {
    root.className = 'view avance';

    function draw(focus) {
      const cfg = M.get('config'), prog = M.get('progress');
      const now = new Date(), st = M.yearState(now);
      const tt = st === 'antes' ? 0 : st === 'despues' ? 1 : M.tOf(now);
      const all = cfg.work.concat(cfg.life);
      const val = g => Number(prog.v[g.id]) || 0;
      const done = Math.round(all.reduce((s, g) => s + clamp(val(g) / (Number(g.target) || 1), 0, 1), 0) / all.length * 100);
      const behind = all.filter(g => val(g) < M.planValue(g, tt)).length;
      let say, sub;
      if (st === 'antes') {
        const days = Math.ceil((new Date(M.YEAR, 0, 1) - now) / 864e5);
        say = days === 1 ? 'Falta 1 día para empezar.' : 'Faltan ' + days + ' días para empezar.';
        sub = 'El 1 de enero el plan empieza a contar. Desde ya puedes sumar lo que tengas hecho.';
      } else if (behind === 0) {
        say = st === 'despues' ? 'Año cerrado.' : 'Vas al día.';
        sub = 'Ninguna meta está por debajo de lo que el plan pide a esta fecha.';
      } else {
        say = behind === 1 ? 'Una meta pide atención.' : behind + ' metas piden atención.';
        sub = 'La raya de cada barra marca dónde deberías ir hoy según el plan.';
      }

      const row = (g, work) => {
        const v = val(g), T = Number(g.target) || 1, p = M.planValue(g, tt);
        const chip = st === 'antes' ? '' : v >= p ? '<span class="chip ok">' + (v > p ? 'adelante' : 'al día') + '</span>' : '<span class="chip warn">faltan ' + (p - v) + '</span>';
        return '<div class="goal" data-id="' + g.id + '" style="--c:' + M.TONE[g.id] + '">' + (work ? M.icon(g.icon, 34) : '<span class="dot-ico"></span>') +
          '<div><div class="name">' + esc(g.title) + chip + '</div><div class="val"><b>' + esc(M.figure(g, v)) + '</b> de ' + esc(M.figure(g, T)) + ' ' + esc(M.unitOf(g)) +
          (st === 'durante' ? ' · el plan pide ' + esc(M.figure(g, p)) + ' a hoy' : '') + '</div></div>' +
          '<div class="step"><button type="button" class="round" data-d="-1" aria-label="Restar uno a ' + esc(g.title) + '">−</button>' +
          '<button type="button" class="round" data-d="1" aria-label="Sumar uno a ' + esc(g.title) + '">+</button></div>' +
          '<div class="track" style="--w:' + clamp(v / T * 100, 0, 100) + '%;--p:' + clamp(p / T * 100, 0, 100) + '%"><i></i>' + (st === 'antes' ? '' : '<u></u>') + '</div></div>';
      };

      const C = 2 * Math.PI * 48, C2 = 2 * Math.PI * 57;
      root.innerHTML =
        '<article class="card av-sum"><div class="av-ring"><svg viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id="av-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffcf4d"/><stop offset=".55" stop-color="#ff6a3d"/><stop offset="1" stop-color="#a78bfa"/></linearGradient></defs>' +
        '<circle cx="60" cy="60" r="57" fill="none" stroke="var(--ghost)" stroke-width="2"/>' +
        (tt > 0 ? '<circle cx="60" cy="60" r="57" fill="none" stroke="var(--ink-2)" stroke-width="2" stroke-linecap="round" stroke-dasharray="' + (tt * C2) + ' ' + C2 + '"/>' : '') +
        '<circle cx="60" cy="60" r="48" fill="none" stroke="var(--ghost)" stroke-width="10"/>' +
        (done > 0 ? '<circle cx="60" cy="60" r="48" fill="none" stroke="url(#av-g)" stroke-width="10" stroke-linecap="round" stroke-dasharray="' + (done / 100 * C) + ' ' + C + '"/>' : '') +
        '</svg><div class="mid"><b>' + done + ' %</b><span>de tu plan, hecho</span></div></div>' +
        '<p class="say">' + say + '</p><p class="sub">' + sub + ' El año va en ' + Math.round(tt * 100) + ' %.</p></article>' +
        '<article class="card av-list"><h3>Arriba, el trabajo</h3>' + cfg.work.map(g => row(g, true)).join('') + '</article>' +
        '<article class="card av-list"><h3>Abajo, la vida</h3>' + cfg.life.map(g => row(g, false)).join('') +
        '<p class="note" style="margin-top:auto">' + esc((cfg.life.find(g => g.kind === 'dots') || {}).title || 'Moverme') + ' suma solo cada vez que completas tus 30 minutos en Hoy.</p></article>';

      if (focus) { const b = $('[data-id="' + focus[0] + '"] [data-d="' + focus[1] + '"]', root); if (b) b.focus(); }
    }

    root.addEventListener('click', e => {
      const b = e.target.closest('[data-d]');
      if (!b) return;
      const id = b.closest('[data-id]').dataset.id, prog = M.get('progress');
      prog.v[id] = clamp((Number(prog.v[id]) || 0) + Number(b.dataset.d), 0, 9999);
      M.save('progress');
      draw([id, b.dataset.d]);
    });

    draw();
  };
})(window.M27);
