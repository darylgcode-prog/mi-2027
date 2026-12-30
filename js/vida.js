'use strict';
/* Mi vida: eight areas scored from 0 to 10, drawn as a flower, and the year one dot per day. */
(function (M) {
  const { $, esc, clamp } = M;
  const SKY = { sol: '#ffcf4d', nubes: '#cfe0ff', lluvia: '#5aa2ff', tormenta: '#8f7bff' };
  const num = n => n.toLocaleString('es', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

  M.views.vida = function (root) {
    root.className = 'view vida';

    function draw(focusKey) {
      const life = M.get('life');
      const A = M.AREAS.map(a => ({ k: a[0], name: a[1], color: a[2], v: clamp(Math.round(Number(life.scores[a[0]]) || 0), 0, 10) }));
      const avg = A.reduce((s, a) => s + a.v, 0) / A.length;
      const low = A.reduce((m, a) => (a.v < m.v ? a : m), A[0]);

      let defs = '', petals = '', badges = '', labels = '', sparks = '';
      A.forEach((a, i) => {
        const th = i * Math.PI / 4, L = 36 + a.v * 12, w = 16 + a.v * 3.7, sx = Math.sin(th), cy = -Math.cos(th);
        defs += '<linearGradient id="pg' + i + '" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="' + a.color + '"/><stop offset="1" stop-color="' + M.mix(a.color, '#ffffff', 0.5) + '"/></linearGradient>';
        petals += '<path d="M0 0C' + w + ' ' + (-L * 0.3) + ' ' + w + ' ' + (-L) + ' 0 ' + (-L) + 'C' + (-w) + ' ' + (-L) + ' ' + (-w) + ' ' + (-L * 0.3) + ' 0 0Z" transform="rotate(' + (i * 45) + ')" fill="url(#pg' + i + ')" fill-opacity=".9" stroke="rgba(255,255,255,.6)" stroke-width="1.2"/>';
        badges += '<g transform="translate(' + (sx * (L - 19)).toFixed(1) + ' ' + (cy * (L - 19)).toFixed(1) + ')"><circle r="12.5" fill="#fff"/><text y="5" text-anchor="middle" font-size="14" font-weight="700" style="fill:' + M.mix(a.color, '#1a1a60', 0.4) + '">' + a.v + '</text></g>';
        labels += '<text class="lbl" x="' + (sx * 183).toFixed(1) + '" y="' + (cy * 183 + 5).toFixed(1) + '" text-anchor="' + (Math.abs(sx) < 0.3 ? 'middle' : sx > 0 ? 'start' : 'end') + '">' + a.name + '</text>';
        if (a.v >= 9) for (let j = 0; j < 7; j++) sparks += '<circle class="tw" cx="' + (sx * (L + 12) + (M.rnd(i * 9 + j) - 0.5) * 34).toFixed(1) + '" cy="' + (cy * (L + 12) + (M.rnd(i * 5 + j + 3) - 0.5) * 34).toFixed(1) + '" r="' + (1.6 + M.rnd(j + i) * 2).toFixed(1) + '" style="animation-delay:' + (j * 0.23).toFixed(2) + 's"/>';
      });

      const rows = A.map(a => {
        let dots = '';
        for (let n = 1; n <= 10; n++) dots += '<i data-v="' + n + '"' + (n <= a.v ? ' class="on"' : '') + '></i>';
        return '<div class="area' + (a === low ? ' low' : '') + '" style="--c:' + a.color + '"><div class="hd"><span id="ar-' + a.k + '">' + a.name + '</span><b>' + a.v + '</b></div>' +
          '<div class="dots10" role="slider" tabindex="0" data-k="' + a.k + '" aria-labelledby="ar-' + a.k + '" aria-valuemin="0" aria-valuemax="10" aria-valuenow="' + a.v + '">' + dots + '</div></div>';
      }).join('');

      const months = M.MES3.map((m, mi) => {
        const n = new Date(M.YEAR, mi + 1, 0).getDate(), doc = M.get('d-' + M.YEAR + '-' + M.pad2(mi + 1)).days;
        return '<div><svg viewBox="-48 -48 96 96" aria-hidden="true">' + M.phyllo(n, 40).map((p, i) => {
          const r = doc[M.pad2(i + 1)], has = r && (r.mood || r.w || r.m || r.s != null);
          return '<circle class="md" cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="5.4"' + (has ? ' style="fill:' + (SKY[r.mood] || 'var(--ink-2)') + '"' : '') + '/>';
        }).join('') + '</svg>' + m + '</div>';
      }).join('');

      root.innerHTML =
        '<div class="flor"><svg viewBox="-244 -200 488 400" role="img" aria-label="Rueda de la vida, promedio ' + num(avg) + '"><defs>' + defs + '</defs>' +
        '<circle class="guide" r="56"/><circle class="guide" r="108"/><circle class="guide" r="160"/>' + petals + sparks + badges +
        '<circle r="31" fill="#fff"/><text y="9" text-anchor="middle" font-size="26" font-weight="500" style="fill:#1a2a9c;letter-spacing:-.03em">' + num(avg) + '</text>' + labels + '</svg></div>' +
        '<article class="card panel"><div class="panel-head"><h2>Lo más bajo: ' + low.name.toLowerCase() + '. <em class="s">Dale una hora esta semana.</em></h2>' + M.coachChip('vida', 'Coach de vida') + '</div>' +
        '<div class="areas">' + rows + '</div>' +
        (M.edited('life') ? '' : '<p class="note" style="margin-bottom:8px">Puntajes de ejemplo: toca los puntos para poner los tuyos.</p>') +
        '<button type="button" class="cta" id="vida-go">Reservar una hora para ' + low.name.toLowerCase() + '</button></article>' +
        '<article class="card anio"><div class="ttl"><h3>Mi año, día por día</h3><small>Cada punto es un día y toma el color del cielo que marcas en Hoy.</small></div><div class="months">' + months + '</div></article>';

      $('#vida-go', root).addEventListener('click', () => {
        const d = (new Date().getDay() + 6) % 7;
        M.blockSheet({ d: d < 6 ? d + 1 : 0, s: 18, h: 1, t: low.name, a: 'vida' }, () => { location.hash = '#semana'; });
      });
      if (focusKey) { const el = $('.dots10[data-k="' + focusKey + '"]', root); if (el) el.focus(); }
    }

    function set(k, v) {
      const life = M.get('life');
      life.scores[k] = clamp(v, 0, 10);
      M.save('life');
      draw(k);
    }
    root.addEventListener('click', e => {
      const chip = e.target.closest('[data-coach]');
      if (chip) { M.coach(chip.dataset.coach); return; }
      const dot = e.target.closest('.dots10 i');
      if (!dot) return;
      const k = dot.parentNode.dataset.k, v = Number(dot.dataset.v), cur = Number(M.get('life').scores[k]) || 0;
      set(k, v === cur ? v - 1 : v);
    });
    root.addEventListener('keydown', e => {
      const sl = e.target.closest('.dots10');
      if (!sl) return;
      const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
      if (!d) return;
      e.preventDefault();
      set(sl.dataset.k, (Number(M.get('life').scores[sl.dataset.k]) || 0) + d);
    });

    draw();
  };
})(window.M27);
