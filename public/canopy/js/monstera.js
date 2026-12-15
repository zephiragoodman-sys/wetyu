// Background foliage: realistic Monstera deliciosa leaves drawn as SVG.
// Each leaf has a heart-shaped blade, deep splits from the edge toward the midrib,
// rows of oval holes near the midrib, a pale midrib, side veins, glossy shading and a soft shadow.
(function (root) {
  'use strict';

  function rng(seed) { return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }
  const f = (n) => n.toFixed(1);

  // Leaf in local coordinates: petiole joins at (0,0), tip at (0,-L).
  function leaf(id, L, seed, tone) {
    const r = rng(seed);
    const W = L * (0.40 + r() * 0.05); // half width
    // Blade outline (right half, then mirrored).
    const R = [
      [0, -L],
      [W * 0.62, -L * 0.97, W * 1.04, -L * 0.70, W * 1.02, -L * 0.36],
      [W * 1.0, -L * 0.04, W * 0.74, L * 0.17, W * 0.36, L * 0.13],
      [W * 0.16, L * 0.10, W * 0.05, L * 0.04, 0, 0],
    ];
    const mirror = (p) => p.map((v, i) => (i % 2 === 0 ? -v : v));
    let outline = `M${f(R[0][0])} ${f(R[0][1])}`;
    for (let i = 1; i < R.length; i++) outline += ` C${R[i].map(f).join(' ')}`;
    // back up the left side in reverse
    const Lft = [[0, 0], ...R.slice(1).map(mirror)];
    // reverse cubic segments for left side
    const segs = [];
    let prev = [-R[0][0], R[0][1]];
    for (let i = 1; i < R.length; i++) { const m = mirror(R[i]); segs.push({ from: prev, c1: [m[0], m[1]], c2: [m[2], m[3]], to: [m[4], m[5]] }); prev = [m[4], m[5]]; }
    for (let i = segs.length - 1; i >= 0; i--) { const s = segs[i]; outline += ` C${f(s.c2[0])} ${f(s.c2[1])} ${f(s.c1[0])} ${f(s.c1[1])} ${f(s.from[0])} ${f(s.from[1])}`; }
    outline += 'Z';
    void Lft;

    // Splits between broad segments, veins down the middle of each segment, oval holes near the midrib.
    let cuts = '', veins = '', edges = '', bands = '';
    const n = 5 + Math.floor(r() * 3);
    const angAt = (t) => (0.72 + (1 - t) * 0.95);           // radians from the midrib; flatter toward the base
    const pathAlong = (t, side, s0, s1, off) => {           // a curved line leaving the midrib, bowing toward the tip
      const my = -L * t, a = angAt(t);
      const dx = Math.sin(a) * side, dy = -Math.cos(a);
      const p0 = [dx * s0, my + dy * s0];
      const p1 = [dx * s1, my + dy * s1 - W * 0.1 * (1 - t)];
      const c = [dx * (s0 + s1) * 0.5, my + dy * (s0 + s1) * 0.5 - W * 0.04];
      const nx = -dy, ny = dx;
      return { p0, p1, c, nx, ny, a, off };
    };
    for (const side of [-1, 1]) {
      const ts = [];
      for (let i = 0; i < n; i++) ts.push(0.04 + ((i + 0.5 + (r() - 0.5) * 0.35) / n) * 0.86);
      ts.forEach((t, i) => {
        const depth = W * (0.16 + r() * 0.3);
        const q = pathAlong(t, side, depth, W * 1.7);
        const g0 = L * 0.002, g1 = L * (0.018 + r() * 0.02);
        const P = (pt, k) => `${f(pt[0] + q.nx * k)} ${f(pt[1] + q.ny * k)}`;
        const cut = `M${P(q.p0, g0)} Q${P(q.c, g1 * 0.8)} ${P(q.p1, g1 * 2)} L${P(q.p1, -g1 * 2)} Q${P(q.c, -g1 * 0.8)} ${P(q.p0, -g0)}Z`;
        if (!(t > 0.84 && r() < 0.5)) { cuts += `<path d="${cut}"/>`; edges += `<path d="${cut}"/>`; }
        // vein + light band in the middle of the segment above this split
        const tn = i + 1 < ts.length ? ts[i + 1] : Math.min(0.97, t + 0.8 / n);
        const tv = (t + tn) / 2;
        const v = pathAlong(tv, side, 0, W * 1.08);
        const vd = `M${f(v.p0[0])} ${f(v.p0[1])} Q${f(v.c[0])} ${f(v.c[1])} ${f(v.p1[0])} ${f(v.p1[1])}`;
        veins += `<path d="${vd}"/>`;
        bands += `<path d="${vd}" stroke-width="${f(L * (0.035 + r() * 0.03))}" stroke-opacity="${(0.05 + r() * 0.07).toFixed(2)}"/>`;
        // holes: one or two in a row beside the midrib
        if (r() < 0.8 && tv < 0.86) {
          const hv = pathAlong(tv, side, 0, W);
          const at = (k) => [hv.p0[0] + (hv.c[0] - hv.p0[0]) * k * 2, hv.p0[1] + (hv.c[1] - hv.p0[1]) * k * 2];
          const h1 = at(0.12 + r() * 0.08), rot = (side * (q.a * 180 / Math.PI)) - 90 * side;
          cuts += `<ellipse cx="${f(h1[0])}" cy="${f(h1[1])}" rx="${f(L * (0.022 + r() * 0.022))}" ry="${f(L * (0.009 + r() * 0.006))}" transform="rotate(${f(rot)} ${f(h1[0])} ${f(h1[1])})"/>`;
          if (r() < 0.4) { const h2 = at(0.3 + r() * 0.06); cuts += `<ellipse cx="${f(h2[0])}" cy="${f(h2[1])}" rx="${f(L * (0.012 + r() * 0.01))}" ry="${f(L * 0.007)}" transform="rotate(${f(rot)} ${f(h2[0])} ${f(h2[1])})"/>`; }
        }
      });
    }

    const [d1, d2, hi] = tone;
    const defs = `
      <linearGradient id="${id}-g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="${hi}"/><stop offset="0.45" stop-color="${d1}"/><stop offset="1" stop-color="${d2}"/>
      </linearGradient>
      <radialGradient id="${id}-sh" cx="0.35" cy="0.3" r="0.7">
        <stop offset="0" stop-color="#ffffff" stop-opacity="0.10"/><stop offset="0.55" stop-color="#ffffff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.45"/>
      </radialGradient>
      <radialGradient id="${id}-gloss" cx="0.62" cy="0.38" r="0.32" gradientTransform="rotate(-30 0.62 0.38) scale(1 0.55)">
        <stop offset="0" stop-color="#e8ffe8" stop-opacity="0.18"/><stop offset="1" stop-color="#e8ffe8" stop-opacity="0"/>
      </radialGradient>
      <mask id="${id}-m" maskUnits="userSpaceOnUse" x="${f(-W * 1.6)}" y="${f(-L * 1.1)}" width="${f(W * 3.2)}" height="${f(L * 1.4)}">
        <path d="${outline}" fill="#fff"/><g fill="#000">${cuts}</g>
      </mask>`;
    const body = `
      <path d="M0 0 C ${f(W * 0.05)} ${f(L * 0.4)}, ${f(-W * 0.1)} ${f(L * 0.8)}, ${f(-W * 0.05)} ${f(L * 1.6)}" fill="none" stroke="${d2}" stroke-width="${f(L * 0.03)}" stroke-linecap="round"/>
      <path d="M0 0 C ${f(W * 0.05)} ${f(L * 0.4)}, ${f(-W * 0.1)} ${f(L * 0.8)}, ${f(-W * 0.05)} ${f(L * 1.6)}" fill="none" stroke="${hi}" stroke-opacity="0.25" stroke-width="${f(L * 0.008)}" stroke-linecap="round" transform="translate(${f(-L * 0.006)} 0)"/>
      <g mask="url(#${id}-m)">
        <path d="${outline}" fill="url(#${id}-g)"/>
        <g fill="none" stroke="${hi}" stroke-linecap="round">${bands}</g>
        <path d="${outline}" fill="url(#${id}-sh)"/>
        <path d="${outline}" fill="url(#${id}-gloss)"/>
        <g fill="none" stroke="#000" stroke-opacity="0.3" stroke-width="${f(L * 0.012)}" stroke-linejoin="round">${edges}</g>
        <path d="${outline}" fill="none" stroke="#000" stroke-opacity="0.35" stroke-width="${f(L * 0.01)}"/>
        <g fill="none" stroke="${hi}" stroke-opacity="0.32" stroke-width="${f(L * 0.0045)}" stroke-linecap="round">${veins}</g>
        <path d="M${f(-L * 0.004)} ${f(L * 0.02)} Q ${f(W * 0.03)} ${f(-L * 0.5)} 0 ${f(-L * 0.97)}" fill="none" stroke="#000" stroke-opacity="0.35" stroke-width="${f(L * 0.02)}" stroke-linecap="round"/>
        <path d="M0 ${f(L * 0.02)} Q ${f(W * 0.04)} ${f(-L * 0.5)} 0 ${f(-L * 0.97)}" fill="none" stroke="${hi}" stroke-opacity="0.6" stroke-width="${f(L * 0.011)}" stroke-linecap="round"/>
      </g>`;
    return { defs, body };
  }

  const TONES = [
    ['#245c33', '#0a2214', '#6fae6a'],
    ['#2a6438', '#0b2616', '#7dbb74'],
    ['#1e4f2c', '#071a0e', '#5f9c5d'],
  ];

  function drawMonsteras(svg) {
    const w = root.innerWidth, h = root.innerHeight;
    const S = Math.max(w, h);
    // [x, y, length, rotation (deg), seed, tone, opacity, blur]
    const place = [
      [w * 0.04, h * 1.06, S * 0.36, 40, 11, 2, 0.6, 2.2],     // back, bottom-left
      [w * -0.02, h * 0.80, S * 0.30, 64, 23, 0, 0.8, 0],      // front, bottom-left
      [w * 1.03, h * 1.0, S * 0.40, -44, 37, 1, 0.75, 0],      // bottom-right
      [w * 0.02, h * -0.04, S * 0.24, 128, 61, 0, 0.38, 1.4],   // top-left, behind the greeting
      [w * 0.99, h * -0.02, S * 0.22, -140, 41, 2, 0.45, 1.8], // top-right, behind the clock
      [w * 0.29, h * 0.80, S * 0.17, 34, 53, 1, 0.55, 1.2],    // peeking in beside the sphere, left
      [w * 0.73, h * 0.36, S * 0.15, -58, 71, 2, 0.4, 2.0],    // peeking in beside the sphere, right
    ];
    let defs = `<filter id="leaf-shadow" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="${f(S * 0.006)}" stdDeviation="${f(S * 0.008)}" flood-color="#000" flood-opacity="0.6"/></filter>`;
    let out = '';
    place.forEach(([x, y, L, rot, seed, tone, op, blur], i) => {
      const lf = leaf('lf' + i, L, seed, TONES[tone]);
      if (blur) defs += `<filter id="lb${i}"><feGaussianBlur stdDeviation="${blur}"/></filter>`;
      defs += lf.defs;
      out += `<g transform="translate(${f(x)} ${f(y)}) rotate(${rot})" opacity="${op}" filter="url(#${blur ? 'lb' + i : 'leaf-shadow'})">${lf.body}</g>`;
    });
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.innerHTML = `<defs>${defs}</defs>${out}`;
  }

  root.drawMonsteras = drawMonsteras;
})(window);
