// The "neural canopy": a slowly turning sphere of glowing nodes joined by fine threads.
// Each habit owns a cluster of nodes in its own color; a cluster glows brighter as that habit fills up.
(function (root) {
  'use strict';

  const TAU = Math.PI * 2;

  function hexToRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  // Seeded random so the sphere has the same shape every visit.
  function rng(seed) { return () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }; }

  function createSphere(canvas, opts) {
    const ctx = canvas.getContext('2d');
    const rand = rng(20261215);
    const groups = opts.groups; // [{ id, color, weight }]
    const extra = [{ id: 'ambient-gold', color: '#f3d9a4' }, { id: 'ambient-sage', color: '#a9c6a0' }, { id: 'ambient-lilac', color: '#b9a7e6' }];
    const all = [...groups, ...extra];
    const reduced = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Cluster centers spread over the sphere.
    const centers = all.map((g, i) => {
      const phi = Math.acos(1 - 2 * (i + 0.5) / all.length), th = i * 2.39996;
      return [Math.sin(phi) * Math.cos(th), Math.cos(phi), Math.sin(phi) * Math.sin(th)];
    });

    const N = opts.count || 460;
    const nodes = [];
    for (let i = 0; i < N; i++) {
      const gi = i < N * 0.78 ? i % groups.length : groups.length + (i % extra.length);
      const c = centers[gi];
      // Random direction pulled toward the cluster center.
      let x = rand() * 2 - 1, y = rand() * 2 - 1, z = rand() * 2 - 1;
      const pull = 0.55 + rand() * 0.6;
      x = x + c[0] * pull * 1.6; y = y + c[1] * pull * 1.6; z = z + c[2] * pull * 1.6;
      const len = Math.hypot(x, y, z) || 1;
      const r = Math.pow(rand(), 0.55); // denser toward the middle, like a seed head
      nodes.push({
        x: (x / len) * r, y: (y / len) * r, z: (z / len) * r,
        g: gi, size: 0.4 + Math.pow(rand(), 5) * 2.2, tw: rand() * TAU,
      });
    }
    // A bright core.
    for (let i = 0; i < 40; i++) {
      const a = rand() * TAU, b = Math.acos(rand() * 2 - 1), r = rand() * 0.18;
      nodes.push({ x: Math.sin(b) * Math.cos(a) * r, y: Math.cos(b) * r, z: Math.sin(b) * Math.sin(a) * r, g: groups.length, size: 0.6 + rand() * 1.0, tw: rand() * TAU });
    }

    // Threads: each node links to its nearest neighbours.
    const edges = [];
    const seen = new Set();
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      const near = [];
      for (let j = 0; j < nodes.length; j++) {
        if (i === j) continue;
        const b = nodes[j];
        const d = (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2;
        if (d < 0.06) near.push([d, j]);
      }
      near.sort((p, q) => p[0] - q[0]);
      for (const [, j] of near.slice(0, 3)) {
        const k = i < j ? i + ':' + j : j + ':' + i;
        if (!seen.has(k)) { seen.add(k); edges.push([i, j]); }
      }
    }

    // Pre-rendered glow sprites per color.
    const sprites = all.map((g) => {
      const s = document.createElement('canvas'); s.width = s.height = 64;
      const c = s.getContext('2d'); const [r, gg, b] = hexToRgb(g.color);
      const grd = c.createRadialGradient(32, 32, 0, 32, 32, 32);
      grd.addColorStop(0, `rgba(${r},${gg},${b},0.9)`);
      grd.addColorStop(0.3, `rgba(${r},${gg},${b},0.3)`);
      grd.addColorStop(0.6, `rgba(${r},${gg},${b},0.06)`);
      grd.addColorStop(1, `rgba(${r},${gg},${b},0)`);
      c.fillStyle = grd; c.fillRect(0, 0, 64, 64);
      return s;
    });
    const rgb = all.map((g) => hexToRgb(g.color));

    let level = all.map(() => 0.55); // brightness per group, 0..1
    let target = level.slice();
    let rotY = 0, rotX = -0.32, velY = reduced ? 0.0006 : 0.0022;
    let dragging = false, lastX = 0, lastY = 0, hover = false;
    const pulses = [];
    let W = 0, H = 0, dpr = 1, running = true, raf = 0, lastT = 0;

    function resize() {
      const r = canvas.getBoundingClientRect();
      dpr = Math.min(2, root.devicePixelRatio || 1);
      W = r.width; H = r.height;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function setLevels(map) {
      // map: { habitId: 0..1 }
      target = all.map((g, i) => (map[g.id] !== undefined ? 0.28 + 0.72 * map[g.id] : (i >= groups.length ? 0.5 : 0.4)));
    }

    function burst(id) {
      const gi = all.findIndex((g) => g.id === id);
      if (gi < 0) return;
      level[gi] = Math.min(1.6, level[gi] + 0.8);
      let made = 0;
      for (let tries = 0; tries < 400 && made < 14; tries++) {
        const e = edges[(Math.random() * edges.length) | 0];
        if (nodes[e[0]].g === gi || nodes[e[1]].g === gi) { pulses.push({ e, t: 0, sp: 0.012 + Math.random() * 0.02, gi }); made++; }
      }
    }

    function frame(t) {
      raf = root.requestAnimationFrame(frame);
      if (!running) return;
      const dt = Math.min(50, t - (lastT || t)); lastT = t;
      if (!dragging) rotY += velY * (dt / 16) * (hover ? 0.45 : 1);
      for (let i = 0; i < level.length; i++) level[i] += (target[i] - level[i]) * 0.04;

      ctx.clearRect(0, 0, W, H);
      const cx = W / 2, cy = H / 2;
      const R = Math.min(W, H) * 0.36;

      // Dial: faint circle with tick marks.
      ctx.save();
      ctx.strokeStyle = 'rgba(214, 196, 150, 0.10)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(cx, cy, R * 1.33, 0, TAU); ctx.stroke();
      for (let i = 0; i < 120; i++) {
        const a = (i / 120) * TAU + rotY * 0.15;
        const long = i % 10 === 0;
        const r1 = R * 1.36, r2 = R * (long ? 1.44 : 1.39);
        ctx.strokeStyle = long ? 'rgba(230, 200, 140, 0.35)' : 'rgba(230, 200, 140, 0.14)';
        ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2); ctx.stroke();
      }
      // Core glow.
      const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 0.9);
      core.addColorStop(0, 'rgba(245, 214, 150, 0.10)'); core.addColorStop(0.5, 'rgba(180, 150, 100, 0.03)'); core.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = core; ctx.beginPath(); ctx.arc(cx, cy, R * 0.9, 0, TAU); ctx.fill();
      ctx.restore();

      // Project.
      const cY = Math.cos(rotY), sY = Math.sin(rotY), cX = Math.cos(rotX), sX = Math.sin(rotX);
      const P = new Array(nodes.length);
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        let x = n.x * cY - n.z * sY, z = n.x * sY + n.z * cY;
        let y = n.y * cX - z * sX; z = n.y * sX + z * cX;
        const persp = 2.6 / (2.6 + z);
        P[i] = [cx + x * R * persp, cy + y * R * persp, z, persp];
      }

      ctx.globalCompositeOperation = 'lighter';
      // Threads.
      ctx.lineWidth = 0.7;
      for (const [a, b] of edges) {
        const pa = P[a], pb = P[b];
        const depth = 1 - ((pa[2] + pb[2]) / 2 + 1) / 2; // 1 = front
        const ga = nodes[a].g, c = rgb[ga];
        const alpha = (0.07 + depth * 0.28) * Math.min(1.2, level[ga]);
        ctx.strokeStyle = `rgba(${c[0]},${c[1]},${c[2]},${alpha.toFixed(3)})`;
        ctx.beginPath(); ctx.moveTo(pa[0], pa[1]); ctx.lineTo(pb[0], pb[1]); ctx.stroke();
      }
      // Nodes.
      const tw = t / 900;
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i], p = P[i];
        const depth = 1 - (p[2] + 1) / 2;
        const lv = level[n.g];
        // Crisp points: a solid dot, a bright pin-sharp center, and only a faint tight halo on the larger ones.
        const s = (0.7 + n.size * 0.9) * p[3] * (0.9 + 0.1 * Math.sin(tw + n.tw)) * (0.75 + lv * 0.35);
        const c = rgb[n.g];
        const a = Math.min(1, (0.3 + depth * 0.7) * (0.45 + lv * 0.7));
        if (n.size > 1.4) {
          ctx.globalAlpha = a * 0.35;
          ctx.drawImage(sprites[n.g], p[0] - s * 3, p[1] - s * 3, s * 6, s * 6);
        }
        ctx.globalAlpha = a;
        ctx.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`;
        ctx.beginPath(); ctx.arc(p[0], p[1], s, 0, TAU); ctx.fill();
        if (s > 1.3) { ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.arc(p[0], p[1], s * 0.45, 0, TAU); ctx.fill(); }
      }
      // Pulses travelling along threads.
      if (!reduced && Math.random() < 0.08 && pulses.length < 40) {
        const e = edges[(Math.random() * edges.length) | 0];
        pulses.push({ e, t: 0, sp: 0.01 + Math.random() * 0.02, gi: nodes[e[0]].g });
      }
      for (let i = pulses.length - 1; i >= 0; i--) {
        const pu = pulses[i]; pu.t += pu.sp * (dt / 16);
        if (pu.t >= 1) { pulses.splice(i, 1); continue; }
        const pa = P[pu.e[0]], pb = P[pu.e[1]];
        const x = pa[0] + (pb[0] - pa[0]) * pu.t, y = pa[1] + (pb[1] - pa[1]) * pu.t;
        ctx.globalAlpha = Math.sin(pu.t * Math.PI);
        const pc = rgb[pu.gi]; ctx.fillStyle = `rgb(${pc[0]},${pc[1]},${pc[2]})`; ctx.beginPath(); ctx.arc(x, y, 1.6, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 0.8, 0, TAU); ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }

    canvas.addEventListener('pointerdown', (e) => { dragging = true; lastX = e.clientX; lastY = e.clientY; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      rotY += (e.clientX - lastX) * 0.006; rotX = Math.max(-1.2, Math.min(1.2, rotX + (e.clientY - lastY) * 0.004));
      lastX = e.clientX; lastY = e.clientY;
    });
    const stop = () => { dragging = false; };
    canvas.addEventListener('pointerup', stop); canvas.addEventListener('pointercancel', stop);
    canvas.addEventListener('pointerenter', () => { hover = true; });
    canvas.addEventListener('pointerleave', () => { hover = false; });
    document.addEventListener('visibilitychange', () => { running = !document.hidden; lastT = 0; });
    root.addEventListener('resize', resize);

    resize();
    raf = root.requestAnimationFrame(frame);
    return { setLevels, burst, resize, stats: { nodes: nodes.length, edges: edges.length } };
  }

  root.createSphere = createSphere;
})(window);
