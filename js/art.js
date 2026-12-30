'use strict';
/* Mi 2027: drawings shared by the screens (agent icons, the ring of the year). */
(function (M) {
  let seq = 0;
  const GRAD = { bubble: ['#ff9a5c', '#f2331f'], folder: ['#b4dbff', '#3f7df5'], steps: ['#ffe793', '#f59e0b'], gem: ['#ead3ff', '#8b5cf6'], horn: ['#ffe793', '#f59e0b'], drop: ['#ead3ff', '#8b5cf6'], pot: ['#b9f5d6', '#16a36f'] };
  const SHAPE = {
    bubble: 'M24 5c11 0 19 7.4 19 17s-8 17-19 17c-2.3 0-4.5-.3-6.5-.9L9 43l1.6-8.3C7.1 31.6 5 27.1 5 22 5 12.4 13 5 24 5z',
    folder: 'M6 13a5 5 0 0 1 5-5h8.5l4 4H37a5 5 0 0 1 5 5v19a5 5 0 0 1-5 5H11a5 5 0 0 1-5-5z',
    steps: 'M5 41V31a3 3 0 0 1 3-3h9v-8a3 3 0 0 1 3-3h9v-7a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v31a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3z',
    gem: 'M21.6 5.4a4 4 0 0 1 4.8 0l12 9a4 4 0 0 1 1.6 3.2v12.8a4 4 0 0 1-1.2 2.8l-12 12a4 4 0 0 1-5.6 0l-12-12A4 4 0 0 1 8 30.4V17.6a4 4 0 0 1 1.6-3.2z',
    horn: 'M10 17h7l17.6-9.6A3 3 0 0 1 39 10v28a3 3 0 0 1-4.4 2.6L17 31h-7a3 3 0 0 1-3-3v-8a3 3 0 0 1 3-3z',
    drop: 'M24 4.5C30.5 12 37 20 37 28.5a13 13 0 0 1-26 0C11 20 17.5 12 24 4.5z',
    pot: 'M21 9.5a3 3 0 0 1 6 0h8a1.5 1.5 0 0 1 0 3H13a1.5 1.5 0 0 1 0-3zM11 15h26a2 2 0 0 1 2 2v3h3a2 2 0 0 1 0 4h-3v9a8 8 0 0 1-8 8H17a8 8 0 0 1-8-8v-9H6a2 2 0 0 1 0-4h3v-3a2 2 0 0 1 2-2z'
  };
  const EYES = { bubble: [24, 16], folder: [24, 21], steps: [32, 24], gem: [24, 19], horn: [27, 19.5], drop: [24, 23], pot: [24, 23] };

  /* A glossy little character: one shape per agent, two eyes. */
  M.icon = function (kind, size) {
    if (!SHAPE[kind]) kind = 'bubble';
    const id = 'ig' + (++seq), g = GRAD[kind], e = EYES[kind], d = SHAPE[kind];
    return '<svg class="ico" viewBox="0 0 48 48" width="' + size + '" height="' + size + '" aria-hidden="true">' +
      '<defs><linearGradient id="' + id + '" x1="0.1" y1="0" x2="0.7" y2="1"><stop offset="0" stop-color="' + g[0] + '"/><stop offset="1" stop-color="' + g[1] + '"/></linearGradient>' +
      '<clipPath id="' + id + 'c"><path d="' + d + '"/></clipPath></defs>' +
      '<path d="' + d + '" fill="url(#' + id + ')"/>' +
      '<ellipse cx="17" cy="11" rx="15" ry="6" fill="rgba(255,255,255,.34)" transform="rotate(-18 17 11)" clip-path="url(#' + id + 'c)"/>' +
      '<path d="' + d + '" fill="none" stroke="rgba(255,255,255,.5)" stroke-width="1"/>' +
      '<rect x="' + (e[0] - 5.2) + '" y="' + e[1] + '" width="3.4" height="9" rx="1.7" fill="#fff"/>' +
      '<rect x="' + (e[0] + 1.8) + '" y="' + e[1] + '" width="3.4" height="9" rx="1.7" fill="#fff"/></svg>';
  };

  /* The chip that opens a coach. It only shows where the page can ask Claude. */
  M.coachChip = function (k, label) {
    return '<button type="button" class="coach-chip" data-coach="' + k + '"><svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M8 1l1.7 4.3L14 7l-4.3 1.7L8 13l-1.7-4.3L2 7l4.3-1.7z" fill="currentColor"/></svg>' + label + '</button>';
  };

  M.rnd = function (i) { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  M.mix = function (hex, to, k) {
    const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
    const a = p(hex), b = p(to);
    return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * k).toString(16).padStart(2, '0')).join('');
  };

  /* Sunflower layout: n points filling a disc of radius R, centre first. */
  M.phyllo = function (n, R) {
    const out = [];
    for (let i = 0; i < n; i++) { const r = R * Math.sqrt((i + 0.5) / n), a = i * 2.39996323; out.push([r * Math.cos(a), r * Math.sin(a), r / R]); }
    return out;
  };

  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2))); else ctx.rect(x, y, w, h);
  }

  function pillar(ctx, x, yb, w, h, on, glow, night) {
    const x0 = x - w / 2, yt = yb - h, r = Math.min(w * 0.42, h / 2);
    if (!on) {
      ctx.fillStyle = night ? 'rgba(140,165,255,.15)' : 'rgba(60,84,220,.11)';
      ctx.strokeStyle = night ? 'rgba(255,255,255,.2)' : 'rgba(60,84,220,.2)';
      ctx.lineWidth = 1;
      rr(ctx, x0, yt, w, h, r); ctx.fill(); ctx.stroke();
      return;
    }
    const g = ctx.createLinearGradient(0, yb, 0, yt);
    g.addColorStop(0, '#2c57ff'); g.addColorStop(0.2, '#4672ff');
    g.addColorStop(0.22, '#8559f0'); g.addColorStop(0.42, '#a174f7');
    g.addColorStop(0.44, '#ff4326'); g.addColorStop(0.72, '#ff6d2b');
    g.addColorStop(0.74, '#ffab1c'); g.addColorStop(1, '#ffd24d');
    if (glow > 0) { ctx.shadowColor = 'rgba(255,196,96,.95)'; ctx.shadowBlur = 22 * glow; }
    ctx.fillStyle = g;
    rr(ctx, x0, yt, w, h, r); ctx.fill();
    ctx.shadowBlur = 0;
    if (h > r * 2.4) {
      ctx.fillStyle = 'rgba(255,255,255,.26)';
      rr(ctx, x0 + w * 0.15, yt + r * 0.9, w * 0.18, h - r * 1.8, w * 0.09); ctx.fill();
      ctx.fillStyle = 'rgba(30,10,90,.13)';
      rr(ctx, x0 + w * 0.7, yt + r * 0.9, w * 0.17, h - r * 1.8, w * 0.08); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,240,170,.95)';
    ctx.beginPath(); ctx.ellipse(x, yt + r * 0.72, w * 0.33, r * 0.4, 0, 0, Math.PI * 2); ctx.fill();
  }

  /* The year as a ring of 52 pillars, one per week, lit up to t. */
  M.drawRing = function (cv, t) {
    const W = cv.clientWidth, H = cv.clientHeight;
    if (!W || !H) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const night = M.isNight();
    const rx = Math.min(W * 0.41, H * 0.92), ry = rx * 0.4;
    const hMax = Math.min(H * 0.34, rx * 0.48);
    const cx = W / 2, cy = hMax + (H - hMax - ry) * 0.5;
    const N = 52, lit = t * N, TAU = Math.PI * 2;

    const bars = [];
    for (let i = 0; i < N; i++) {
      const a = Math.PI / 2 + (i + 0.5) / N * TAU, d = Math.sin(a), s = 0.76 + 0.24 * (d + 1) / 2;
      bars.push({ i, d, x: cx + rx * Math.cos(a), y: cy + ry * d, w: rx * 0.121 * 0.8 * s, h: hMax * (0.5 + 0.34 * M.rnd(i) + 0.16 * Math.sin(i / N * Math.PI)) * s });
    }
    bars.sort((p, q) => p.d - q.d);
    const draw = b => {
      const g = M.clamp(lit - b.i, 0, 1);
      if (g <= 0) { pillar(ctx, b.x, b.y, b.w, b.h, false, 0, night); return; }
      pillar(ctx, b.x, b.y, b.w, Math.max(b.w * 0.9, b.h * g), true, t < 1 ? M.clamp(1 - (lit - b.i) / 3, 0, 1) : 0, night);
    };

    /* floor glow */
    const fg = ctx.createRadialGradient(cx, cy, 0, cx, cy, rx);
    fg.addColorStop(0, night ? 'rgba(120,160,255,.42)' : 'rgba(255,255,255,.75)');
    fg.addColorStop(1, 'rgba(120,160,255,0)');
    ctx.save(); ctx.translate(cx, cy); ctx.scale(1, ry / rx); ctx.translate(-cx, -cy);
    ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(cx, cy, rx, 0, TAU); ctx.fill(); ctx.restore();

    bars.filter(b => b.d < 0).forEach(draw);

    /* inner dotted ring */
    const DN = 44;
    for (let j = 0; j < DN; j++) {
      const a = Math.PI / 2 + (j + 0.5) / DN * TAU, on = (j + 0.5) / DN <= t;
      const x = cx + rx * 0.66 * Math.cos(a), y = cy + ry * 0.66 * Math.sin(a), r = rx * 0.011 * (0.8 + 0.3 * (Math.sin(a) + 1) / 2);
      ctx.beginPath(); ctx.arc(x, y, Math.max(1.4, r), 0, TAU);
      if (on) { ctx.shadowColor = 'rgba(255,255,255,.9)'; ctx.shadowBlur = 8; ctx.fillStyle = night ? '#fff' : '#ffb347'; }
      else { ctx.shadowBlur = 0; ctx.fillStyle = night ? 'rgba(255,255,255,.26)' : 'rgba(40,60,200,.22)'; }
      ctx.fill();
    }
    ctx.shadowBlur = 0;

    /* the year */
    const fs = rx * 0.4, ty = cy - ry * 0.18;
    ctx.font = '700 ' + fs + 'px Geist, "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.save(); ctx.translate(cx, ty + fs * 0.04); ctx.scale(1, -0.5); ctx.globalAlpha = night ? 0.13 : 0.1;
    ctx.fillStyle = night ? '#fff' : '#2b3fd6'; ctx.fillText(String(M.YEAR), 0, 0); ctx.restore();
    for (let k = 5; k >= 1; k--) { ctx.fillStyle = night ? 'rgba(150,182,255,.55)' : 'rgba(126,146,255,.55)'; ctx.fillText(String(M.YEAR), cx, ty + k * fs * 0.014); }
    ctx.shadowColor = night ? 'rgba(200,220,255,.9)' : 'rgba(255,255,255,.9)'; ctx.shadowBlur = fs * 0.22;
    ctx.fillStyle = night ? '#fff' : '#2b3fd6';
    ctx.fillText(String(M.YEAR), cx, ty);
    ctx.shadowBlur = 0;

    bars.filter(b => b.d >= 0).forEach(draw);
  };
})(window.M27);
