'use strict';
/* El plan: the whole year on one screen. Drag or play the date to see what the plan says by then. */
(function (M) {
  const { $, $$, esc, clamp } = M;
  let autoplayed = false;

  const lineY = u => clamp(44 - 36 * Math.pow(u, 1.15) - 3.2 * Math.sin(u * 8.5) * (0.3 + 0.7 * u), 3, 47);
  const lastY = u => 46 - 15 * u - 2.4 * Math.sin(u * 7 + 1);
  function path(fn, upTo) {
    let d = '';
    const n = Math.max(1, Math.round(48 * upTo));
    for (let i = 0; i <= n; i++) { const u = upTo * i / n; d += (i ? 'L' : 'M') + (u * 100).toFixed(2) + ' ' + fn(u).toFixed(2); }
    return d;
  }
  const BOOKS = ['#ff5a3d', '#4c8dff', '#ffffff', '#ffb224', '#6fb1ff', '#a78bfa', '#ff8a3d'];
  const perWeek = g => { const n = (Number(g.target) || 0) / 52; return n >= 0.95 ? '≈ ' + Math.round(n) + ' por semana' : n > 0 ? '1 cada ' + Math.round(1 / n) + ' semanas' : ''; };

  /* Dots that fill a heart, lowest row first. About n of them: the card lights them in proportion. */
  function heartPts(n) {
    const inside = (x, y) => { const a = x * x + y * y - 1; return a * a * a - x * x * y * y * y <= 0; };
    let pts = [], s = 0.62;
    for (; s > 0.05; s *= 0.96) {
      pts = [];
      let row = 0;
      for (let y = -0.98; y <= 1.3; y += s * 0.87, row++) {
        for (let x = row % 2 ? s / 2 : 0; x <= 1.2; x += s) {
          if (!inside(x, y)) continue;
          pts.push([x, y]);
          if (x > 0) pts.push([-x, y]);
        }
      }
      if (pts.length >= n) break;
    }
    pts.sort((a, b) => a[1] - b[1] || Math.abs(a[0]) - Math.abs(b[0]));
    return { pts, s };
  }

  function vizWork(g) {
    const T = Number(g.target) || 1;
    if (g.kind === 'line') {
      return '<svg class="fill" viewBox="0 0 100 50" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="lg-line" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="100" y2="0"><stop offset="0" stop-color="#ff5d3a"/><stop offset="1" stop-color="#ffd27a"/></linearGradient></defs>' +
        '<path class="curve-last" vector-effect="non-scaling-stroke" d="' + path(lastY, 1) + '"/><path class="curve-ghost" vector-effect="non-scaling-stroke" d="' + path(lineY, 1) + '"/>' +
        '<path class="curve-on" vector-effect="non-scaling-stroke" data-on d=""/></svg><i class="spark" data-spark></i>';
    }
    if (g.kind === 'bars') return '<div class="tubes" aria-hidden="true">' + '<i class="tube"></i>'.repeat(clamp(T, 1, 16)) + '</div>';
    if (g.kind === 'grid') {
      let s = '';
      for (let i = 0, n = clamp(T, 1, 60); i < n; i++) { const r = M.rnd(i + 7); s += '<i class="wk' + (r > 0.86 ? ' c1' : r > 0.72 ? ' c2' : r < 0.2 ? ' c3' : '') + '"></i>'; }
      return '<div class="weeks" aria-hidden="true">' + s + '</div>';
    }
    const n = clamp(T, 1, 24);
    let s = '';
    for (let i = 0; i < n; i++) { const h = 8 + 40 * (i + 1) / n; s += '<rect class="st" x="' + (i * 10) + '" y="' + (50 - h).toFixed(2) + '" width="9.1" height="' + h.toFixed(2) + '" rx="1.4"/>'; }
    return '<svg class="fill" viewBox="0 0 ' + (n * 10) + ' 50" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="lg-stair" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a9d2ff"/><stop offset="1" stop-color="#2f6bff"/></linearGradient></defs>' + s + '</svg><i class="ball" data-ball hidden></i>';
  }

  function cardWork(g) {
    return '<article class="card work" data-id="' + g.id + '"><span class="agent-ico" title="' + esc(g.agent) + ', ' + esc(g.role) + '">' + M.icon(g.icon, 42) + '</span>' +
      '<h3>' + esc(g.title) + '</h3><div class="fig"><b data-n></b><span>' + esc(M.unitOf(g)) + '</span></div><div class="viz">' + vizWork(g) + '</div></article>';
  }

  function cardLife(g) {
    const T = Number(g.target) || 1;
    const head = '<h3>' + esc(g.title) + '</h3><div class="fig"><b data-n></b><span>' + esc(g.unit) + '</span></div>';
    if (g.kind === 'sunset') {
      return '<article class="card sunset painted" data-id="' + g.id + '"><div class="scene" aria-hidden="true"><i class="sky1"></i><i class="sky2"></i><i class="sun"></i><i class="hill"></i><i class="sea"></i><i class="glint"></i></div>' +
        '<div class="body">' + head + '<p class="foot" data-foot></p></div></article>';
    }
    if (g.kind === 'books') {
      let s = '';
      for (let i = 0, n = clamp(T, 1, 18); i < n; i++) s += '<i class="book" style="--h:' + Math.round(58 + 42 * M.rnd(i + 3)) + '%;--c:' + BOOKS[i % BOOKS.length] + '"></i>';
      return '<article class="card" data-id="' + g.id + '">' + head + '<div class="viz"><div class="books" aria-hidden="true">' + s + '</div></div></article>';
    }
    if (g.kind === 'dots') {
      const n = clamp(T, 1, 220), r = clamp(27 / Math.sqrt(n), 1.3, 6);
      const s = M.phyllo(n, 46).map(p => '<circle class="pd" cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="' + r.toFixed(2) + '" style="--c:' + (p[2] < 0.45 ? M.mix('#ffd54d', '#ff8a3d', p[2] / 0.45) : M.mix('#ff8a3d', '#ff4f8b', (p[2] - 0.45) / 0.55)) + '"/>').join('');
      return '<article class="card split" data-id="' + g.id + '"><div class="txt">' + head + '<p class="foot" data-foot></p></div><div class="art"><svg viewBox="-52 -52 104 104" aria-hidden="true">' + s + '</svg></div></article>';
    }
    if (g.kind === 'heart') {
      const hp = heartPts(clamp(T, 1, 160)), k = 38, r = clamp(hp.s * k * 0.4, 1.3, 7);
      const s = hp.pts.map(p => '<circle class="pd" cx="' + (p[0] * k).toFixed(1) + '" cy="' + ((0.14 - p[1]) * k).toFixed(1) + '" r="' + r.toFixed(2) + '" style="--c:' + M.mix('#ffb14d', '#ff4f8b', clamp((p[1] + 1) / 2.2, 0, 1)) + '"/>').join('');
      return '<article class="card split" data-id="' + g.id + '"><div class="txt">' + head + '<p class="foot" data-foot></p></div><div class="art"><svg viewBox="-52 -52 104 104" aria-hidden="true">' + s + '</svg></div></article>';
    }
    return '<article class="card split" data-id="' + g.id + '"><div class="txt">' + head + '<p class="foot" data-foot></p></div><div class="art" aria-hidden="true"><div class="porthole"><i></i></div></div></article>';
  }

  M.views.plan = function (root) {
    const cfg = M.get('config');
    const goals = cfg.work.concat(cfg.life);
    const now = new Date(), state = M.yearState(now);
    const today = state === 'durante' ? M.tOf(now) : null;
    let t = today == null ? 1 : today, playing = false, raf = 0, down = null;

    root.className = 'view plan';
    root.innerHTML =
      '<div class="col col-l">' + cardWork(cfg.work[0]) + cardWork(cfg.work[1]) + '</div>' +
      '<div class="stage"><p class="date" id="p-date"></p><p class="pct" id="p-pct"></p>' +
      '<div class="ring-wrap"><canvas id="ring" role="img" aria-label="Anillo del año: un pilar por semana"></canvas></div>' +
      '<div class="scrub" id="scrub" role="slider" tabindex="0" aria-label="Fecha del plan" aria-valuemin="0" aria-valuemax="' + (M.DAYS - 1) + '">' +
      '<div class="scrub-fill"></div><div class="scrub-months" aria-hidden="true">' + 'EFMAMJJASOND'.split('').map(c => '<span>' + c + '</span>').join('') + '</div>' +
      '<i class="scrub-today"' + (today == null ? ' hidden' : ' style="--today:' + today + '" title="Hoy"') + '></i>' +
      '<button type="button" class="knob" id="knob"></button></div>' +
      '<p class="motto">Arriba, el trabajo. <em class="s">Abajo, la vida.</em></p>' +
      (cfg.custom ? '' : '<p class="note example">Estas metas son de ejemplo. <button type="button" class="link" id="p-edit">Pon las tuyas</button></p>') +
      '</div>' +
      '<div class="col col-r">' + cardWork(cfg.work[2]) + cardWork(cfg.work[3]) + '</div>' +
      '<div class="life">' + cfg.life.map(cardLife).join('') + '</div>';

    const ring = $('#ring', root), scrub = $('#scrub', root), knob = $('#knob', root), app = $('#app');
    const elDate = $('#p-date', root), elPct = $('#p-pct', root);
    const cards = {};
    goals.forEach(g => {
      const el = $('[data-id="' + g.id + '"]', root);
      cards[g.id] = { el, n: $('[data-n]', el), foot: $('[data-foot]', el), last: null, marks: $$('.tube,.wk,.st,.book,.pd', el), on: $('[data-on]', el), spark: $('[data-spark]', el), ball: $('[data-ball]', el) };
    });
    const edit = $('#p-edit', root);
    if (edit) edit.addEventListener('click', () => M.editPlan());

    function paintCard(g) {
      const c = cards[g.id], v = M.planValue(g, t), T = Number(g.target) || 1;
      if (g.kind === 'line') {
        c.on.setAttribute('d', t > 0.004 ? path(lineY, t) : '');
        c.spark.style.left = (t * 100) + '%'; c.spark.style.top = (lineY(t) * 2) + '%';
      }
      if (g.kind === 'sunset') c.el.style.setProperty('--p', t);
      if (g.kind === 'window') {
        const d = M.dateAt(t), next = (g.dates || []).filter(Boolean).map(s => new Date(s + 'T00:00')).filter(x => x > d).sort((a, b) => a - b)[0];
        const txt = next ? 'Faltan ' + Math.round((next - d) / 864e5) + ' días' : (g.dates || []).filter(Boolean).length ? 'Cumplidos' : 'Ponles fecha';
        if (c.foot.textContent !== txt) c.foot.textContent = txt;
      }
      if (v === c.last) return;
      c.last = v;
      c.n.textContent = M.figure(g, v);
      const k = c.marks.length ? Math.round(v / T * c.marks.length) : 0;
      c.marks.forEach((m, i) => m.classList.toggle('on', i < k));
      if (c.ball) {
        c.ball.hidden = k < 1;
        if (k >= 1) { const n = c.marks.length, h = 8 + 40 * k / n; c.ball.style.left = ((k - 0.5) / n * 100) + '%'; c.ball.style.top = ((50 - h) * 2) + '%'; }
      }
      if (c.foot && (g.kind === 'sunset' || g.kind === 'dots' || g.kind === 'heart')) c.foot.textContent = perWeek(g);
    }

    function paint() {
      const d = M.dateAt(t);
      elDate.textContent = M.fecha(d);
      elPct.textContent = t >= 1 ? 'El plan, completo' : Math.round(t * 100) + ' % del plan';
      scrub.style.setProperty('--t', t);
      scrub.setAttribute('aria-valuenow', Math.round(t * (M.DAYS - 1)));
      scrub.setAttribute('aria-valuetext', M.fecha(d));
      app.style.setProperty('--dusk', t);
      M.drawRing(ring, t);
      goals.forEach(paintCard);
    }
    function knobIcon() {
      knob.innerHTML = playing
        ? '<svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><rect x="3" y="2.5" width="3.6" height="11" rx="1.2" fill="currentColor"/><rect x="9.4" y="2.5" width="3.6" height="11" rx="1.2" fill="currentColor"/></svg>'
        : '<svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><path d="M4.5 2.6v10.8a.8.8 0 0 0 1.2.7l8.4-5.4a.8.8 0 0 0 0-1.4L5.7 1.9a.8.8 0 0 0-1.2.7z" fill="currentColor"/></svg>';
      knob.setAttribute('aria-label', playing ? 'Pausar' : 'Recorrer el año');
    }
    function stop() { if (!playing) return; playing = false; cancelAnimationFrame(raf); knobIcon(); }
    function play(end, ms) {
      if (end == null) end = 1;
      if (M.reduced()) { t = end; paint(); return; }
      if (t >= end - 0.001) t = 0;
      playing = true; knobIcon();
      let last = performance.now();
      cancelAnimationFrame(raf);
      const step = now => {
        t = Math.min(end, t + (now - last) / (ms || 9000)); last = now;
        paint();
        if (playing && t < end) raf = requestAnimationFrame(step); else { playing = false; knobIcon(); }
      };
      raf = requestAnimationFrame(step);
    }
    const toggle = () => (playing ? stop() : play(1));
    const tAt = x => { const r = scrub.getBoundingClientRect(); return clamp((x - r.left - 19) / (r.width - 38), 0, 1); };

    scrub.addEventListener('pointerdown', e => {
      down = { x: e.clientX, knob: !!e.target.closest('.knob'), moved: false };
      try { scrub.setPointerCapture(e.pointerId); } catch (err) { /* fine */ }
      if (!down.knob) { stop(); t = tAt(e.clientX); paint(); }
    });
    scrub.addEventListener('pointermove', e => {
      if (!down) return;
      if (Math.abs(e.clientX - down.x) > 4) down.moved = true;
      if (down.moved || !down.knob) { stop(); t = tAt(e.clientX); paint(); }
    });
    scrub.addEventListener('pointerup', () => { if (down && down.knob && !down.moved) toggle(); down = null; });
    scrub.addEventListener('pointercancel', () => { down = null; });
    knob.addEventListener('click', e => { if (e.detail === 0) toggle(); });
    scrub.addEventListener('keydown', e => {
      const stepBy = { ArrowLeft: -7, ArrowDown: -7, ArrowRight: 7, ArrowUp: 7, PageDown: -30, PageUp: 30 }[e.key];
      if (stepBy) { stop(); t = clamp(t + stepBy / (M.DAYS - 1), 0, 1); paint(); e.preventDefault(); }
      else if (e.key === 'Home') { stop(); t = 0; paint(); e.preventDefault(); }
      else if (e.key === 'End') { stop(); t = 1; paint(); e.preventDefault(); }
      else if (e.key === ' ' && e.target === scrub) { toggle(); e.preventDefault(); }
    });

    const ro = new ResizeObserver(() => M.drawRing(ring, t));
    ro.observe(ring.parentNode);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (ring.isConnected) M.drawRing(ring, t); });

    knobIcon();
    if (!autoplayed && !M.reduced()) { autoplayed = true; const end = t; t = 0; paint(); play(end, 5200); }
    else paint();

    return function () { playing = false; cancelAnimationFrame(raf); ro.disconnect(); app.style.setProperty('--dusk', 0); };
  };
})(window.M27);
