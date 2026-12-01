/* The 1st Citizen — isometric renderer. Everything is drawn procedurally on a 2D canvas. */
(function () {
  'use strict';
  const G = window.G, N = G.N, B = G.BUILD, ZH = G.ZH, GOODS = G.GOODS;
  let ctx = null, W = 0, H = 0, DPR = 1, cv = null;
  const cam = G.cam = { x: 0, y: N * 16, z: 1 };
  let ox = 0, oy = 0, time = 0, fdt = 0, night = 0, vs = 0, iconMode = false, curLit = false, running = true;
  const lights = [], parts = [], floaters = [];
  G.nightOn = true;

  /* ---------- colour helpers ---------- */
  const shadeC = new Map();
  function shade(c, f) {
    const k = c + f; let v = shadeC.get(k); if (v) return v;
    const n = parseInt(c.slice(1), 16), m = x => Math.max(0, Math.min(255, x * f)) | 0;
    v = 'rgb(' + m((n >> 16) & 255) + ',' + m((n >> 8) & 255) + ',' + m(n & 255) + ')'; shadeC.set(k, v); return v;
  }
  const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const lerp3 = (a, b, f, k) => 'rgb(' + (((a[0] + (b[0] - a[0]) * f) * k) | 0) + ',' + (((a[1] + (b[1] - a[1]) * f) * k) | 0) + ',' + (((a[2] + (b[2] - a[2]) * f) * k) | 0) + ')';
  const PAL = [
    [[128, 186, 88], [110, 172, 76], [166, 162, 82], [228, 234, 238]],   // grass
    [[70, 146, 196], [62, 138, 190], [66, 132, 178], [132, 176, 204]],   // water
    [[100, 152, 72], [86, 142, 62], [142, 132, 68], [212, 222, 228]],    // forest floor
    [[152, 152, 142], [150, 150, 140], [150, 146, 134], [206, 210, 214]],// stone
    [[122, 116, 122], [120, 114, 120], [122, 112, 112], [190, 192, 200]],// ore
    [[104, 160, 62], [92, 150, 56], [150, 134, 62], [214, 224, 230]]     // fertile
  ];
  let pal = [];

  /* ---------- iso primitives (local tile coords, z in storeys) ---------- */
  const X = (x, y) => ((x + ox) - (y + oy)) * 32;
  const Y = (x, y, z) => ((x + ox) + (y + oy)) * 16 - z * ZH;
  function poly(col, a) {
    ctx.fillStyle = col; ctx.strokeStyle = col; ctx.beginPath(); ctx.moveTo(X(a[0], a[1]), Y(a[0], a[1], a[2]));
    for (let i = 3; i < a.length; i += 3) ctx.lineTo(X(a[i], a[i + 1]), Y(a[i], a[i + 1], a[i + 2]));
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  function line(col, w, a) {
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(X(a[0], a[1]), Y(a[0], a[1], a[2]));
    for (let i = 3; i < a.length; i += 3) ctx.lineTo(X(a[i], a[i + 1]), Y(a[i], a[i + 1], a[i + 2]));
    ctx.stroke(); ctx.lineWidth = 0.7;
  }
  function box(x0, y0, x1, y1, z0, z1, col, top) {
    poly(shade(col, 0.86), [x0, y1, z0, x1, y1, z0, x1, y1, z1, x0, y1, z1]);
    poly(shade(col, 0.66), [x1, y1, z0, x1, y0, z0, x1, y0, z1, x1, y1, z1]);
    poly(shade(top || col, 1.06), [x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1]);
  }
  function roofX(x0, y0, x1, y1, z, h, col, wall) {
    const ym = (y0 + y1) / 2;
    poly(shade(col, 0.72), [x0, y0, z, x1, y0, z, x1, ym, z + h, x0, ym, z + h]);
    poly(shade(wall, 0.66), [x1 - 0.06, y0 + 0.06, z, x1 - 0.06, y1 - 0.06, z, x1 - 0.06, ym, z + h - 0.06]);
    poly(shade(col, 1), [x0, y1, z, x1, y1, z, x1, ym, z + h, x0, ym, z + h]);
  }
  function roofY(x0, y0, x1, y1, z, h, col, wall) {
    const xm = (x0 + x1) / 2;
    poly(shade(col, 0.9), [x0, y0, z, x0, y1, z, xm, y1, z + h, xm, y0, z + h]);
    poly(shade(wall, 0.86), [x0 + 0.06, y1 - 0.06, z, x1 - 0.06, y1 - 0.06, z, xm, y1 - 0.06, z + h - 0.06]);
    poly(shade(col, 0.7), [x1, y0, z, x1, y1, z, xm, y1, z + h, xm, y0, z + h]);
  }
  function pyramid(x0, y0, x1, y1, z, h, col) {
    const xm = (x0 + x1) / 2, ym = (y0 + y1) / 2, t = z + h;
    poly(shade(col, 0.8), [x0, y0, z, x1, y0, z, xm, ym, t]); poly(shade(col, 0.85), [x0, y0, z, x0, y1, z, xm, ym, t]);
    poly(shade(col, 1), [x0, y1, z, x1, y1, z, xm, ym, t]); poly(shade(col, 0.68), [x1, y1, z, x1, y0, z, xm, ym, t]);
  }
  const WIN_DAY = '#41566b', WIN_LIT = '#ffd978';
  function winCol(c, lx, ly) {
    if (c !== true) return c;
    if (night > 0.35 && curLit) { if (!iconMode) lights.push(lx, ly, 15); return WIN_LIT; }
    return WIN_DAY;
  }
  function winL(x0, x1, z0, z1, y, c) { poly(winCol(c, X((x0 + x1) / 2, y), Y((x0 + x1) / 2, y, (z0 + z1) / 2)), [x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1]); }
  function winR(y0, y1, z0, z1, x, c) { poly(winCol(c, X(x, (y0 + y1) / 2), Y(x, (y0 + y1) / 2, (z0 + z1) / 2)), [x, y0, z0, x, y1, z0, x, y1, z1, x, y0, z1]); }
  function pad(s, col) { poly(col, [0.03, 0.03, 0, s - 0.03, 0.03, 0, s - 0.03, s - 0.03, 0, 0.03, s - 0.03, 0]); }
  const ground = c => vs === 3 ? '#dfe5e8' : c;
  function smoke(x, y, z, rate, col) {
    if (iconMode || !running || Math.random() > rate * fdt * 6) return;
    parts.push({ x: X(x, y), y: Y(x, y, z), vx: 5 + Math.random() * 4, vy: -11 - Math.random() * 5, life: 0, max: 2.4 + Math.random(), s: 2.5, col: col || '225,225,225' });
  }
  function glow(x, y, z, r) { if (!iconMode && night > 0.2) lights.push(X(x, y), Y(x, y, z), r); }
  function flag(x, y, z0, z1, col) {
    line('#5a4630', 1.2, [x, y, z0, x, y, z1]);
    const sx = X(x, y), sy = Y(x, y, z1), a = Math.sin(time * 4) * 2, b = Math.sin(time * 4 + 1.3) * 2;
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(sx + 6, sy + a, sx + 13, sy + 2 + b);
    ctx.lineTo(sx + 13, sy + 9 + b); ctx.quadraticCurveTo(sx + 6, sy + 7 + a, sx, sy + 7); ctx.fill();
  }
  function wheel(cx, cy, r, ang, n, sails) {   // spins in the left-face plane
    ctx.save(); ctx.translate(cx, cy); ctx.transform(1, 0.5, 0, 1, 0, 0); ctx.rotate(ang);
    for (let i = 0; i < n; i++) {
      ctx.rotate(Math.PI * 2 / n); ctx.fillStyle = '#5f4329'; ctx.fillRect(-1, -1, r, 2);
      if (sails) { ctx.fillStyle = 'rgba(244,236,218,.96)'; ctx.fillRect(r * 0.22, 1, r * 0.78, 7); ctx.strokeStyle = '#8a6a48'; ctx.lineWidth = 0.5; ctx.strokeRect(r * 0.22, 1, r * 0.78, 7); }
    }
    if (!sails) { ctx.strokeStyle = '#5f4329'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.stroke(); }
    ctx.fillStyle = '#3d2b1a'; ctx.beginPath(); ctx.arc(0, 0, 2.2, 0, 7); ctx.fill(); ctx.restore(); ctx.lineWidth = 0.7;
  }
  function crate(x, y, s, col) { box(x, y, x + s, y + s, 0, s * 1.1, col); }

  /* ---------- building art ---------- */
  const D = {};
  const ROOF = ['#b5533c', '#a8492f', '#c0623f', '#9c4a3a'], THATCH = ['#c9a651', '#bf9a48', '#d1ae5c', '#b8934a'], SLATE = ['#55708c', '#4d6682', '#637b92', '#5a6a86'];
  D.house = b => {
    const L = b.level || 1, v = (b.id * 7) % 4; curLit = b.pop > 0;
    pad(2, ground(L === 1 ? '#93835c' : '#7daa58'));
    if (L === 1) {
      box(0.55, 0.5, 1.5, 1.45, 0, 0.6, '#a58560'); roofX(0.45, 0.4, 1.6, 1.55, 0.6, 0.5, THATCH[v], '#a58560');
      winL(0.9, 1.12, 0, 0.38, 1.45, '#4a3524'); winR(0.8, 1.05, 0.22, 0.45, 1.5, true); box(0.22, 1.5, 0.5, 1.75, 0, 0.14, '#7a5533');
    } else if (L === 2) {
      box(0.4, 0.45, 1.6, 1.5, 0, 0.8, '#e8dcc3'); roofX(0.3, 0.35, 1.7, 1.6, 0.8, 0.6, ROOF[v], '#e8dcc3');
      box(1.15, 0.62, 1.33, 0.8, 1.0, 1.55, '#8c6b5a'); if (curLit) smoke(1.24, 0.71, 1.6, 0.25);
      winL(0.55, 0.8, 0.3, 0.6, 1.5, true); winL(0.92, 1.14, 0, 0.45, 1.5, '#5a3d28'); winL(1.25, 1.48, 0.3, 0.6, 1.5, true);
      winR(0.75, 1.05, 0.3, 0.6, 1.6, true); box(0.15, 1.62, 0.9, 1.82, 0, 0.07, vs === 3 ? '#cdd6d8' : '#5f9a45');
    } else if (L === 3) {
      box(0.35, 0.4, 1.65, 1.55, 0, 1.45, '#ede3cc');
      winL(0.35, 1.65, 0.7, 0.77, 1.55, '#6b4a2f'); winR(0.4, 1.55, 0.7, 0.77, 1.65, '#523822');
      roofY(0.25, 0.3, 1.75, 1.65, 1.45, 0.7, ROOF[(v + 1) % 4], '#ede3cc');
      box(0.5, 0.62, 0.68, 0.8, 1.75, 2.3, '#8c6b5a'); if (curLit) smoke(0.59, 0.71, 2.35, 0.3);
      for (const z of [0.2, 0.92]) { winL(0.5, 0.74, z, z + 0.36, 1.55, true); winL(1.28, 1.52, z, z + 0.36, 1.55, true); winR(0.6, 0.86, z, z + 0.36, 1.65, true); winR(1.1, 1.36, z, z + 0.36, 1.65, true); }
      winL(0.9, 1.14, 0, 0.5, 1.55, '#5a3d28'); winL(0.9, 1.14, 0.92, 1.28, 1.55, true);
    } else {
      box(0.1, 1.72, 1.9, 1.86, 0, 0.16, vs === 3 ? '#cdd6d8' : '#4f8a3f'); box(0.2, 0.3, 1.8, 1.62, 0, 1.6, '#f1ead9');
      winL(0.2, 1.8, 0.78, 0.84, 1.62, '#b9ad98'); roofX(0.1, 0.2, 1.9, 1.72, 1.6, 0.7, SLATE[v], '#f1ead9');
      box(1.25, 0.3, 1.8, 0.85, 1.6, 2.3, '#f1ead9'); pyramid(1.17, 0.22, 1.88, 0.93, 2.3, 0.7, SLATE[v]);
      for (const z of [0.22, 1.02]) { for (const x of [0.36, 0.72, 1.3]) winL(x, x + 0.22, z, z + 0.4, 1.62, true); winR(0.5, 0.74, z, z + 0.4, 1.8, true); winR(1.1, 1.34, z, z + 0.4, 1.8, true); }
      winL(0.98, 1.24, 0, 0.55, 1.62, '#6a3f2a'); winR(0.45, 0.65, 1.8, 2.1, 1.8, true);
      box(0.6, 0.7, 0.78, 0.88, 1.9, 2.4, '#8c6b5a'); if (curLit) smoke(0.69, 0.79, 2.45, 0.3);
    }
  };
  D.townhall = b => {
    curLit = true; pad(3, '#c9c2b2'); box(0.2, 0.2, 2.8, 2.8, 0, 0.22, '#d8d2c2');
    box(0.5, 0.45, 2.5, 2.2, 0.22, 1.7, '#efe7d4');
    for (const x of [0.5, 0.86, 1.22, 1.66, 2.02, 2.38]) box(x, 2.38, x + 0.13, 2.51, 0.22, 1.7, '#f8f3e6');
    for (const y of [0.55, 0.95, 1.35, 1.75]) box(2.58, y, 2.71, y + 0.13, 0.22, 1.7, '#f8f3e6');
    box(0.38, 0.33, 2.76, 2.56, 1.7, 1.86, '#e6dfcf'); roofY(0.32, 0.27, 2.82, 2.62, 1.86, 0.75, '#b5533c', '#efe7d4');
    poly('#e0b254', [1.42, 2.57, 2.02, 1.72, 2.57, 2.02, 1.57, 2.57, 2.3]);
    winL(1.3, 1.7, 0.22, 1.25, 2.2, '#6a3f2a'); winL(0.8, 1.05, 0.7, 1.2, 2.2, true); winL(1.95, 2.2, 0.7, 1.2, 2.2, true);
    box(0.9, 2.8, 2.1, 2.95, 0, 0.11, '#d8d2c2');
    line('#5a4630', 1.4, [0.35, 2.75, 0.22, 0.35, 2.75, 1.9]);
    const sx = X(0.35, 2.75), sy = Y(0.35, 2.75, 1.9), sw = Math.sin(time * 3) * 1.2;
    ctx.fillStyle = '#e0b254'; ctx.fillRect(sx - 6, sy - 1, 12, 2); ctx.fillStyle = '#a82a22'; ctx.beginPath(); ctx.moveTo(sx - 5, sy + 1); ctx.lineTo(sx + 5, sy + 1); ctx.lineTo(sx + 5 + sw, sy + 14); ctx.lineTo(sx - 5 + sw, sy + 14); ctx.fill();
    ctx.fillStyle = '#e0b254'; ctx.fillRect(sx - 5 + sw, sy + 13, 10, 1.6);
    for (const x of [0.75, 2.25]) { box(x - 0.08, 2.62, x + 0.08, 2.78, 0.22, 0.5, '#8a7a5a'); const fx = X(x, 2.7), fy = Y(x, 2.7, 0.55); ctx.fillStyle = Math.sin(time * 13 + x) > 0 ? '#ffb04a' : '#ff8a3a'; ctx.beginPath(); ctx.moveTo(fx - 3, fy); ctx.quadraticCurveTo(fx + Math.sin(time * 9 + x) * 2, fy - 10, fx + 3, fy); ctx.fill(); glow(x, 2.7, 0.6, 20); }
  };
  D.well = b => {
    pad(1, ground('#8fb060')); box(0.3, 0.3, 0.7, 0.7, 0, 0.28, '#a9a59a', '#3d6e96');
    line('#6b4a2f', 1.5, [0.32, 0.5, 0.28, 0.32, 0.5, 0.85]); line('#6b4a2f', 1.5, [0.68, 0.5, 0.28, 0.68, 0.5, 0.85]);
    roofX(0.2, 0.25, 0.8, 0.75, 0.85, 0.28, '#8a4b36', '#8a4b36');
    line('#3d2b1a', 0.8, [0.5, 0.5, 0.85, 0.5, 0.5, 0.5 + Math.sin(time * 1.5 + b.id) * 0.08]);
  };
  D.park = b => {
    pad(1, ground('#6faa52')); const cols = ['#e8627a', '#f0c94a', '#f5f0e6', '#b78ad6'];
    if (vs !== 3) for (let i = 0; i < 7; i++) { const fx = 0.15 + hash(b.id, i) * 0.7, fy = 0.15 + hash(i, b.id) * 0.7; ctx.fillStyle = cols[i % 4]; ctx.beginPath(); ctx.arc(X(fx, fy), Y(fx, fy, 0.04), 1.5, 0, 7); ctx.fill(); }
    box(0.62, 0.7, 0.9, 0.8, 0, 0.1, '#9a7a52');
    tree(X(0.4, 0.4), Y(0.4, 0.4, 0), 1.1, 1, b.id);
  };
  D.monument = b => {
    pad(1, '#c9c2b2'); box(0.2, 0.2, 0.8, 0.8, 0, 0.2, '#b8b2a4'); box(0.32, 0.32, 0.68, 0.68, 0.2, 0.9, '#d8d2c2');
    const sx = X(0.5, 0.5), sy = Y(0.5, 0.5, 0.9), g = '#e6b93c';
    ctx.fillStyle = g; ctx.fillRect(sx - 3, sy - 16, 6, 16); ctx.beginPath(); ctx.arc(sx, sy - 19.5, 3.6, 0, 7); ctx.fill();
    ctx.strokeStyle = g; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(sx + 2, sy - 13); ctx.lineTo(sx + 9, sy - 21); ctx.stroke(); ctx.lineWidth = 0.7;
    ctx.fillStyle = shade(g, 0.75); ctx.fillRect(sx, sy - 16, 3, 16);
    const tw = (Math.sin(time * 3) + 1) / 2; ctx.fillStyle = 'rgba(255,250,210,' + (0.3 + tw * 0.7) + ')'; ctx.beginPath(); ctx.arc(sx + 9, sy - 22, 1.4 + tw, 0, 7); ctx.fill();
    glow(0.5, 0.5, 1.5, 22);
  };
  D.farm = b => {
    pad(3, ground('#8a6f48'));
    const col = ['#7fbf4f', '#b7c24a', '#e0b93f', '#d2d8da'][vs], col2 = ['#8fcc5c', '#c6d05a', '#edc850', '#d2d8da'][vs], h = [0.07, 0.17, 0.26, 0.03][vs];
    for (let i = 0; i < 6; i++) {
      const y0 = 0.12 + i * 0.48, x0 = y0 < 1.15 ? 1.25 : 0.12, lit = vs !== 3 && Math.sin(time * 1.6 + i * 0.9 + b.id) > 0.2;
      box(x0, y0, 2.88, y0 + 0.3, 0, h, col, lit ? col2 : col);
    }
    curLit = b.staff > 0; box(0.2, 0.2, 1.05, 0.95, 0, 0.7, '#b5553f'); roofX(0.12, 0.12, 1.13, 1.03, 0.7, 0.5, '#6b4a3a', '#b5553f');
    winL(0.5, 0.8, 0, 0.5, 0.95, '#5a3d28'); winR(0.4, 0.62, 0.3, 0.52, 1.05, true);
  };
  D.fishery = b => {
    curLit = b.staff > 0; pad(2, ground('#a39a78')); box(0.3, 0.3, 1.2, 1.1, 0, 0.7, '#8a9aa3'); roofX(0.22, 0.22, 1.28, 1.18, 0.7, 0.45, '#4d6a7a', '#8a9aa3');
    winL(0.6, 0.85, 0, 0.45, 1.1, '#4a3524'); winR(0.5, 0.75, 0.25, 0.5, 1.2, true);
    line('#6b4a2f', 1.2, [0.3, 1.5, 0, 0.3, 1.5, 0.8]); line('#6b4a2f', 1.2, [1.1, 1.5, 0, 1.1, 1.5, 0.8]); line('#6b4a2f', 1, [0.3, 1.5, 0.8, 1.1, 1.5, 0.8]);
    for (let i = 0; i < 4; i++) { const fx = 0.42 + i * 0.19, sw = Math.sin(time * 2 + i) * 0.02; poly('#6fb1c9', [fx, 1.5, 0.75, fx + 0.07 + sw, 1.5, 0.55, fx + sw, 1.5, 0.38, fx - 0.07 + sw, 1.5, 0.55]); }
    const bob = Math.sin(time * 1.8 + b.id) * 0.03; box(1.4, 0.5, 1.85, 1.3, 0.02 + bob, 0.16 + bob, '#7a5533', '#5a3d28'); crate(1.4, 1.5, 0.3, '#9a7a52');
  };
  D.windmill = b => {
    curLit = b.staff > 0; pad(2, ground('#a39a78')); box(0.35, 0.4, 1.6, 1.4, 0, 0.9, '#d9cdb2'); roofX(0.25, 0.3, 1.7, 1.5, 0.9, 0.5, '#b5533c', '#d9cdb2');
    winL(0.5, 0.75, 0, 0.5, 1.4, '#5a3d28'); winR(0.6, 0.9, 0.35, 0.65, 1.6, true);
    const on = b.staff > 0.2 && !b.paused && b.stall !== 'grain';
    box(0.95, 1.5, 1.45, 1.78, 0, 0.12, '#8f8a84'); wheel(X(1.2, 1.5), Y(1.2, 1.5, 0.55), 13, on ? time * 1.5 + b.id : 0.5, 8, false);
    crate(0.4, 1.55, 0.24, '#efe6cf');
  };
  D.bakery = b => {
    curLit = b.staff > 0; pad(2, ground('#a39a78')); box(0.3, 0.4, 1.7, 1.5, 0, 0.85, '#ecdcb8'); roofX(0.2, 0.3, 1.8, 1.6, 0.85, 0.6, '#a8492f', '#ecdcb8');
    box(0.45, 0.55, 0.75, 0.85, 1.0, 1.85, '#9a6a55'); if (b.staff > 0.2 && !b.stall) smoke(0.6, 0.7, 1.9, 0.6);
    winL(0.5, 0.8, 0.28, 0.6, 1.5, true); winL(0.95, 1.2, 0, 0.5, 1.5, '#5a3d28'); winR(0.7, 1.1, 0.25, 0.6, 1.7, night > 0.35 || b.staff > 0.2 ? '#ff9d4a' : true);
    poly('#d9a04a', [1.3, 1.52, 0.5, 1.6, 1.52, 0.5, 1.6, 1.52, 0.68, 1.3, 1.52, 0.68]); crate(1.3, 1.62, 0.22, '#c9a064');
  };
  D.brewery = b => {
    curLit = b.staff > 0; pad(2, ground('#a39a78')); box(0.3, 0.3, 1.4, 1.4, 0, 1.0, '#c7a57a'); roofY(0.2, 0.2, 1.5, 1.5, 1.0, 0.6, '#6b4a3a', '#c7a57a');
    box(0.5, 0.5, 0.72, 0.72, 1.2, 1.9, '#b87333'); if (b.staff > 0.2 && !b.stall) smoke(0.61, 0.61, 1.95, 0.5);
    winL(0.5, 0.75, 0.3, 0.65, 1.4, true); winL(0.9, 1.15, 0, 0.5, 1.4, '#5a3d28'); winR(0.6, 0.9, 0.3, 0.65, 1.4, true);
    for (let i = 0; i < 3; i++) { box(1.52, 0.5 + i * 0.36, 1.82, 0.8 + i * 0.36, 0, 0.3, '#9a6a3a', '#7a4f28'); }
    box(0.4, 1.52, 0.7, 1.82, 0, 0.3, '#9a6a3a', '#7a4f28');
  };
  D.lumber = b => {
    curLit = b.staff > 0; pad(2, ground('#8a7a55')); box(0.3, 0.3, 1.0, 1.0, 0, 0.6, '#8a6a48'); roofX(0.22, 0.22, 1.08, 1.08, 0.6, 0.4, '#5f7a4a', '#8a6a48');
    winL(0.5, 0.75, 0, 0.42, 1.0, '#4a3524'); winR(0.5, 0.72, 0.22, 0.45, 1.0, true);
    for (let i = 0; i < 3; i++) box(1.2, 0.4 + i * 0.2, 1.85, 0.56 + i * 0.2, 0, 0.14, '#8a5a33', '#b08050');
    box(1.3, 0.5, 1.85, 0.66, 0.14, 0.28, '#8a5a33', '#b08050'); box(1.3, 0.7, 1.85, 0.86, 0.14, 0.28, '#8a5a33', '#b08050');
    box(0.5, 1.4, 0.68, 1.58, 0, 0.12, '#7a5533', '#d9b98a'); box(1.3, 1.45, 1.46, 1.61, 0, 0.1, '#7a5533', '#d9b98a');
    const a = b.staff > 0.2 ? Math.abs(Math.sin(time * 3 + b.id)) : 0; line('#6b6b6b', 1.5, [0.59, 1.49, 0.12, 0.59 + 0.25 * (1 - a), 1.49, 0.25 + a * 0.35]);
  };
  D.sawmill = b => {
    curLit = b.staff > 0; pad(2, ground('#a39a78')); box(0.3, 0.3, 1.7, 1.2, 0, 0.8, '#a07a4f'); roofX(0.2, 0.2, 1.8, 1.3, 0.8, 0.5, '#6b4a3a', '#a07a4f');
    winL(0.45, 1.0, 0.05, 0.6, 1.2, '#3d2b1a'); winR(0.5, 0.8, 0.3, 0.6, 1.7, true);
    const on = b.staff > 0.2 && !b.stall && !b.paused; wheel(X(1.38, 1.24), Y(1.38, 1.24, 0.42), 11, on ? time * 5 : 0, 6, false);
    for (let i = 0; i < 3; i++) box(0.4 + i * 0.02, 1.45, 1.2, 1.75, i * 0.07, i * 0.07 + 0.06, '#d9b98a');
    if (on && Math.random() < 0.2) smoke(1.38, 1.3, 0.5, 0.4, '214,190,150');
  };
  D.quarry = b => {
    pad(2, '#a9a69c'); box(0.25, 0.25, 1.2, 1.05, 0, 0.5, '#bdb9ae'); box(0.25, 1.05, 0.85, 1.7, 0, 0.28, '#b1ada2'); box(0.5, 0.4, 1.0, 0.8, 0.5, 0.8, '#c7c3b8');
    crate(1.4, 1.45, 0.28, '#c7c3b8'); crate(1.1, 1.5, 0.22, '#b1ada2');
    line('#6b4a2f', 2, [1.5, 0.8, 0, 1.5, 0.8, 1.5]); line('#6b4a2f', 1.6, [1.5, 0.8, 1.5, 1.05, 1.25, 1.35]);
    const z = 0.55 + (b.staff > 0.2 ? Math.sin(time * 1.2 + b.id) * 0.25 : 0);
    line('#3d2b1a', 0.8, [1.05, 1.25, 1.35, 1.05, 1.25, z + 0.2]); box(0.95, 1.15, 1.15, 1.35, z, z + 0.2, '#d1cdc2');
  };
  D.mine = b => {
    pad(2, '#8f8a84'); pyramid(0.1, 0.1, 1.5, 1.5, 0, 1.3, '#7d776f'); pyramid(0.6, 0.2, 1.7, 1.2, 0, 0.9, '#8a847b');
    poly('#1d1a18', [0.6, 1.16, 0, 1.05, 1.16, 0, 1.05, 1.16, 0.5, 0.6, 1.16, 0.5]);
    line('#7a5533', 2.2, [0.58, 1.18, 0, 0.58, 1.18, 0.55, 1.07, 1.18, 0.55, 1.07, 1.18, 0]);
    line('#5a5148', 1, [0.75, 1.2, 0.01, 0.75, 1.95, 0.01]); line('#5a5148', 1, [0.92, 1.2, 0.01, 0.92, 1.95, 0.01]);
    const u = b.staff > 0.2 && !b.paused ? (Math.sin(time * 0.9 + b.id) + 1) / 2 : 0.8, cy = 1.2 + u * 0.55;
    box(0.72, cy, 0.95, cy + 0.2, 0.05, 0.2, '#6b5a4a', '#7d6a94'); glow(0.82, 1.2, 0.3, 12);
  };
  D.smithy = b => {
    curLit = b.staff > 0; pad(2, '#8f8a84'); box(0.3, 0.3, 1.6, 1.5, 0, 0.9, '#9a958c'); roofX(0.2, 0.2, 1.7, 1.6, 0.9, 0.5, '#4a4f58', '#9a958c');
    box(0.45, 0.5, 0.85, 0.9, 1.0, 2.0, '#6b6660'); const on = b.staff > 0.2 && !b.stall && !b.paused;
    if (on) { smoke(0.65, 0.7, 2.05, 0.9, '90,90,95'); glow(1.0, 1.5, 0.4, 24); }
    winL(0.7, 1.3, 0.05, 0.6, 1.5, on ? (Math.sin(time * 9) > 0 ? '#ff8a3a' : '#ffb04a') : '#2d2a28'); winR(0.6, 0.9, 0.3, 0.6, 1.6, true);
    box(1.3, 1.6, 1.5, 1.8, 0, 0.16, '#3d3d42'); box(0.4, 1.62, 0.7, 1.84, 0, 0.2, '#5c4a3a');
  };
  D.pasture = b => {
    pad(3, ground('#84b85a'));
    for (let i = 0; i <= 5; i++) { const p = 0.1 + i * 0.56; line('#8a6a48', 1.2, [p, 0.1, 0, p, 0.1, 0.22]); line('#8a6a48', 1.2, [0.1, p, 0, 0.1, p, 0.22]); }
    line('#8a6a48', 1, [0.1, 2.9, 0.18, 0.1, 0.1, 0.18, 2.9, 0.1, 0.18]);
    curLit = b.staff > 0; box(0.3, 0.3, 1.0, 0.9, 0, 0.5, '#a58560'); roofX(0.22, 0.22, 1.08, 0.98, 0.5, 0.35, '#7a5a3a', '#a58560');
    for (let i = 0; i < 5; i++) {
      const sx0 = 0.6 + hash(b.id, i) * 1.9, sy0 = 1.2 + hash(i, b.id) * 1.4, fx = sx0 + Math.sin(time * 0.25 + i * 2.1) * 0.25, fy = sy0 + Math.cos(time * 0.2 + i * 1.7) * 0.2;
      const px = X(fx, fy), py = Y(fx, fy, 0.08), dir = Math.cos(time * 0.25 + i * 2.1) > 0 ? 1 : -1;
      ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.beginPath(); ctx.ellipse(px, py + 3, 5, 2, 0, 0, 7); ctx.fill();
      ctx.fillStyle = vs === 3 ? '#f4f1ea' : '#f1ede2'; ctx.beginPath(); ctx.ellipse(px, py - 1, 5, 3.6, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#3d342c'; ctx.beginPath(); ctx.arc(px + dir * 4.5, py - 2 + Math.max(0, Math.sin(time * 2 + i * 3)) * 2, 1.9, 0, 7); ctx.fill();
    }
    for (let i = 0; i <= 5; i++) { const p = 0.1 + i * 0.56; line('#8a6a48', 1.2, [p, 2.9, 0, p, 2.9, 0.22]); line('#8a6a48', 1.2, [2.9, p, 0, 2.9, p, 0.22]); }
    line('#8a6a48', 1, [0.1, 2.9, 0.18, 2.9, 2.9, 0.18, 2.9, 0.1, 0.18]);
  };
  D.weaver = b => {
    curLit = b.staff > 0; pad(2, ground('#a39a78')); box(0.35, 0.35, 1.5, 1.4, 0, 0.9, '#e6d8c0'); roofX(0.25, 0.25, 1.6, 1.5, 0.9, 0.55, '#7a4a6a', '#e6d8c0');
    winL(0.5, 0.75, 0.3, 0.62, 1.4, true); winL(0.9, 1.12, 0, 0.48, 1.4, '#5a3d28'); winR(0.6, 0.9, 0.3, 0.62, 1.5, true);
    line('#6b4a2f', 1.2, [0.3, 1.75, 0, 0.3, 1.75, 0.75]); line('#6b4a2f', 1.2, [1.7, 1.75, 0, 1.7, 1.75, 0.75]); line('#6b4a2f', 0.8, [0.3, 1.75, 0.75, 1.7, 1.75, 0.75]);
    const cs = ['#c0568a', '#4a7fb5', '#e0b93f', '#6faa52'];
    for (let i = 0; i < 4; i++) { const x0 = 0.4 + i * 0.32, sw = Math.sin(time * 2.2 + i * 1.3) * 0.03; poly(cs[i], [x0, 1.75, 0.74, x0 + 0.24, 1.75, 0.74, x0 + 0.24 + sw, 1.75, 0.25, x0 + sw, 1.75, 0.25]); }
  };
  D.warehouse = b => {
    curLit = b.staff > 0; pad(2, '#a39a88'); box(0.2, 0.25, 1.55, 1.5, 0, 1.0, '#9a7650'); roofX(0.1, 0.15, 1.65, 1.6, 1.0, 0.6, '#5f4a3a', '#9a7650');
    winL(0.6, 1.15, 0, 0.7, 1.5, '#4a3524'); line('#c9a064', 0.8, [0.6, 1.51, 0, 1.15, 1.51, 0.7]); line('#c9a064', 0.8, [1.15, 1.51, 0, 0.6, 1.51, 0.7]);
    winR(0.7, 1.0, 0.45, 0.75, 1.55, true);
    const fill = b.stock ? Math.min(1, G.whTotal(b) / 300) : 0.5, n = Math.round(fill * 5), cs = ['#c9a064', '#b08050', '#d9b98a', '#a8906a', '#c2a070'];
    for (let i = 0; i < n; i++) crate(1.62 + (i % 2) * 0.02, 0.3 + i * 0.3, 0.26, cs[i]);
    if (fill > 0.5) crate(0.25, 1.6, 0.25, '#b08050'); glow(0.9, 1.55, 0.5, 18);
  };
  D.market = b => {
    pad(2, '#c2b8a2'); const on = b.staff > 0.2;
    const stall = (x0, y0, c1, c2, goods) => {
      box(x0, y0 + 0.25, x0 + 0.75, y0 + 0.6, 0, 0.3, '#9a7650');
      if (goods) for (let i = 0; i < 3; i++) box(x0 + 0.06 + i * 0.23, y0 + 0.32, x0 + 0.24 + i * 0.23, y0 + 0.5, 0.3, 0.38, goods);
      for (const [px, py] of [[x0, y0], [x0 + 0.75, y0], [x0, y0 + 0.7], [x0 + 0.75, y0 + 0.7]]) line('#6b4a2f', 1.2, [px, py, 0, px, py, 0.75]);
      for (let i = 0; i < 5; i++) { const a = x0 - 0.05 + i * 0.17; poly(shade(i % 2 ? c1 : c2, 1), [a, y0 - 0.05, 0.95, a + 0.17, y0 - 0.05, 0.95, a + 0.17, y0 + 0.78, 0.72, a, y0 + 0.78, 0.72]); }
    };
    stall(0.2, 0.15, '#c9403a', '#f1ead9', on && (b.in.bread || 0) > 0.5 ? GOODS.bread.c : null);
    stall(1.1, 0.4, '#3f6a8a', '#f1ead9', on && (b.in.fish || 0) > 0.5 ? GOODS.fish.c : null);
    stall(0.3, 1.15, '#d9a04a', '#f1ead9', on && (b.in.cloth || 0) > 0.5 ? GOODS.cloth.c : null);
    crate(1.4, 1.4, 0.25, '#b08050'); glow(1, 1, 0.5, 26);
  };
  D.tradepost = b => {
    curLit = b.staff > 0; pad(2, '#c2b8a2'); box(0.3, 0.3, 1.5, 1.3, 0, 1.0, '#d9c8a4'); roofY(0.2, 0.2, 1.6, 1.4, 1.0, 0.6, '#3f6a5a', '#d9c8a4');
    winL(0.5, 0.75, 0.35, 0.7, 1.3, true); winL(0.9, 1.15, 0, 0.5, 1.3, '#5a3d28'); winR(0.5, 0.8, 0.35, 0.7, 1.5, true); winR(0.95, 1.2, 0.35, 0.7, 1.5, true);
    flag(1.75, 0.3, 0, 1.9, '#e0b254');
    crate(0.3, 1.5, 0.3, '#b08050'); crate(0.65, 1.55, 0.25, '#c9a064'); crate(0.4, 1.55, 0.2, '#d9b98a');
    box(1.2, 1.5, 1.8, 1.8, 0.12, 0.3, '#8a6a48'); ctx.fillStyle = '#3d2b1a'; ctx.beginPath(); ctx.arc(X(1.35, 1.8), Y(1.35, 1.8, 0.1), 3.4, 0, 7); ctx.arc(X(1.7, 1.8), Y(1.7, 1.8, 0.1), 3.4, 0, 7); ctx.fill();
    glow(1, 1.4, 0.5, 20);
  };
  D.tavern = b => {
    curLit = b.staff > 0; pad(2, ground('#a39a78')); box(0.3, 0.35, 1.65, 1.5, 0, 1.3, '#e3d2ac');
    winL(0.3, 1.65, 0.62, 0.69, 1.5, '#6b4a2f'); for (const x of [0.3, 0.75, 1.2, 1.6]) winL(x, x + 0.05, 0, 1.3, 1.5, '#6b4a2f');
    roofX(0.2, 0.25, 1.75, 1.6, 1.3, 0.65, '#7a3f2f', '#e3d2ac'); box(1.3, 0.55, 1.48, 0.73, 1.5, 2.1, '#8c6b5a'); if (curLit) smoke(1.39, 0.64, 2.15, 0.35);
    const serving = (b.in.ale || 0) > 0.2 || iconMode;
    for (const z of [0.15, 0.8]) { winL(0.42, 0.68, z, z + 0.36, 1.5, serving ? true : WIN_DAY); winL(1.28, 1.54, z, z + 0.36, 1.5, serving ? true : WIN_DAY); }
    winL(0.88, 1.12, 0, 0.5, 1.5, '#5a3d28'); winR(0.6, 0.9, 0.2, 0.55, 1.65, true); winR(1.05, 1.3, 0.2, 0.55, 1.65, true);
    const sx = X(1.65, 1.75), sy = Y(1.65, 1.75, 0.95), sw = Math.sin(time * 2 + b.id) * 2;
    line('#3d2b1a', 1.2, [1.65, 1.5, 0.95, 1.65, 1.75, 0.95]); ctx.fillStyle = '#d99a2b'; ctx.fillRect(sx - 4 + sw, sy + 1, 8, 9); ctx.fillStyle = '#f4eede'; ctx.fillRect(sx - 2 + sw, sy + 2, 4, 2);
    if (serving) glow(1, 1.55, 0.4, 28);
  };
  D.chapel = b => {
    curLit = b.staff > 0; pad(2, '#c9c2b2'); box(0.12, 0.15, 1.88, 1.85, 0, 0.22, '#d8d2c2'); box(0.4, 0.35, 1.6, 1.3, 0.22, 1.25, '#efe9da');
    winL(0.86, 1.14, 0.22, 0.95, 1.3, night > 0.35 && curLit ? '#ffb04a' : '#5a3d28');
    for (const x of [0.3, 0.62, 0.94, 1.26, 1.58]) box(x, 1.5, x + 0.12, 1.62, 0.22, 1.25, '#f8f3e6');
    for (const y of [0.4, 0.76, 1.12]) box(1.62, y, 1.74, y + 0.12, 0.22, 1.25, '#f8f3e6');
    box(0.24, 0.29, 1.8, 1.68, 1.25, 1.38, '#e6dfcf'); roofY(0.18, 0.23, 1.86, 1.74, 1.38, 0.55, '#b5533c', '#efe9da');
    poly('#e0b254', [0.92, 1.69, 1.5, 1.12, 1.69, 1.5, 1.02, 1.69, 1.72]);
    box(0.7, 1.85, 1.3, 1.97, 0, 0.11, '#d8d2c2');
    if (b.staff > 0) { const fx = X(0.3, 1.78), fy = Y(0.3, 1.78, 0.45); box(0.24, 1.72, 0.36, 1.84, 0.22, 0.42, '#8a7a5a'); ctx.fillStyle = Math.sin(time * 12 + b.id) > 0 ? '#ffb04a' : '#ff8a3a'; ctx.beginPath(); ctx.moveTo(fx - 3, fy); ctx.quadraticCurveTo(fx + Math.sin(time * 8) * 2, fy - 9, fx + 3, fy); ctx.fill(); glow(0.3, 1.78, 0.5, 18); smoke(0.3, 1.78, 0.7, 0.12); }
  };
  D.clinic = b => {
    curLit = b.staff > 0; pad(2, '#c9c2b2'); box(0.25, 0.25, 1.75, 1.1, 0, 0.95, '#f0e8d6'); roofX(0.17, 0.17, 1.83, 1.18, 0.95, 0.45, '#b5533c', '#f0e8d6');
    box(0.75, 0.42, 1.25, 0.92, 1.15, 1.35, '#e6dfcf'); pyramid(0.72, 0.39, 1.28, 0.95, 1.35, 0.35, '#c9a064');
    for (const x of [0.4, 0.88, 1.36]) { winL(x, x + 0.26, 0.1, 0.6, 1.1, '#5a4a3a'); poly('#f0e8d6', [x, 1.11, 0.6, x + 0.13, 1.11, 0.74, x + 0.26, 1.11, 0.6]); }
    winR(0.5, 0.8, 0.35, 0.7, 1.75, true);
    box(0.3, 1.25, 1.7, 1.8, 0, 0.1, '#d8d2c2'); const k = Math.sin(time * 1.5 + b.id) > 0 ? 1.04 : 0.98;
    poly(shade('#4fb0c0', k), [0.42, 1.33, 0.11, 1.58, 1.33, 0.11, 1.58, 1.72, 0.11, 0.42, 1.72, 0.11]);
    if (b.staff > 0.2) { smoke(0.7 + Math.random() * 0.6, 1.5, 0.2, 0.4, '240,246,248'); }
  };
  D.school = b => {
    curLit = b.staff > 0; pad(2, ground('#8fb060')); box(0.25, 0.4, 1.75, 1.45, 0, 1.0, '#d98a5a'); roofX(0.15, 0.3, 1.85, 1.55, 1.0, 0.6, '#5a4a4a', '#d98a5a');
    box(0.85, 0.75, 1.15, 1.05, 1.45, 1.9, '#f1ead9'); pyramid(0.78, 0.68, 1.22, 1.12, 1.9, 0.4, '#5a4a4a');
    const bell = b.staff > 0 ? Math.sin(time * 3 + b.id) * 0.03 : 0; poly('#e0b254', [0.95 + bell, 1.06, 1.55, 1.05 + bell, 1.06, 1.55, 1.03, 1.06, 1.78, 0.97, 1.06, 1.78]);
    for (const x of [0.4, 0.68, 1.3, 1.52]) winL(x, x + 0.18, 0.32, 0.75, 1.45, true); winL(0.92, 1.16, 0, 0.55, 1.45, '#5a3d28'); for (const y of [0.55, 0.85, 1.15]) winR(y, y + 0.18, 0.32, 0.75, 1.75, true);
  };
  D.watch = b => {
    curLit = b.staff > 0; pad(2, '#a39a88'); box(0.3, 0.9, 1.3, 1.6, 0, 0.7, '#a8a296'); roofX(0.22, 0.82, 1.38, 1.68, 0.7, 0.4, '#5a4a3a', '#a8a296');
    box(0.9, 0.3, 1.7, 1.1, 0, 2.0, '#b4aea2'); box(0.82, 0.22, 1.78, 1.18, 2.0, 2.15, '#a8a296');
    for (const [x, y] of [[0.82, 0.22], [1.6, 0.22], [0.82, 1.0], [1.6, 1.0], [1.21, 1.0], [1.6, 0.61]]) box(x, y, x + 0.18, y + 0.18, 2.15, 2.35, '#b4aea2');
    flag(1.3, 0.7, 2.15, 3.1, '#3f6a8a'); winL(1.15, 1.4, 1.2, 1.6, 1.1, true); winR(0.55, 0.8, 1.2, 1.6, 1.7, true); winL(0.6, 0.85, 0, 0.45, 1.6, '#4a3524');
    if (b.staff > 0) { glow(1.75, 1.15, 1.0, 24); if (night > 0.35) { const fx = X(1.72, 1.12), fy = Y(1.72, 1.12, 1.0); ctx.fillStyle = Math.sin(time * 14) > 0 ? '#ffb04a' : '#ff8a3a'; ctx.beginPath(); ctx.arc(fx, fy, 2.5, 0, 7); ctx.fill(); } }
  };

  function scaffold(b) {
    const s = b.s, p = b.built, h = 0.3 + p * 0.9;
    pad(s, '#a39a82'); box(0.2, 0.2, s - 0.2, s - 0.2, 0, 0.1, '#9a968c');
    for (const [x, y] of [[0.25, 0.25], [s - 0.25, 0.25], [0.25, s - 0.25], [s - 0.25, s - 0.25]]) line('#8a6a48', 2, [x, y, 0.1, x, y, h]);
    line('#b08050', 1.5, [0.25, s - 0.25, h, s - 0.25, s - 0.25, h, s - 0.25, 0.25, h]); line('#b08050', 1, [0.25, s - 0.25, 0.1, s - 0.25, s - 0.25, h]);
    box(0.4, 0.4, s - 0.4, s - 0.4, 0.1, 0.1 + p * 0.6, '#d9cdb2');
    const sx = X(s / 2, s / 2), sy = Y(s / 2, s / 2, h + 0.3); ctx.fillStyle = 'rgba(20,26,38,.6)'; ctx.fillRect(sx - 13, sy, 26, 4); ctx.fillStyle = '#e0b254'; ctx.fillRect(sx - 13, sy, 26 * p, 4);
  }
  function flames(b) {
    const s = b.s;
    for (let i = 0; i < 3 + s * 2; i++) {
      const fx = 0.2 + hash(b.id, i) * (s - 0.4), fy = 0.2 + hash(i, b.id) * (s - 0.4), fz = 0.3 + hash(i, i + b.id) * 0.9;
      const px = X(fx, fy), py = Y(fx, fy, fz), h = 12 + Math.sin(time * 9 + i * 2.3) * 5, w = 5 + Math.sin(time * 7 + i) * 1.5;
      ctx.fillStyle = 'rgba(255,120,30,.9)'; ctx.beginPath(); ctx.moveTo(px - w, py); ctx.quadraticCurveTo(px - w, py - h * 0.6, px + Math.sin(time * 11 + i) * 2, py - h); ctx.quadraticCurveTo(px + w, py - h * 0.6, px + w, py); ctx.fill();
      ctx.fillStyle = 'rgba(255,220,90,.9)'; ctx.beginPath(); ctx.moveTo(px - w * 0.5, py); ctx.quadraticCurveTo(px - w * 0.5, py - h * 0.4, px, py - h * 0.6); ctx.quadraticCurveTo(px + w * 0.5, py - h * 0.4, px + w * 0.5, py); ctx.fill();
      smoke(fx, fy, fz + 0.6, 0.5, '60,55,55');
    }
    lights.push(X(s / 2, s / 2), Y(s / 2, s / 2, 0.6), 60);
  }

  /* ---------- scenery ---------- */
  const LEAF = [['#5fae4a', '#79c25a', '#93d06c'], ['#3f8f3c', '#52a548', '#6ab858'], ['#c9772f', '#dd9a3a', '#e8b84a'], ['#8a8f8a', '#dfe6ea', '#f2f6f8']];
  const PINE = [['#3c7f48', '#4a9354', '#5aa562'], ['#2f6f3f', '#3c8449', '#4a9656'], ['#34704a', '#42844f', '#52965c'], ['#3a6a52', '#4a7c60', '#eef3f6']];
  function tree(wx, wy, sc, kind, seed) {
    const sw = iconMode ? 0 : Math.sin(time * 1.4 + wx * 0.05 + seed) * 1.4;
    ctx.fillStyle = 'rgba(0,0,0,.16)'; ctx.beginPath(); ctx.ellipse(wx + 3, wy + 1, 9 * sc, 4 * sc, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#6b4a2f'; ctx.fillRect(wx - 1.5 * sc, wy - 8 * sc, 3 * sc, 8 * sc);
    if (kind === 0) {
      const c = PINE[vs];
      for (let i = 0; i < 3; i++) {
        const by = wy - (5 + i * 8) * sc, hw = (10 - i * 2.6) * sc, ty = by - 13 * sc, ax = wx + sw * (i + 1) / 3;
        ctx.fillStyle = c[i]; ctx.beginPath(); ctx.moveTo(wx - hw, by); ctx.lineTo(ax, ty); ctx.lineTo(wx + hw, by); ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.beginPath(); ctx.moveTo(wx, by); ctx.lineTo(ax, ty); ctx.lineTo(wx + hw, by); ctx.fill();
        if (vs === 3) { ctx.fillStyle = '#f2f6f8'; ctx.beginPath(); ctx.moveTo(wx - hw * 0.5, by - 6.5 * sc); ctx.lineTo(ax, ty); ctx.lineTo(wx + hw * 0.5, by - 6.5 * sc); ctx.fill(); }
      }
    } else {
      const c = LEAF[vs];
      if (vs === 3) { ctx.strokeStyle = '#6b4a2f'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(wx, wy - 8 * sc); ctx.lineTo(wx - 6 * sc, wy - 18 * sc); ctx.moveTo(wx, wy - 8 * sc); ctx.lineTo(wx + 5 * sc, wy - 19 * sc); ctx.moveTo(wx, wy - 8 * sc); ctx.lineTo(wx, wy - 22 * sc); ctx.stroke(); ctx.lineWidth = 0.7; }
      const a = vs === 3 ? 0.75 : 1; ctx.globalAlpha *= a;
      ctx.fillStyle = c[0]; ctx.beginPath(); ctx.arc(wx + sw * 0.4, wy - 15 * sc, 9 * sc, 0, 7); ctx.fill();
      ctx.fillStyle = c[1]; ctx.beginPath(); ctx.arc(wx - 3 * sc + sw * 0.8, wy - 19 * sc, 7 * sc, 0, 7); ctx.fill();
      ctx.fillStyle = c[2]; ctx.beginPath(); ctx.arc(wx + 3 * sc + sw, wy - 22 * sc, 4.6 * sc, 0, 7); ctx.fill();
      ctx.globalAlpha /= a;
    }
  }
  function rocks(x, y, ore) {
    const wx = (x - y) * 32, wy = (x + y) * 16 + 16, c = ore ? '#5d5560' : '#9c9c94';
    for (let i = 0; i < 3; i++) {
      const px = wx + (hash(x + i, y) - 0.5) * 30, py = wy + (hash(x, y + i) - 0.5) * 12, r = 6 + hash(x + i, y + i) * 6;
      ctx.fillStyle = shade(c, 0.7); ctx.beginPath(); ctx.moveTo(px - r, py + 2); ctx.lineTo(px - r * 0.5, py - r * 0.9); ctx.lineTo(px + r * 0.4, py - r * 1.1); ctx.lineTo(px + r, py + 2); ctx.fill();
      ctx.fillStyle = shade(c, 1.12); ctx.beginPath(); ctx.moveTo(px - r, py + 2); ctx.lineTo(px - r * 0.5, py - r * 0.9); ctx.lineTo(px + r * 0.4, py - r * 1.1); ctx.lineTo(px, py + 2); ctx.fill();
      if (vs === 3) { ctx.fillStyle = '#f2f6f8'; ctx.beginPath(); ctx.moveTo(px - r * 0.6, py - r * 0.7); ctx.lineTo(px - r * 0.5, py - r * 0.9); ctx.lineTo(px + r * 0.4, py - r * 1.1); ctx.lineTo(px + r * 0.55, py - r * 0.7); ctx.fill(); }
      if (ore) { const tw = Math.sin(time * 2.5 + x * 3 + i * 2) > 0.6; ctx.fillStyle = tw ? '#ffd9a0' : '#c98a5a'; ctx.fillRect(px - 2, py - r * 0.5, 2.2, 2.2); ctx.fillStyle = '#9a8ac0'; ctx.fillRect(px + 2, py - r * 0.3, 1.8, 1.8); }
    }
  }
  const PED = ['#b5533c', '#3f6a8a', '#6b8a4a', '#8a5a8a', '#c9a064', '#5a5a6a'];
  function person(wx, wy, col, phase, load, cart) {
    const bob = Math.abs(Math.sin(time * 9 + phase)) * 1.6, step = Math.sin(time * 9 + phase) * 2;
    ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(wx, wy, 4, 2, 0, 0, 7); ctx.fill();
    if (cart) { ctx.fillStyle = '#8a6a48'; ctx.fillRect(wx - 12, wy - 8, 9, 5); if (load) { ctx.fillStyle = load; ctx.fillRect(wx - 11, wy - 11, 7, 4); } ctx.fillStyle = '#3d2b1a'; ctx.beginPath(); ctx.arc(wx - 7.5, wy - 2, 2.4, 0, 7); ctx.fill(); }
    ctx.strokeStyle = '#3d342c'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(wx - 1, wy - 4); ctx.lineTo(wx - 1 + step, wy); ctx.moveTo(wx + 1, wy - 4); ctx.lineTo(wx + 1 - step, wy); ctx.stroke(); ctx.lineWidth = 0.7;
    ctx.fillStyle = col; ctx.fillRect(wx - 2.4, wy - 10 - bob, 4.8, 7);
    if (load && !cart) { ctx.fillStyle = load; ctx.beginPath(); ctx.arc(wx - 3, wy - 9.5 - bob, 3.2, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.stroke(); }
    ctx.fillStyle = '#e8c9a4'; ctx.beginPath(); ctx.arc(wx, wy - 12.4 - bob, 2.3, 0, 7); ctx.fill();
  }
  function pathPos(path, pos, out) {
    const i = Math.min(path.length - 1, Math.floor(pos)), j = Math.min(path.length - 1, i + 1), f = pos - i;
    const ax = path[i] % N, ay = (path[i] / N) | 0, bx = path[j] % N, by = (path[j] / N) | 0;
    out[0] = ax + (bx - ax) * f + 0.5; out[1] = ay + (by - ay) * f + 0.5;
  }

  /* ---------- ground ---------- */
  function dia(wx, wy) { ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + 32, wy + 16); ctx.lineTo(wx, wy + 32); ctx.lineTo(wx - 32, wy + 16); ctx.closePath(); }
  function tq(wx, wy, u0, v0, u1, v1) {
    ctx.beginPath(); ctx.moveTo(wx + (u0 - v0) * 32, wy + (u0 + v0) * 16); ctx.lineTo(wx + (u1 - v0) * 32, wy + (u1 + v0) * 16);
    ctx.lineTo(wx + (u1 - v1) * 32, wy + (u1 + v1) * 16); ctx.lineTo(wx + (u0 - v1) * 32, wy + (u0 + v1) * 16); ctx.closePath(); ctx.fill();
  }
  function drawRoad(S, x, y, wx, wy, water) {
    const occ = S.occ, r = (i, j) => G.inB(i, j) && occ[j * N + i] !== 0;
    const e = r(x + 1, y), w = r(x - 1, y), s = r(x, y + 1), n = r(x, y - 1);
    const pass = (a, b, col) => {
      ctx.fillStyle = col; tq(wx, wy, a, a, b, b);
      if (e) tq(wx, wy, b - 0.02, a, 1.01, b); if (w) tq(wx, wy, -0.01, a, a + 0.02, b);
      if (s) tq(wx, wy, a, b - 0.02, b, 1.01); if (n) tq(wx, wy, a, -0.01, b, a + 0.02);
    };
    if (water) {
      ctx.fillStyle = '#5a4630'; ctx.fillRect(wx - 20, wy + 12, 3, 12); ctx.fillRect(wx + 17, wy + 12, 3, 12); ctx.fillRect(wx - 2, wy + 24, 3, 12);
      pass(0.14, 0.86, '#6b4a2f'); pass(0.2, 0.8, '#a8845a');
      ctx.strokeStyle = 'rgba(70,45,25,.5)'; ctx.lineWidth = 0.6; ctx.beginPath(); for (let i = 0; i < 4; i++) { ctx.moveTo(wx - 14 + i * 9, wy + 10 + i * 2); ctx.lineTo(wx - 6 + i * 9, wy + 18 + i * 2 - 4); } ctx.stroke();
    } else {
      pass(0.16, 0.84, vs === 3 ? '#a9a59c' : '#8f8672'); pass(0.23, 0.77, vs === 3 ? '#d8d6d0' : '#c8bea6');
      ctx.fillStyle = 'rgba(90,80,62,.35)';
      for (let i = 0; i < 3; i++) ctx.fillRect(wx + (hash(x + i, y) - 0.5) * 16, wy + 13 + (hash(x, y + i) - 0.5) * 7, 2, 1.2);
    }
  }
  function drawGround(S, s0, s1, d0, d1) {
    const terr = S.terr, occ = S.occ, bankL = vs === 3 ? '#9a8f80' : '#8a6f4a', bankR = vs === 3 ? '#7f766a' : '#6f5838';
    for (let s = s0; s <= s1; s++) for (let d = d0; d <= d1; d++) {
      if ((s + d) & 1) continue;
      const x = (s + d) >> 1, y = (s - d) >> 1; if (x < 0 || y < 0 || x >= N || y >= N) continue;
      const i = y * N + x, t = terr[i], wx = d * 32, wy = s * 16, v = (x * 7 + y * 13 + ((x * y) % 5)) % 3;
      if (t === 1) {
        const k = Math.sin(time * 1.3 + x * 0.9 + y * 0.6);
        ctx.fillStyle = ctx.strokeStyle = pal[1][k > 0.4 ? 2 : k < -0.4 ? 0 : 1]; dia(wx, wy + 5); ctx.fill(); ctx.stroke();
        const sp = Math.sin(time * 1.7 + x * 2.1 + y * 1.3);
        if (sp > 0.8) { ctx.strokeStyle = 'rgba(255,255,255,' + ((sp - 0.8) * 3) + ')'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(wx - 8 + v * 5, wy + 20 + v * 2); ctx.lineTo(wx + v * 5, wy + 24 + v * 2); ctx.stroke(); ctx.lineWidth = 0.7; }
        if (occ[i] === -1) drawRoad(S, x, y, wx, wy, true);
        continue;
      }
      ctx.fillStyle = ctx.strokeStyle = pal[t][v]; dia(wx, wy); ctx.fill(); ctx.stroke();
      if (y + 1 >= N || terr[i + N] === 1) { ctx.fillStyle = bankL; ctx.beginPath(); ctx.moveTo(wx - 32, wy + 16); ctx.lineTo(wx, wy + 32); ctx.lineTo(wx, wy + 38); ctx.lineTo(wx - 32, wy + 22); ctx.fill(); }
      if (x + 1 >= N || terr[i + 1] === 1) { ctx.fillStyle = bankR; ctx.beginPath(); ctx.moveTo(wx, wy + 32); ctx.lineTo(wx + 32, wy + 16); ctx.lineTo(wx + 32, wy + 22); ctx.lineTo(wx, wy + 38); ctx.fill(); }
      if (occ[i] === -1) drawRoad(S, x, y, wx, wy, false);
      else if (occ[i] === 0) {
        if (t === 5) { ctx.strokeStyle = 'rgba(60,40,20,.16)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(wx - 14, wy + 13); ctx.lineTo(wx + 2, wy + 21); ctx.moveTo(wx - 4, wy + 9); ctx.lineTo(wx + 12, wy + 17); ctx.stroke(); ctx.lineWidth = 0.7; }
        else if (t === 0 && vs < 2) { const h = hash(x, y); if (h > 0.8) { ctx.fillStyle = h > 0.93 ? '#f5f0e6' : h > 0.86 ? '#f0d24a' : '#e98aa0'; ctx.fillRect(wx + (h - 0.9) * 90, wy + 12 + (hash(y, x) - 0.5) * 9, 1.8, 1.8); } }
      }
    }
  }

  /* ---------- frame ---------- */
  const tmp = [0, 0], clouds = [];
  for (let i = 0; i < 7; i++) clouds.push({ x: (Math.random() * 2 - 1) * N * 32, y: Math.random() * N * 32, r: 90 + Math.random() * 110 });
  let glowSprite = null;
  function makeGlow() {
    glowSprite = document.createElement('canvas'); glowSprite.width = glowSprite.height = 64; const g = glowSprite.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,205,120,.75)'); gr.addColorStop(0.4, 'rgba(255,170,80,.25)'); gr.addColorStop(1, 'rgba(255,150,60,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  }
  G.initRender = function (canvas) { cv = canvas; ctx = canvas.getContext('2d'); makeGlow(); G.resize(); };
  G.resize = function () { DPR = Math.min(2, window.devicePixelRatio || 1); W = window.innerWidth; H = window.innerHeight; cv.width = W * DPR; cv.height = H * DPR; };
  G.toTile = function (mx, my) { const wx = (mx - W / 2) / cam.z + cam.x, wy = (my - H / 2) / cam.z + cam.y; return [(wx / 32 + wy / 16) / 2, (wy / 16 - wx / 32) / 2]; };
  G.centerOn = function (x, y) { cam.x = (x - y) * 32; cam.y = (x + y) * 16; };
  G.addFloater = function (f) { floaters.push({ x: f.x, y: f.y, text: f.text, col: f.col, life: 0 }); };
  G.clearFx = function () { parts.length = 0; floaters.length = 0; };

  function footprint(x, y, s, fill, stroke) {
    ctx.beginPath(); ctx.moveTo((x - y) * 32, (x + y) * 16); ctx.lineTo((x + s - y) * 32, (x + s + y) * 16); ctx.lineTo((x - y) * 32, (x + y + 2 * s) * 16); ctx.lineTo((x - y - s) * 32, (x + y + s) * 16); ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); ctx.lineWidth = 0.7; }
  }
  function ring(cx, cy, r, col) {
    ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.setLineDash([8, 6]); ctx.lineDashOffset = -time * 12;
    ctx.beginPath(); ctx.ellipse((cx - cy) * 32, (cx + cy) * 16, r * 45.25, r * 22.63, 0, 0, 7); ctx.stroke(); ctx.setLineDash([]); ctx.lineWidth = 0.7;
    ctx.fillStyle = col.replace(/[\d.]+\)$/, '0.07)'); ctx.fill();
  }
  const ICON_COL = ['', '#d9534f', '#8a8f98', '#e09b3d', '#4a90d9', '#5fae4a'], ICON_CH = ['', '!', 'z', '…', '■', '+'];
  function drawBuilding(S, b) {
    ox = b.x; oy = b.y; curLit = false;
    if (b.built < 1) { scaffold(b); return; }
    D[b.type](b);
    if (b.fire > 0) flames(b);
    const ui = G.ui;
    if (ui.overlay && b.type === 'house') {
      footprint(b.x, b.y, 2, 'hsla(' + Math.round(b.happy * 1.2) + ',75%,50%,.55)');
      ctx.fillStyle = '#fff'; ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'center'; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = 3;
      const tx = X(1, 1), ty = Y(1, 1, 1.6); ctx.strokeText(Math.round(b.happy), tx, ty); ctx.fillText(Math.round(b.happy), tx, ty); ctx.lineWidth = 0.7;
    }
    const ic = G.status(b)[2];
    if (ic) {
      const sx = X(b.s / 2, b.s / 2), sy = Y(b.s / 2, b.s / 2, b.type === 'house' ? 1.6 + b.level * 0.25 : 2.4) + Math.sin(time * 3 + b.id) * 2.5;
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.arc(sx, sy + 1.5, 8.5, 0, 7); ctx.fill();
      ctx.fillStyle = ICON_COL[ic]; ctx.beginPath(); ctx.arc(sx, sy, 8, 0, 7); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.4; ctx.stroke(); ctx.lineWidth = 0.7;
      ctx.fillStyle = '#fff'; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'center'; ctx.fillText(ICON_CH[ic], sx, sy + (ic === 3 ? 1 : 4));
    }
  }

  G.render = function (dtReal, simRunning) {
    const S = G.S; if (!S || !ctx) return;
    fdt = dtReal; time += dtReal; running = simRunning; lights.length = 0;
    const sd = S.t / G.SEASON_DAYS, si = Math.floor(sd) % 4, bf = Math.min(1, (sd % 1) * 3), pi = (si + 3) % 4;
    vs = bf < 0.5 && S.t > 1 ? pi : si;
    pal = PAL.map(p => { const a = S.t > 1 ? p[pi] : p[si], b = p[si]; return [lerp3(a, b, bf, 0.965), lerp3(a, b, bf, 1), lerp3(a, b, bf, 1.035)]; });
    const ph = S.t % 1, sm = t => t * t * (3 - 2 * t);
    night = !G.nightOn ? 0 : ph > 0.76 ? sm(Math.min(1, (ph - 0.76) / 0.08)) : ph < 0.04 ? 1 : ph < 0.12 ? 1 - sm((ph - 0.04) / 0.08) : 0;

    ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.fillStyle = vs === 3 ? '#31506a' : '#27506b'; ctx.fillRect(0, 0, W, H);
    const z = cam.z; ctx.setTransform(z * DPR, 0, 0, z * DPR, (W / 2 - cam.x * z) * DPR, (H / 2 - cam.y * z) * DPR);
    ctx.lineWidth = 0.7; ctx.lineJoin = 'round';
    const L = cam.x - W / 2 / z, R = cam.x + W / 2 / z, T = cam.y - H / 2 / z, Bt = cam.y + H / 2 / z;
    const s0 = Math.floor(T / 16) - 2, s1 = Math.ceil(Bt / 16) + 7, d0 = Math.floor(L / 32) - 2, d1 = Math.ceil(R / 32) + 2;
    drawGround(S, s0, s1, d0, d1);

    // gather depth-sorted objects
    const objs = [], terr = S.terr, occ = S.occ;
    for (let s = Math.max(0, s0); s <= Math.min(2 * N - 2, s1); s++) for (let d = d0; d <= d1; d++) {
      if ((s + d) & 1) continue; const x = (s + d) >> 1, y = (s - d) >> 1; if (x < 0 || y < 0 || x >= N || y >= N) continue;
      const t = terr[y * N + x]; if (occ[y * N + x] !== 0) continue;
      if (t === 2) objs.push([s + 1, 0, x, y]); else if (t === 3 || t === 4) objs.push([s + 1, 1, x, y]);
    }
    for (const b of S.bl) { const cs = b.x + b.y + b.s, cd = b.x - b.y; if (cs >= s0 - 4 && cs <= s1 + 4 && cd >= d0 - 4 && cd <= d1 + 4) objs.push([cs - 0.01, 2, b]); }
    for (const w of S.walkers) { pathPos(w.path, w.pos, tmp); objs.push([tmp[0] + tmp[1], 3, w, tmp[0], tmp[1]]); }
    for (const p of S.peds) { pathPos(p.path, p.pos, tmp); objs.push([tmp[0] + tmp[1], 4, p, tmp[0] + p.off, tmp[1] - p.off]); }
    objs.sort((a, b) => a[0] - b[0]);
    const carts = S.pol.carts;
    for (const o of objs) {
      if (o[1] === 0) {
        const x = o[2], y = o[3], bx = (x - y) * 32, by = (x + y) * 16 + 16;
        const h1 = hash(x, y), h2 = hash(y, x + 9);
        tree(bx - 10 + h1 * 8, by - 3 + h2 * 5, 0.85 + h2 * 0.3, h1 > 0.45 ? 0 : 1, x);
        tree(bx + 9 - h2 * 7, by + 4 + h1 * 4, 0.8 + h1 * 0.35, h2 > 0.5 ? 0 : 1, y);
      } else if (o[1] === 1) rocks(o[2], o[3], terr[o[3] * N + o[2]] === 4);
      else if (o[1] === 2) drawBuilding(S, o[2]);
      else if (o[1] === 3) { const w = o[2]; person((o[3] - o[4]) * 32, (o[3] + o[4]) * 16, '#7a5a3a', w.id, w.q > 0 ? GOODS[w.g].c : null, carts); }
      else person((o[3] - o[4]) * 32, (o[3] + o[4]) * 16, PED[o[2].c], o[2].id, null, false);
    }

    // particles
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.life += dtReal; if (p.life > p.max) { parts.splice(i, 1); continue; }
      p.x += p.vx * dtReal; p.y += p.vy * dtReal; const f = p.life / p.max;
      ctx.fillStyle = 'rgba(' + p.col + ',' + (0.5 * (1 - f)) + ')'; ctx.beginPath(); ctx.arc(p.x, p.y, p.s + f * 7, 0, 7); ctx.fill();
    }
    if (parts.length > 600) parts.splice(0, parts.length - 600);
    // cloud shadows
    ctx.fillStyle = 'rgba(10,20,40,.07)';
    for (const c of clouds) { c.x += dtReal * 14; if (c.x > N * 34) c.x = -N * 34; ctx.beginPath(); ctx.ellipse(c.x, c.y, c.r * 1.6, c.r * 0.6, 0, 0, 7); ctx.fill(); }

    // tool ghost, selection
    const ui = G.ui;
    if (ui.sel) { const b = G.bmap.get(ui.sel); if (b) { footprint(b.x, b.y, b.s, null, 'rgba(255,255,255,' + (0.6 + Math.sin(time * 5) * 0.3) + ')'); const d = B[b.type]; if (d.radius) ring(b.x + b.s / 2, b.y + b.s / 2, d.radius, 'rgba(255,224,138,0.9)'); } }
    if (ui.tool && ui.hover && !ui.modal) {
      if (ui.path.length) { for (const k of ui.path) { const x = k % N, y = (k / N) | 0; const okr = ui.tool !== 'bulldoze' && G.canPlace('road', x, y).ok; footprint(x, y, 1, ui.tool === 'bulldoze' ? 'rgba(255,90,70,.6)' : okr ? 'rgba(60,255,110,' + (0.72 + Math.sin(time * 6) * 0.12) + ')' : 'rgba(255,70,60,.6)', okr ? '#f2fff2' : null); } }
      else if (ui.tool === 'bulldoze') footprint(ui.hover[0], ui.hover[1], 1, 'rgba(226,104,92,.5)', '#e2685c');
      else {
        const d = B[ui.tool], x = ui.hover[0] - Math.floor(d.size / 2), y = ui.hover[1] - Math.floor(d.size / 2), ok = G.canPlace(ui.tool, x, y).ok;
        footprint(x, y, d.size, ok ? (ui.tool === 'road' ? 'rgba(60,255,110,.78)' : 'rgba(90,240,120,.5)') : 'rgba(255,80,70,.5)', ok ? '#eaffea' : '#ff6a5c');
        if (d.radius) ring(x + d.size / 2, y + d.size / 2, d.radius, ok ? 'rgba(255,224,138,0.9)' : 'rgba(226,104,92,0.8)');
        if (d.site === 'forest') ring(x + 1, y + 1, 4.5, 'rgba(124,198,106,0.8)'); if (d.site === 'stone' || d.site === 'ore') ring(x + 1, y + 1, 3.6, 'rgba(200,200,210,0.8)');
        if (ui.tool !== 'road' && G.inB(x, y)) { ctx.globalAlpha = 0.7; ox = x; oy = y; iconMode = true; D[ui.tool]({ type: ui.tool, id: 3, x, y, s: d.size, built: 1, staff: 1, level: 1, pop: 0, in: {}, out: 0 }); iconMode = false; ctx.globalAlpha = 1; }
      }
    }
    // floaters
    ctx.textAlign = 'center'; ctx.font = 'bold 13px Georgia, serif';
    for (let i = floaters.length - 1; i >= 0; i--) {
      const f = floaters[i]; f.life += dtReal; if (f.life > 2.4) { floaters.splice(i, 1); continue; }
      const px = (f.x - f.y) * 32, py = (f.x + f.y) * 16 - 50 - f.life * 16; ctx.globalAlpha = Math.min(1, 2.4 - f.life);
      ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.lineWidth = 3; ctx.strokeText(f.text, px, py); ctx.fillStyle = f.col; ctx.fillText(f.text, px, py); ctx.globalAlpha = 1; ctx.lineWidth = 0.7;
    }
    // night
    if (night > 0) {
      ctx.save(); ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      ctx.fillStyle = 'rgba(14,20,56,' + (night * 0.56) + ')'; ctx.fillRect(0, 0, W, H);
      if (night < 1) { ctx.fillStyle = 'rgba(255,120,50,' + (Math.sin(night * Math.PI) * 0.13) + ')'; ctx.fillRect(0, 0, W, H); }
      ctx.restore(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = night;
      for (let i = 0; i < lights.length; i += 3) { const r = lights[i + 2]; ctx.drawImage(glowSprite, lights[i] - r, lights[i + 1] - r, r * 2, r * 2); }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
    // birds & snow (screen space)
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (night < 0.5 && vs !== 3) {
      ctx.strokeStyle = 'rgba(30,35,50,.55)'; ctx.lineWidth = 1.3;
      for (let i = 0; i < 4; i++) { const bx = ((time * 34 + i * 22) % (W + 300)) - 150, by = 120 + Math.sin(time * 0.4 + i) * 40 + i * 13, fl = Math.sin(time * 9 + i * 1.7) * 4; ctx.beginPath(); ctx.moveTo(bx - 6, by - fl); ctx.lineTo(bx, by); ctx.lineTo(bx + 6, by - fl); ctx.stroke(); }
    }
    if (si === 3 || (si === 0 && bf < 1 && S.t > 1)) {
      ctx.fillStyle = 'rgba(255,255,255,' + (si === 3 ? 0.85 : 0.85 * (1 - bf)) + ')';
      for (let i = 0; i < 110; i++) { const fx = (hash(i, 1) * W + time * 18 * (hash(i, 2) - 0.3) + Math.sin(time + i) * 12) % W, fy = (hash(i, 3) * H + time * (28 + hash(i, 4) * 34)) % H; ctx.beginPath(); ctx.arc((fx + W) % W, fy, 1 + hash(i, 5) * 1.6, 0, 7); ctx.fill(); }
    }
  };

  G.drawIcon = function (canvas, type) {
    const c2 = canvas.getContext('2d'), d = B[type], s = d.size, save = ctx, k = Math.min(canvas.width / (s * 64 + 6), canvas.height / (s * 32 + (type === 'watch' ? 76 : 56)));
    ctx = c2; iconMode = true; ox = oy = 0; const n0 = night, v0 = vs; night = 0; vs = 1;
    c2.setTransform(1, 0, 0, 1, 0, 0); c2.clearRect(0, 0, canvas.width, canvas.height);
    c2.setTransform(k, 0, 0, k, canvas.width / 2, canvas.height - (s * 32 + 3) * k); c2.lineWidth = 0.7; c2.lineJoin = 'round';
    if (type === 'road') { c2.fillStyle = '#7daa58'; dia(0, 0); c2.fill(); c2.fillStyle = '#8f8672'; tq(0, 0, 0.16, 0, 0.84, 1); c2.fillStyle = '#c8bea6'; tq(0, 0, 0.23, 0, 0.77, 1); }
    else if (type === 'bulldoze') { c2.fillStyle = '#8a6f4a'; dia(0, 0); c2.fill(); c2.strokeStyle = '#e2685c'; c2.lineWidth = 5; c2.beginPath(); c2.moveTo(-12, 8); c2.lineTo(12, 24); c2.moveTo(12, 8); c2.lineTo(-12, 24); c2.stroke(); }
    else D[type]({ type, id: 3, x: 0, y: 0, s, built: 1, staff: 1, level: 2, pop: 1, in: { bread: 9, fish: 9, cloth: 9, ale: 9 }, out: 0, stock: { planks: 180 } });
    iconMode = false; ctx = save; night = n0; vs = v0;
  };
})();
