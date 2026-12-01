/* The 1st Citizen — simulation: map, logistics, citizens, politics. No DOM access. */
(function () {
  'use strict';
  const G = window.G, N = G.N, B = G.BUILD, T = G.T, GOODS = G.GOODS;
  let S = null;
  G.listeners = [];
  const emit = (e, p) => { for (const f of G.listeners) f(e, p); };
  const rnd = Math.random, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const idx = (x, y) => y * N + x, inB = (x, y) => x >= 0 && y >= 0 && x < N && y < N;
  G.idx = idx; G.inB = inB; G.clamp = clamp;
  G.bmap = new Map();
  const CAP = G.CAP = [0, 6, 10, 14, 18];
  const REQ = G.REQ = [[], [], ['food', 'water'], ['food', 'water', 'cloth', 'tavern', 'faith'],
    ['food', 'water', 'cloth', 'tavern', 'faith', 'variety', 'health', 'school', 'safety', 'beauty']];
  G.NEEDN = { food: 'Food', water: 'Well water', cloth: 'Cloth', tavern: 'Taberna with wine', faith: 'Temple', variety: 'Bread and fish', health: 'Thermae', school: 'Ludus', safety: 'Vigiles', beauty: 'Gardens nearby' };
  const CATP = { food: 1, logistics: 2, service: 3, civic: 3, industry: 4 };
  const FARM_SEASON = [0.8, 1.2, 1.4, 0];
  const RATION = [0.7, 1, 1.3], WAGE = [0.65, 1, 1.5], INCOME = [3, 6, 14];
  // mood from services per class: [present, absent]
  const SV = {
    tavern: [[5, -2], [5, -5], [4, -5]], faith: [[5, -2], [5, -4], [4, -5]], cloth: [[3, 0], [4, -6], [4, -8]],
    school: [[2, 0], [5, -3], [5, -6]], health: [[4, -1], [5, -4], [5, -7]], safety: [[3, -1], [4, -3], [6, -8]]
  };
  const SVN = { tavern: 'Taberna', faith: 'Temple', cloth: 'Clothing', school: 'Schooling', health: 'Baths', safety: 'Vigiles' };

  function log(m, k) {
    S.log.unshift({ d: Math.floor(S.t), m, k: k || 'info' });
    if (S.log.length > 80) S.log.pop();
    emit('log', { m, k: k || 'info' });
  }
  G.log = log;
  G.cal = () => { const d = Math.floor(S.t); return { day: d, season: Math.floor(d / 4) % 4, year: Math.floor(d / 16) + 1, dos: d % 4 + 1 }; };
  const season = () => Math.floor(Math.floor(S.t) / 4) % 4;

  /* ---------- map generation ---------- */
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function vnoise(rng, c) {
    const g = [], w = c + 2; for (let i = 0; i < w * w; i++) g.push(rng());
    const sm = t => t * t * (3 - 2 * t);
    return (u, v) => {
      const x = u * c, y = v * c, xi = Math.floor(x), yi = Math.floor(y), fx = sm(x - xi), fy = sm(y - yi);
      const a = g[yi * w + xi], b = g[yi * w + xi + 1], d = g[(yi + 1) * w + xi], e = g[(yi + 1) * w + xi + 1];
      return a + (b - a) * fx + (d - a) * fy + (a - b - d + e) * fx * fy;
    };
  }
  function genMap(seed, hx, hy) {
    const r = mulberry(seed), n1 = vnoise(r, 5), n2 = vnoise(r, 11), n3 = vnoise(r, 7), terr = new Uint8Array(N * N);
    const ph = r() * 6, ph2 = r() * 6;
    const rx = y => N * 0.25 + Math.sin(y * 0.13 + ph) * 4.5 + Math.sin(y * 0.31 + ph2) * 1.8;
    const lx = N * 0.76 + (r() - 0.5) * 5, ly = N * 0.78 + (r() - 0.5) * 5;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x / N, v = y / N, dr = Math.abs(x - rx(y)), dl = Math.hypot(x - lx, y - ly) + (n2(u, v) - 0.5) * 4;
      let t = T.GRASS;
      if (dr < 1.7 + n2(u, v) * 0.8 || dl < 4.2) t = T.WATER;
      else if ((dr < 8 || dl < 8) && n3(u, v) > 0.4) t = T.FERTILE;
      else if (n1(u, v) * 0.6 + n2(u, v) * 0.4 > 0.54) t = T.FOREST;
      terr[idx(x, y)] = t;
    }
    const cluster = (type, count) => {
      for (let k = 0, tries = 0; k < count && tries < 400; tries++) {
        const cx = 4 + Math.floor(r() * (N - 8)), cy = 4 + Math.floor(r() * (N - 8)), d = Math.hypot(cx - hx, cy - hy);
        if (d < 9 || d > 21 || terr[idx(cx, cy)] === T.WATER || terr[idx(cx, cy)] === T.STONE || terr[idx(cx, cy)] === T.ORE) continue;
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
          const x = cx + dx, y = cy + dy;
          if (inB(x, y) && Math.hypot(dx, dy) < 2.3 && r() < 0.75 && terr[idx(x, y)] !== T.WATER) terr[idx(x, y)] = type;
        }
        k++;
      }
    };
    cluster(T.STONE, 3); cluster(T.ORE, 3);
    for (let dy = -4; dy <= 7; dy++) for (let dx = -4; dx <= 7; dx++) { const i = idx(hx + dx, hy + dy); if (terr[i] !== T.FERTILE) terr[i] = T.GRASS; }
    return terr;
  }

  /* ---------- game lifecycle ---------- */
  G.newGame = function (seed) {
    seed = seed || (Math.random() * 1e9) | 0;
    const hx = Math.round(N * 0.54), hy = Math.round(N * 0.44);
    S = G.S = {
      v: 2, seed, t: 0.3, terr: genMap(seed, hx, hy), occ: new Int32Array(N * N), bl: [], nid: 1, gold: 2500,
      walkers: [], peds: [], log: [],
      pol: { taxL: 10, taxA: 10, taxM: 10, wage: 1, ration: 1, dole: false, agraria: false, tributa: false, sabbath: false, carts: false, patrol: false, sumptuaria: false, curfew: false },
      trade: {}, festival: 0, festCd: 0, strike: 0, unrest: 0, crime: 0, plague: 0, toolF: 1, slow: false, evade: false,
      term: 1, nextElection: G.TERM_DAYS, auct: 20, canvass: 0, rival: null, princeps: false, over: false, sandbox: false, ms: 0, mandate: 0, monument: false,
      stats: { pop: 0, cap: 0, popC: [0, 0, 0], appr: 55, apprC: [55, 55, 55], labour: 0, jobs: 0, employed: 0, unemp: 0, sick: 0, lv: [0, 0, 0, 0, 0], needs: {} },
      griev: [[], [], []], fin: { tax: 0, wages: 0, upkeep: 0, edicts: 0, trade: 0 },
      pc: {}, made: {}, trend: {}, prevStock: null,
      acc: 0, pedAcc: 0, covDirty: true, roadDirty: true, hall: [hx, hy]
    };
    for (const g in GOODS) S.trade[g] = { mode: 0, keep: 30 };
    G.bmap.clear();
    const hall = addBuilding('townhall', hx, hy, true);
    hall.stock = { planks: 160, stone: 50, tools: 14, bread: 90, fish: 40, grain: 20, logs: 10 };
    for (let x = hx - 4; x <= hx + 7; x++) if (S.terr[idx(x, hy + 3)] !== T.WATER) S.occ[idx(x, hy + 3)] = -1;
    newRival();
    log('The centuries have elected you consul of a new colony. Build a city worthy of the Republic.', 'good');
    return S;
  };
  G.save = function () {
    const o = Object.assign({}, S, { terr: Array.from(S.terr), occ: Array.from(S.occ), walkers: [], peds: [] });
    return JSON.stringify(o, (k, v) => (k === 'cov' || k === 'guard') ? undefined : v);
  };
  G.load = function (str) {
    const o = JSON.parse(str);
    if (!o || o.v !== 2) throw new Error('Incompatible save');
    o.terr = Uint8Array.from(o.terr); o.occ = Int32Array.from(o.occ); o.walkers = []; o.peds = [];
    S = G.S = o; G.bmap.clear();
    S.pc = S.pc || {}; S.made = S.made || {}; S.trend = S.trend || {}; S.prevStock = S.prevStock || null;
    for (const b of S.bl) { G.bmap.set(b.id, b); b.inc = {}; b.resv = 0; b.resvSpace = 0; b.busy = 0; }
    S.covDirty = S.roadDirty = true;
    return S;
  };

  /* ---------- stock helpers ---------- */
  const whTotal = w => { let n = 0; for (const g in w.stock) n += w.stock[g]; return n; };
  G.whTotal = whTotal;
  G.stock = function (g) { let n = 0; for (const b of S.bl) if (b.stock && b.built >= 1) n += b.stock[g] || 0; return n; };
  G.storage = function () { let c = 0, u = 0; for (const b of S.bl) if (b.stock && b.built >= 1) { c += B[b.type].storage; u += whTotal(b); } return [u, c]; };
  function takeGoods(g, n) {
    let left = n;
    for (const b of S.bl) { if (!b.stock || left <= 0) continue; const k = Math.min(left, b.stock[g] || 0); if (k > 0) { b.stock[g] -= k; left -= k; } }
    return n - left;
  }
  function addGoods(g, n) {
    let left = n;
    for (const b of S.bl) {
      if (!b.stock || b.built < 1 || left <= 0) continue;
      const k = Math.min(left, B[b.type].storage - whTotal(b)); if (k > 0) { b.stock[g] = (b.stock[g] || 0) + k; left -= k; }
    }
    return n - left;
  }
  G.afford = function (cost) {
    if (!cost) return true;
    for (const k in cost) { if (k === 'gold') { if (S.gold < cost.gold) return false; } else if (G.stock(k) < cost[k]) return false; }
    return true;
  };
  function pay(cost) { for (const k in cost) { if (k === 'gold') S.gold -= cost.gold; else takeGoods(k, cost[k]); } }

  /* ---------- placement ---------- */
  function siteInfo(type, x, y) {
    const d = B[type], s = d.size, cx = x + s / 2, cy = y + s / 2;
    const count = (tt, r, free) => {
      let c = 0; const R = Math.ceil(r);
      for (let j = Math.floor(cy) - R; j <= Math.floor(cy) + R; j++) for (let i = Math.floor(cx) - R; i <= Math.floor(cx) + R; i++)
        if (inB(i, j) && S.terr[idx(i, j)] === tt && Math.hypot(i + 0.5 - cx, j + 0.5 - cy) <= r && (!free || S.occ[idx(i, j)] === 0)) c++;
      return c;
    };
    if (d.site === 'fertile') { let c = 0; for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) if (inB(x + i, y + j) && S.terr[idx(x + i, y + j)] === T.FERTILE) c++; return { f: 0.6 + 0.8 * c / (s * s), ok: true, label: 'Soil' }; }
    if (d.site === 'forest') { const c = count(T.FOREST, 4.5, true); return { f: Math.min(1, c / 12), ok: c >= 3, label: 'Forest', why: 'Needs forest within 4 tiles' }; }
    if (d.site === 'stone') { const c = count(T.STONE, 3.6); return { f: Math.min(1, c / 4), ok: c >= 1, label: 'Stone', why: 'Needs rock outcrops within 3 tiles' }; }
    if (d.site === 'ore') { const c = count(T.ORE, 3.6); return { f: Math.min(1, c / 4), ok: c >= 1, label: 'Ore', why: 'Needs ore seams within 3 tiles' }; }
    if (d.site === 'water') { const c = count(T.WATER, 2.6); return { f: Math.min(1, c / 5), ok: c >= 2, label: 'Waters', why: 'Must stand beside water' }; }
    return null;
  }
  G.siteInfo = siteInfo;
  G.roadCost = (x, y) => S.terr[idx(x, y)] === T.WATER ? 15 : 3;
  G.canPlace = function (type, x, y) {
    const d = B[type], s = d.size;
    if (type === 'road') {
      if (!inB(x, y)) return { ok: false, why: 'Out of bounds' };
      const t = S.terr[idx(x, y)];
      if (S.occ[idx(x, y)] !== 0) return { ok: false, why: 'Occupied' };
      if (t === T.STONE || t === T.ORE) return { ok: false, why: 'Cannot build on rock' };
      if (S.gold < G.roadCost(x, y)) return { ok: false, why: 'Not enough denarii' };
      return { ok: true };
    }
    for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) {
      if (!inB(x + i, y + j)) return { ok: false, why: 'Out of bounds' };
      const t = S.terr[idx(x + i, y + j)];
      if (S.occ[idx(x + i, y + j)] !== 0) return { ok: false, why: 'Occupied' };
      if (t === T.WATER) return { ok: false, why: 'Cannot build on water' };
      if (t === T.STONE || t === T.ORE) return { ok: false, why: 'Cannot build on rock' };
    }
    const si = siteInfo(type, x, y);
    if (si && !si.ok) return { ok: false, why: si.why, site: si };
    if (type === 'monument' && S.bl.some(b => b.type === 'monument')) return { ok: false, why: 'One monument is vanity enough' };
    if (!G.afford(d.cost)) return { ok: false, why: 'Cannot afford', site: si };
    return { ok: true, site: si };
  };
  function addBuilding(type, x, y, instant) {
    const d = B[type];
    const b = { id: S.nid++, type, x, y, s: d.size, built: instant ? 1 : 0, staff: 0, staffN: 0, prog: 0, in: {}, inc: {}, out: 0, resv: 0, fire: 0, paused: false, prio: false, road: false, stall: '', site: 1, cool: 0, busy: 0, resvSpace: 0 };
    if (d.storage) b.stock = {};
    if (type === 'house') Object.assign(b, { level: 1, pop: 0, larder: 0, hunger: 0, cloth: 0, happy: 55, evo: 0, sick: 0, tB: -99, tF: -99, rs: 0, n: {} });
    const si = siteInfo(type, x, y); if (si) b.site = si.f;
    for (let j = 0; j < d.size; j++) for (let i = 0; i < d.size; i++) { const k = idx(x + i, y + j); S.occ[k] = b.id; if (S.terr[k] === T.FOREST) S.terr[k] = T.GRASS; }
    S.bl.push(b); G.bmap.set(b.id, b); S.covDirty = S.roadDirty = true;
    return b;
  }
  G.place = function (type, x, y) {
    if (!G.canPlace(type, x, y).ok) return null;
    if (type === 'road') { S.gold -= G.roadCost(x, y); S.occ[idx(x, y)] = -1; S.roadDirty = true; return true; }
    pay(B[type].cost);
    return addBuilding(type, x, y, false);
  };
  function removeBuilding(b) {
    for (let j = 0; j < b.s; j++) for (let i = 0; i < b.s; i++) S.occ[idx(b.x + i, b.y + j)] = 0;
    S.bl.splice(S.bl.indexOf(b), 1); G.bmap.delete(b.id); S.covDirty = S.roadDirty = true;
    if (b.type === 'monument') S.monument = false;
  }
  G.demolish = function (x, y) {
    if (!inB(x, y)) return false;
    const o = S.occ[idx(x, y)];
    if (o === -1) { S.occ[idx(x, y)] = 0; S.roadDirty = true; return true; }
    if (o > 0) {
      const b = G.bmap.get(o); if (!b || b.type === 'townhall') return false;
      const c = B[b.type].cost; if (c && c.gold) S.gold += Math.round(c.gold * 0.3);
      removeBuilding(b); return true;
    }
    return false;
  };

  /* ---------- roads & paths ---------- */
  function adjRoads(b) {
    const r = [], s = b.s, add = (x, y) => { if (inB(x, y) && S.occ[idx(x, y)] === -1) r.push(idx(x, y)); };
    for (let i = 0; i < s; i++) { add(b.x + i, b.y - 1); add(b.x + i, b.y + s); add(b.x - 1, b.y + i); add(b.x + s, b.y + i); }
    return r;
  }
  const prev = new Int32Array(N * N), queue = new Int32Array(N * N), mark = new Uint8Array(N * N);
  function findPath(a, b) {
    const src = adjRoads(a), dst = adjRoads(b);
    if (!src.length || !dst.length) return null;
    prev.fill(-2); for (const k of dst) mark[k] = 1;
    let h = 0, t = 0, res = null;
    for (const s of src) { prev[s] = -1; queue[t++] = s; }
    while (h < t) {
      const c = queue[h++];
      if (mark[c]) { res = []; let k = c; while (k >= 0) { res.push(k); k = prev[k]; } res.reverse(); break; }
      const x = c % N, y = (c / N) | 0;
      if (x > 0 && S.occ[c - 1] === -1 && prev[c - 1] === -2) { prev[c - 1] = c; queue[t++] = c - 1; }
      if (x < N - 1 && S.occ[c + 1] === -1 && prev[c + 1] === -2) { prev[c + 1] = c; queue[t++] = c + 1; }
      if (y > 0 && S.occ[c - N] === -1 && prev[c - N] === -2) { prev[c - N] = c; queue[t++] = c - N; }
      if (y < N - 1 && S.occ[c + N] === -1 && prev[c + N] === -2) { prev[c + N] = c; queue[t++] = c + N; }
    }
    for (const k of dst) mark[k] = 0;
    return res;
  }

  /* ---------- coverage ---------- */
  const act = b => b.built >= 1 && !(b.fire > 0) && !b.paused && (b.staff >= 0.34 || b.type === 'townhall');
  G.act = act;
  function coverage() {
    S.covDirty = false;
    const svc = S.bl.filter(b => B[b.type].radius && b.built >= 1), pol = S.bl.filter(b => B[b.type].poll && b.built >= 1);
    S.monument = S.bl.some(b => b.type === 'monument' && b.built >= 1);
    for (const h of S.bl) {
      const cx = h.x + h.s / 2, cy = h.y + h.s / 2, house = h.type === 'house';
      if (house) { h.cov = { market: [], well: [], tavern: [], faith: [], health: [], school: [], safety: [] }; h.beauty = 0; h.poll = 0; }
      h.wat = false; h.guard = [];
      for (const s of svc) {
        const ds = B[s.type], d = Math.hypot(s.x + s.s / 2 - cx, s.y + s.s / 2 - cy);
        if (d > ds.radius) continue;
        if (ds.service === 'well') h.wat = true;
        if (ds.service === 'safety') h.guard.push(s);
        if (house) { if (ds.service === 'beauty') h.beauty += ds.beauty * (1 - d / ds.radius * 0.5); else h.cov[ds.service].push(s); }
      }
      if (house) for (const p of pol) { const d = Math.hypot(p.x + p.s / 2 - cx, p.y + p.s / 2 - cy); if (d < 4.5) h.poll += B[p.type].poll * (1 - d / 4.5); }
    }
  }
  function roads() { S.roadDirty = false; for (const b of S.bl) b.road = adjRoads(b).length > 0; }

  /* ---------- staffing ---------- */
  function staffing() {
    let adults = 0;
    for (const b of S.bl) if (b.type === 'house' && !(b.sick > 0)) adults += b.pop * 0.6;
    let L = Math.floor(adults); const labour = L; let jobs = 0, emp = 0;
    const list = [];
    for (const b of S.bl) {
      const d = B[b.type];
      if (!d.workers) { b.staff = 1; continue; }
      if (b.built < 1 || b.paused || b.fire > 0) { b.staff = 0; b.staffN = 0; continue; }
      list.push(b); jobs += d.workers;
    }
    const key = b => b.type === 'townhall' ? -1 : (b.prio ? 0 : 10) + CATP[B[b.type].cat];
    list.sort((a, b) => key(a) - key(b) || a.id - b.id);
    // when labour is short, favoured buildings fill first and the rest share what is left pro rata
    let favJobs = 0; for (const b of list) if (key(b) <= 0) favJobs += B[b.type].workers;
    const ratio = jobs - favJobs > 0 ? clamp((L - favJobs) / (jobs - favJobs), 0, 1) : 1;
    for (const b of list) { const w = B[b.type].workers, n = Math.min(L, key(b) <= 0 ? w : Math.floor(w * ratio)); L -= n; b.staffN = n; }
    for (const b of list) { const w = B[b.type].workers; if (L > 0 && b.staffN < w) { b.staffN++; L--; } emp += b.staffN; b.staff = b.staffN / w; }
    const st = S.stats; st.labour = labour; st.jobs = jobs; st.employed = emp; st.unemp = labour > 0 ? (labour - emp) / labour : 0;
  }

  /* ---------- production ---------- */
  function wantsOf(b, d) {
    if (d.wants) return d.wants;
    if (d.in) { if (!d._w) { d._w = {}; for (const g in d.in) d._w[g] = Math.max(8, Math.ceil(d.in[g] * d.rate * 2)); } return d._w; }
    return null;
  }
  G.wantsOf = wantsOf;
  function produce(b, d, dt) {
    let eff = b.staff * S.toolF * (S.strike > 0 ? 0 : 1) * (S.pol.sabbath ? 0.88 : 1) * b.site;
    const se = season();
    if (b.type === 'farm') eff *= FARM_SEASON[se] * (S.pol.agraria ? 1.15 : 1);
    else if (se === 3 && b.type === 'fishery') eff *= 0.6;
    else if (se === 3 && b.type === 'pasture') eff *= 0.5;
    if (S.slow && d.cat === 'industry') eff *= 0.5;
    b.prog += d.rate * eff * dt; b.stall = '';
    for (let guard = 0; b.prog >= 1 && guard < 30; guard++) {
      if (b.out + d.per > d.ocap) { b.prog = 1; b.stall = 'full'; break; }
      let miss = '';
      if (d.in) for (const g in d.in) if ((b.in[g] || 0) < d.in[g]) { miss = g; break; }
      if (miss) { b.prog = 1; b.stall = miss; break; }
      if (d.in) for (const g in d.in) b.in[g] -= d.in[g];
      b.out += d.per; b.prog -= 1; S.pc[d.out] = (S.pc[d.out] || 0) + d.per;
    }
  }

  /* ---------- porters ---------- */
  const carryCap = () => S.pol.carts ? 20 : 12;
  function tryDispatch(w) {
    const carry = carryCap(), free = B[w.type].storage - whTotal(w) - w.resvSpace;
    const wx = w.x + w.s / 2, wy = w.y + w.s / 2, cands = [];
    for (const b of S.bl) {
      if (b === w || b.built < 1 || !b.road || b.fire > 0) continue;
      const d = B[b.type], dist = Math.abs(b.x + b.s / 2 - wx) + Math.abs(b.y + b.s / 2 - wy);
      if (d.out) {
        const avail = b.out - b.resv;
        if (free >= 1 && avail >= Math.min(carry * 0.5, d.ocap * 0.4))
          cands.push({ b, mode: 0, g: d.out, q: Math.min(carry, avail, free), sc: avail / d.ocap + 0.4 + (d.out === 'bread' || d.out === 'fish' ? 0.3 : 0) - dist * 0.014 });
      }
      const wn = wantsOf(b, d);
      if (wn && !b.paused) for (const g in wn) {
        const cap = wn[g], have = (b.in[g] || 0) + (b.inc[g] || 0), need = cap - have, ws = w.stock[g] || 0;
        if (ws >= 1 && need >= Math.min(carry * 0.5, cap * 0.4))
          cands.push({ b, mode: 1, g, q: Math.min(carry, need, ws), sc: (need / cap) * 1.2 + ((b.in[g] || 0) < cap * 0.15 ? 0.8 : 0) + (d.service ? 0.3 : 0) - dist * 0.014 });
      }
    }
    cands.sort((a, b) => b.sc - a.sc);
    for (let i = 0; i < Math.min(3, cands.length); i++) {
      const c = cands[i], t = c.b, path = findPath(w, t);
      if (!path) continue;
      // every trip works both ways: carry inputs out, bring finished goods home
      const wk = { home: w.id, target: t.id, path, pos: 0, back: false, wait: 0, id: S.nid++, g: null, q: 0, del: false, pg: B[t.type].out || null, plan: 0 };
      if (c.mode === 0) {
        wk.plan = c.q; t.resv += c.q; w.resvSpace += c.q;
        const wn = wantsOf(t, B[t.type]); let bg = null, bn = 2;
        if (wn && !t.paused) for (const g in wn) { const need = wn[g] - (t.in[g] || 0) - (t.inc[g] || 0); if (need > bn && (w.stock[g] || 0) >= 1) { bg = g; bn = need; } }
        if (bg) { wk.g = bg; wk.q = Math.min(carry, bn, w.stock[bg]); wk.del = true; }
      } else { wk.g = c.g; wk.q = c.q; wk.del = true; }
      if (wk.del) { w.stock[wk.g] -= wk.q; t.inc[wk.g] = (t.inc[wk.g] || 0) + wk.q; }
      w.busy++; S.walkers.push(wk); return true;
    }
    return false;
  }
  function moveWalkers(dt) {
    const v = 56 * dt;
    for (let i = S.walkers.length - 1; i >= 0; i--) {
      const w = S.walkers[i], L = w.path.length - 1;
      if (w.wait > 0) { w.wait -= dt; continue; }
      if (!w.back) {
        w.pos += v;
        if (w.pos >= L) {
          w.pos = L; w.back = true; w.wait = 0.012;
          const t = G.bmap.get(w.target), h = G.bmap.get(w.home);
          if (t) {
            if (w.del && w.q > 0) { t.in[w.g] = (t.in[w.g] || 0) + w.q; t.inc[w.g] = Math.max(0, (t.inc[w.g] || 0) - w.q); w.q = 0; }
            w.del = false;
            if (w.pg) {
              let k = 0;
              if (w.plan > 0) { k = Math.max(0, Math.min(w.plan, t.out)); t.resv = Math.max(0, t.resv - w.plan); }
              else if (h) { k = Math.min(carryCap(), Math.max(0, t.out - t.resv), B[h.type].storage - whTotal(h) - h.resvSpace); if (k < 1) k = 0; else { h.resvSpace += k; w.plan = k; } }
              if (k > 0) { t.out -= k; w.g = w.pg; w.q = k; }
            }
          }
        }
      } else {
        w.pos -= v;
        if (w.pos <= 0) {
          const h = G.bmap.get(w.home);
          if (h) { if (w.q > 0) h.stock[w.g] = (h.stock[w.g] || 0) + w.q; if (w.plan > 0) h.resvSpace = Math.max(0, h.resvSpace - w.plan); h.busy = Math.max(0, h.busy - 1); }
          S.walkers.splice(i, 1);
        }
      }
    }
    for (let i = S.peds.length - 1; i >= 0; i--) { const p = S.peds[i]; p.pos += p.v * dt; if (p.pos >= p.path.length - 1) S.peds.splice(i, 1); }
  }
  function spawnPed() {
    const st = S.stats; if (S.peds.length >= Math.min(60, st.pop / 3)) return;
    const houses = S.bl.filter(b => b.type === 'house' && b.pop > 0 && b.road); if (!houses.length) return;
    const others = S.bl.filter(b => b.road && b.built >= 1); if (others.length < 2) return;
    const a = houses[(rnd() * houses.length) | 0], b = others[(rnd() * others.length) | 0];
    if (a === b) return;
    const path = rnd() < 0.5 ? findPath(a, b) : findPath(b, a);
    if (path && path.length > 2) S.peds.push({ path, pos: 0, v: 26 + rnd() * 10, c: (rnd() * 6) | 0, id: S.nid++, off: rnd() * 0.3 - 0.15 });
  }

  /* ---------- households ---------- */
  function restock(h) {
    let want = h.pop * 1.0 - h.larder; if (want <= 0) return;
    for (const m of h.cov.market) {
      if (!act(m)) continue;
      const src = m.type === 'townhall' ? m.stock : m.in;
      const take = (g, n) => { const k = Math.min(n, src[g] || 0); if (k > 0.01) { src[g] -= k; h.larder += k; want -= k; if (g === 'bread') h.tB = S.t; else h.tF = S.t; } };
      take('bread', want / 2); take('fish', want / 2); take('bread', want); take('fish', want);
      if (want <= 0.01) break;
    }
  }
  function getCloth(h) {
    const need = Math.max(0.3, h.pop * 0.12);
    for (const m of h.cov.market) {
      if (!act(m)) continue;
      const src = m.type === 'townhall' ? m.stock : m.in;
      if ((src.cloth || 0) >= need) { src.cloth -= need; h.cloth = 1; return; }
    }
  }
  function needsOf(h) {
    const c = h.cov, any = a => { for (const b of a) if (act(b)) return true; return false; };
    let tav = false; for (const b of c.tavern) if (act(b) && (b.in.ale || 0) > 0.2) { tav = true; break; }
    return { food: h.hunger < 0.4, water: any(c.well), variety: S.t - h.tB < 5 && S.t - h.tF < 5, cloth: h.cloth > 0.15, tavern: tav, faith: any(c.faith), health: any(c.health), school: any(c.school), safety: any(c.safety), beauty: h.beauty - h.poll >= 1 };
  }
  const meets = (n, lv) => REQ[lv].every(k => n[k]);
  function factors(h, n) {
    const P = S.pol, c = h.level <= 2 ? 0 : h.level === 3 ? 1 : 2, f = [], st = S.stats;
    f.push(['Daily bread', h.hunger > 0.4 ? -24 : 10]);
    if (n.variety) f.push(['Varied diet', 5]);
    if (P.ration === 0) f.push(['Meagre rations', -8]); else if (P.ration === 2) f.push(['Generous rations', 6]);
    f.push(['Clean water', n.water ? 5 : -8]);
    for (const k in SV) { const v = SV[k][c][n[k] ? 0 : 1]; if (v) f.push([SVN[k], v]); }
    const tv = Math.round(-([P.taxL, P.taxA, P.taxM][c] - 10) * 1.2); if (tv) f.push(['Taxes', tv]);
    const wv = [[-10, 0, 8], [-6, 0, 5], [3, 0, -4]][c][P.wage]; if (wv) f.push(['Wages', wv]);
    if (st.unemp > 0.08) f.push(['Unemployment', -Math.round(st.unemp * [40, 25, 10][c])]);
    if (S.crime > 15 && !n.safety) f.push(['Crime', -Math.round(S.crime * 0.15)]);
    if (h.poll > 0.5) f.push(['Smoke and noise', -Math.min(12, Math.round(h.poll * 3))]);
    if (h.beauty > 0.5) f.push(['Pleasant streets', Math.min(8, Math.round(h.beauty * 2))]);
    const crowd = Math.min(10, Math.floor(st.pop / 60)); if (crowd > 0) f.push(['Crowded city', -crowd]);
    if (h.sick > 0) f.push(['Sickness', -15]);
    if (S.festival > 0) f.push(['Public games', 10]);
    if (P.dole) f.push(c === 2 ? ['Cost of the dole', -3] : ['Grain dole', c === 0 ? 8 : 2]);
    if (P.sabbath) f.push(['Festival days', 5]);
    if (P.curfew) f.push(['The final decree', -6]);
    const fr = (P.tributa ? [4, 0, -5] : [-5, 1, 4])[c]; if (fr) f.push([P.tributa ? 'Tribal assembly' : 'Voting by centuries', fr]);
    if (P.agraria) { const v = [6, 0, -8][c]; if (v) f.push(['Land reform', v]); }
    if (P.sumptuaria) f.push(['Sumptuary law', [2, -2, -6][c]]);
    if (S.princeps) f.push(['The Princeps', 2]);
    if (S.gold < 0) f.push(['City in debt', -6]);
    if (S.monument) f.push(['The statue', 3]);
    if (S.mandate > 0) f.push(['Fresh mandate', 4]);
    return f;
  }
  G.houseInfo = function (h) {
    const n = needsOf(h), f = factors(h, n); let t = 50; for (const x of f) t += x[1];
    return { needs: n, factors: f, target: clamp(t, 0, 100), missing: h.level < 4 ? REQ[h.level + 1].filter(k => !n[k]) : [] };
  };
  function households(dt) {
    const P = S.pol;
    for (const h of S.bl) {
      if (h.type !== 'house' || h.built < 1 || h.fire > 0 || !h.cov) continue;
      if (h.pop > 0) {
        h.larder -= h.pop * 0.2 * RATION[P.ration] * (P.dole && h.level < 3 ? 1.2 : 1) * dt;
        if (h.larder < 0) { h.larder = 0; h.hunger = Math.min(5, h.hunger + dt); } else h.hunger = Math.max(0, h.hunger - dt * 2);
        h.rs -= dt;
        if (h.rs <= 0) {
          h.rs = 0.05;
          if (h.larder < h.pop * 0.5) restock(h);
          if (h.level >= 2) { if (h.cloth < 0.3) getCloth(h); } else if (h.cloth < 0.3) getCloth(h);
        }
        h.cloth = Math.max(0, h.cloth - dt * 0.12);
      } else h.hunger = 0;
    }
    for (const b of S.bl) if (b.type === 'tavern' && act(b) && (b.in.ale || 0) > 0) b.in.ale = Math.max(0, b.in.ale - Math.min(3, 0.4 + (b.patrons || 0) * 0.025) * dt);
  }
  function slowTick(dtH) {
    staffing();
    const st = S.stats; let pop = 0, cap = 0, sick = 0; const pc = [0, 0, 0], ac = [0, 0, 0], lv = [0, 0, 0, 0, 0];
    const nd = { water: 0, market: 0, tavern: 0, faith: 0, health: 0, school: 0, safety: 0 }; let nh = 0;
    for (const b of S.bl) if (b.type === 'tavern') b.patrons = 0;
    for (const h of S.bl) {
      if (h.type !== 'house' || h.built < 1 || !h.cov) continue;
      const n = needsOf(h); h.n = n;
      const f = factors(h, n); let t = 50; for (const x of f) t += x[1];
      h.happy += (clamp(t, 0, 100) - h.happy) * Math.min(1, dtH * 0.8);
      if (h.level < 4 && meets(n, h.level + 1) && h.pop >= CAP[h.level] * 0.7) { h.evo = Math.max(0, h.evo) + dtH; if (h.evo > 2.5) { h.level++; h.evo = 0; emit('fx', { x: h.x + 1, y: h.y + 1, text: G.HOUSE[h.level], col: '#ffe08a' }); } }
      else if (!meets(n, h.level)) { h.evo = Math.min(0, h.evo) - dtH; if (h.evo < -4) { h.level--; h.evo = 0; h.pop = Math.min(h.pop, CAP[h.level]); emit('fx', { x: h.x + 1, y: h.y + 1, text: 'Decline', col: '#ff9a8a' }); } }
      else h.evo *= 0.9;
      const c = h.level <= 2 ? 0 : h.level === 3 ? 1 : 2;
      pop += h.pop; cap += CAP[h.level]; pc[c] += h.pop; ac[c] += h.pop * h.happy; lv[h.level]++; if (h.sick > 0) sick++;
      nh++; for (const k in nd) if (k === 'market' ? h.cov.market.some(act) : n[k]) nd[k]++;
      for (const tv of h.cov.tavern) tv.patrons += h.pop;
    }
    st.pop = pop; st.cap = cap; st.popC = pc; st.sick = sick; st.lv = lv; st.houses = nh;
    for (const k in nd) nd[k] = nh ? nd[k] / nh : 0; st.needs = nd;
    let tot = 0; for (let c = 0; c < 3; c++) { st.apprC[c] = pc[c] ? ac[c] / pc[c] : 55; tot += ac[c]; }
    st.appr = pop ? tot / pop : 55;
    S.slow = pc[1] > 5 && st.apprC[1] < 25; S.evade = pc[2] > 5 && st.apprC[2] < 25;
  }

  /* ---------- finance ---------- */
  function finance(dt) {
    const P = S.pol, st = S.stats, f = S.fin;
    f.tax = (st.popC[0] * INCOME[0] * P.taxL + st.popC[1] * INCOME[1] * P.taxA + st.popC[2] * INCOME[2] * P.taxM * (S.evade ? 0.5 : 1) * (P.sumptuaria ? 1.25 : 1)) / 100;
    f.wages = st.employed * 0.15 * WAGE[P.wage];
    let up = 0; for (const b of S.bl) if (b.built >= 1) up += B[b.type].up || 0; f.upkeep = up;
    let ed = 0; for (const e of G.LAWS) if (P[e.id]) ed += e.cost; f.edicts = ed;
    S.gold += (f.tax - f.wages - f.upkeep - f.edicts) * dt;
  }
  /* Food on hand everywhere (stores, market stalls, larders), daily appetite and how long it lasts */
  G.foodInfo = function () {
    const P = S.pol; let food = G.stock('bread') + G.stock('fish'), eat = 0;
    for (const b of S.bl) {
      if (b.type === 'market') food += (b.in.bread || 0) + (b.in.fish || 0);
      else if (b.type === 'house' && b.built >= 1) { food += b.larder || 0; eat += b.pop * 0.2 * RATION[P.ration] * (P.dole && b.level < 3 ? 1.2 : 1); }
    }
    const made = (S.made.bread || 0) + (S.made.fish || 0);
    return { food, eat, made, days: eat > 0 ? food / eat : Infinity, season: season() };
  };
  G.net = () => { const f = S.fin; return f.tax + f.trade - f.wages - f.upkeep - f.edicts; };

  /* ---------- daily events ---------- */
  function ignite(b) { if (b.fire > 0 || b.type === 'townhall') return; b.fire = 1.2; emit('fx', { x: b.x + b.s / 2, y: b.y + b.s / 2, text: 'Fire!', col: '#ff8a4a' }); }
  function trade() {
    S.fin.trade = 0;
    const posts = S.bl.filter(b => b.type === 'tradepost' && act(b)); if (!posts.length) return;
    let cap = 0; for (const p of posts) cap += 14 * p.staff;
    for (const g in S.trade) {
      const o = S.trade[g]; if (!o.mode || cap < 1) continue;
      const have = G.stock(g);
      if (o.mode === 2 && have > o.keep) { const n = takeGoods(g, Math.floor(Math.min(cap, have - o.keep))); const v = n * GOODS[g].p * 0.8 * (S.evade ? 0.7 : 1); S.gold += v; S.fin.trade += v; cap -= n; }
      else if (o.mode === 1 && have < o.keep) { const price = GOODS[g].p * 1.5; let n = Math.floor(Math.min(cap, o.keep - have, Math.max(0, S.gold) / price)); if (n > 0) { n = addGoods(g, n); S.gold -= n * price; S.fin.trade -= n * price; cap -= n; } }
    }
  }
  const MILESTONES = G.MILESTONES = [
    { t: 'Settle the colony: build 5 Dwellings beside a road.', r: 100, c: () => count('house') >= 5 },
    { t: 'Bring water: build a Fountain among your dwellings.', r: 60, c: () => count('well') >= 1 },
    { t: 'Grow to 30 citizens. Homes fill when people approve of you and food is on hand.', r: 100, c: () => S.stats.pop >= 30 },
    { t: 'Secure the bread: build a Grain Farm, a Mill and a Bakery.', r: 200, c: () => count('farm') && count('windmill') && count('bakery') },
    { t: 'Open a Macellum and grow to 60 citizens.', r: 150, c: () => count('market') && S.stats.pop >= 60 },
    { t: 'Timber economy: build a Timber Camp and a Sawyard.', r: 150, c: () => count('lumber') && count('sawmill') },
    { t: 'Bread and wine: build a Winery, a Taberna and a Temple.', r: 200, c: () => count('brewery') && count('tavern') && count('chapel') },
    { t: 'Raise the first Equites: grow a home into a Domus (needs cloth, taberna, temple).', r: 250, c: () => S.stats.lv[3] + S.stats.lv[4] > 0 },
    { t: 'Carry a law through the Senate (Senate tab).', r: 150, c: () => G.LAWS.some(l => S.pol[l.id]) },
    { t: 'Win a second consulship.', r: 300, c: () => S.term >= 2 },
    { t: 'Open an Emporium and set an export order in the Trade tab.', r: 200, c: () => count('tradepost') && Object.values(S.trade).some(o => o.mode === 2) },
    { t: 'Grow to 250 citizens.', r: 500, c: () => S.stats.pop >= 250 },
    { t: 'Win three elections and be acclaimed Princeps — First Citizen.', r: 500, c: () => S.princeps },
    { t: 'Raise the Statue of the Princeps.', r: 0, c: () => S.monument }
  ];
  function count(type) { let n = 0; for (const b of S.bl) if (b.type === type && b.built >= 1) n++; return n; }
  G.count = count;

  function newRival() { S.rival = { name: G.RIVALS[(rnd() * G.RIVALS.length) | 0], fac: rnd() < 0.5 ? 0 : 2 }; }
  G.title = () => (S.princeps ? 'Princeps' : 'Consul') + (S.term > 1 ? ' ' + G.roman(S.term) : '');
  G.voteWeights = () => S.pol.tributa ? [1, 1, 1] : [1, 2, 4];
  /* Predicted support per order for the next consular election (0..1) */
  G.forecast = function () {
    const st = S.stats, w = G.voteWeights(), by = []; let tot = 0, yes = 0;
    for (let c = 0; c < 3; c++) {
      const votes = st.popC[c] * w[c], sup = clamp(0.5 + (st.apprC[c] - 50) / 55 + S.canvass - (S.rival && S.rival.fac === c ? 0.06 : 0), 0.03, 0.97);
      by.push({ votes, sup }); tot += votes; yes += votes * sup;
    }
    return { by, share: tot ? yes / tot : 0.5 };
  };
  function election() {
    const f = G.forecast(); let tot = 0, yes = 0;
    for (const o of f.by) { o.sup = clamp(o.sup + (rnd() - 0.5) * 0.06, 0.03, 0.97); tot += o.votes; yes += o.votes * o.sup; }
    const share = tot ? yes / tot : 0.5, win = share >= 0.5;
    const res = { share, by: f.by, win, term: S.term, rival: S.rival, pop: S.stats.pop, year: G.cal().year, tributa: S.pol.tributa };
    S.canvass = 0;
    if (win) {
      S.term++; S.nextElection += G.TERM_DAYS; S.mandate = 5; S.auct = Math.min(100, S.auct + 10);
      log('Returned as consul with ' + Math.round(share * 100) + '% of the vote.', 'good');
      if (S.term >= 4 && !S.princeps) { S.princeps = true; res.princeps = true; log('The Senate acclaims you Princeps — First Citizen of the Republic.', 'good'); }
      newRival();
    } else { S.over = true; log('Defeated at the polls with only ' + Math.round(share * 100) + '% of the vote. ' + S.rival.name + ' takes the fasces.', 'bad'); }
    S.lastEl = res; emit('election', res);
  }
  G.continueSandbox = function () { S.over = false; S.sandbox = true; S.nextElection = 1e9; };
  G.festival = function () {
    if (S.festCd > 0 || S.gold < 150) return false;
    S.gold -= 150; takeGoods('ale', 20); S.festival = 4; S.festCd = 12; S.auct = Math.min(100, S.auct + 4);
    log('Public games fill the streets with crowds and cheering.', 'good'); return true;
  };
  G.canvass = function () {
    if (S.auct < 15 || S.canvass >= 0.08 || S.sandbox) return false;
    S.auct -= 15; S.canvass += 0.04; log('Your clients canvass the forum on your behalf.', 'info'); return true;
  };
  /* The Senate: 100 seats split between three factions, half by tradition and half by the weight of each order. */
  G.senate = function () {
    const st = S.stats, base = [0.3, 0.3, 0.4], w = [1, 2, 4]; let tot = 0;
    for (let c = 0; c < 3; c++) tot += st.popC[c] * w[c];
    const seats = [0, 0, 0];
    for (let c = 0; c < 2; c++) seats[c] = Math.round(100 * (0.5 * base[c] + 0.5 * (tot ? st.popC[c] * w[c] / tot : base[c])));
    seats[2] = 100 - seats[0] - seats[1];
    return seats;
  };
  G.lawVote = function (id) {
    const law = G.LAWS.find(l => l.id === id), sign = S.pol[id] ? -1 : 1, seats = G.senate(), st = S.stats, by = []; let yes = 0;
    for (let c = 0; c < 3; c++) {
      const p = clamp(0.5 + sign * law.st[c] * 0.42 + (st.apprC[c] - 50) / 120 + (S.mandate > 0 ? 0.05 : 0) + (S.princeps ? 0.05 : 0), 0.02, 0.98), y = Math.round(seats[c] * p);
      by.push({ seats: seats[c], yes: y }); yes += y;
    }
    const veto = sign * law.st[0] <= -0.8 && st.popC[0] > 0 && st.apprC[0] < 45;
    return { law, enact: sign > 0, by, yes, pass: yes > 50, veto, can: S.auct >= law.ac };
  };
  G.proposeLaw = function (id) {
    const v = G.lawVote(id); if (!v.can) return null;
    S.auct -= v.law.ac;
    const what = (v.enact ? '' : 'The repeal of the ') + v.law.n;
    if (v.veto) log('Veto! The tribunes of the plebs forbid ' + (v.enact ? 'the ' : 'the repeal of the ') + v.law.n + '.', 'bad');
    else if (v.pass) {
      S.pol[id] = v.enact; log(what + ' carries the Senate, ' + v.yes + ' votes to ' + (100 - v.yes) + '.', 'good');
      if (id === 'curfew' && v.enact && S.strike > 0) { S.strike = 0; S.unrest = 0; log('The secession is broken by force of the decree.', 'info'); }
    } else log(what + ' is defeated in the Senate, ' + v.yes + ' votes to ' + (100 - v.yes) + '.', 'bad');
    emit('law', v); return v;
  };

  function daily(day) {
    const st = S.stats, se = Math.floor(day / 4) % 4;
    for (const b of S.bl) if (B[b.type].site && B[b.type].site !== 'fertile') { const si = siteInfo(b.type, b.x, b.y); if (si) b.site = si.f; }
    // tools wear
    let ind = 0; for (const b of S.bl) { const c = B[b.type].cat; if (B[b.type].out && (c === 'food' || c === 'industry')) ind += b.staffN; }
    const use = ind * 0.015, had = S.toolF;
    if (G.stock('tools') >= use) { takeGoods('tools', use); S.toolF = 1; } else S.toolF = 0.8;
    if (had === 1 && S.toolF < 1 && ind > 0) log('The workshops have run out of tools — output is down by a fifth.', 'bad');
    trade();
    // yesterday's output and the day-on-day drift of every stockpile
    const now = {}; for (const g in GOODS) now[g] = G.stock(g);
    if (S.prevStock) for (const g in GOODS) S.trend[g] = 0.5 * (S.trend[g] || 0) + 0.5 * (now[g] - (S.prevStock[g] || 0));
    S.prevStock = now; S.made = S.pc; S.pc = {};
    // people
    let food = G.stock('bread') + G.stock('fish');
    for (const b of S.bl) if (b.type === 'market') food += (b.in.bread || 0) + (b.in.fish || 0);
    let attract = clamp((st.appr - 30) / 35, 0, 1) * (st.unemp > 0.25 ? 0.25 : 1) * (food < 1 ? 0 : food < st.pop * 0.3 ? 0.15 : 1);
    let arrived = 0, left = 0, starved = 0, died = 0;
    for (const h of S.bl) {
      if (h.type !== 'house' || h.built < 1 || h.fire > 0) continue;
      const n = h.n || {};
      if (h.hunger > 2 && h.pop > 0 && rnd() < 0.5) { h.pop--; starved++; }
      else if (h.happy < 22 && h.pop > 0 && rnd() < 0.4) { h.pop--; left++; }
      else if (h.pop < CAP[h.level] && h.road && rnd() < attract * 0.6) { const k = Math.min(CAP[h.level] - h.pop, 1 + (rnd() < 0.5 ? 1 : 0)); h.pop += k; arrived += k; if (h.larder <= 0) h.rs = 0; }
      if (h.sick > 0) { h.sick -= n.health ? 2 : 1; if (h.sick <= 0) { h.sick = 0; if (!n.health && rnd() < 0.3 && h.pop > 0) { h.pop--; died++; } } }
      else if (h.pop > 0 && day > 6 && rnd() < 0.006 * (n.water ? 1 : 3) * (n.health ? 0.3 : 1) * (S.plague > 0 ? 8 : 1)) h.sick = 4;
    }
    if (starved) log(starved + ' citizen' + (starved > 1 ? 's' : '') + ' starved. The larders are empty.', 'bad');
    if (died) log('Fever took ' + died + ' citizen' + (died > 1 ? 's' : '') + '. The baths and their medicus would have saved them.', 'bad');
    if (left >= 3) log(left + ' citizens packed up and left in disgust.', 'bad');
    S.flow = { arrived, left: left + starved + died };
    // crime
    let wc = 0, hc = 0; for (const h of S.bl) if (h.type === 'house' && h.built >= 1) { hc++; if (h.n && h.n.safety) wc++; }
    S.crime = clamp(st.unemp * 80 + Math.max(0, 50 - st.apprC[0]) * 0.8 + st.pop / 40 - (hc ? wc / hc : 0) * 40 - (S.pol.patrol ? 22 : 0) - (S.pol.curfew ? 15 : 0), 0, 100);
    if (day > 8 && S.gold > 50 && rnd() < S.crime / 300) { const loss = Math.min(180, Math.round(S.gold * (0.02 + rnd() * 0.04))); S.gold -= loss; log('Thieves made off with ' + loss + ' denarii from the treasury.', 'bad'); }
    // fire
    if (day > 8) for (const b of S.bl) {
      if (b.built < 1 || b.fire > 0 || b.type === 'townhall' || b.type === 'well' || b.type === 'park' || b.type === 'monument') continue;
      if (rnd() < 0.0009 * (se === 1 ? 1.6 : 1) * (B[b.type].fireRisk || 1) * (b.wat ? 0.6 : 1)) {
        if (b.guard && b.guard.some(act) && rnd() < 0.85) log('The vigiles doused a fire at the ' + B[b.type].n + ' before it spread.', 'info');
        else { ignite(b); log('Fire has broken out at a ' + B[b.type].n + '!', 'bad'); }
      }
    }
    // unrest
    if (st.popC[0] > 10 && st.apprC[0] < 25) S.unrest++; else S.unrest = Math.max(0, S.unrest - 1);
    if (S.strike > 0) { S.strike--; if (S.strike === 0) log('The plebs return from the Sacred Mount. Work resumes.', 'info'); }
    else if (S.unrest >= 3 && st.apprC[0] < 25) { S.strike = 2; log('Secessio plebis! The plebeians have walked out of the city and all production has stopped.', 'bad'); }
    if (S.unrest >= 5 && st.apprC[0] < 15) { const c = S.bl.filter(b => b.built >= 1 && b.type !== 'townhall'); if (c.length) { ignite(c[(rnd() * c.length) | 0]); log('Rioters have put a building to the torch!', 'bad'); S.unrest = 2; } }
    S.auct = Math.min(100, S.auct + 1 + (st.appr > 60 ? 0.5 : 0) + (S.monument ? 0.5 : 0) + (S.princeps ? 0.5 : 0));
    if (S.festival > 0) S.festival--; if (S.festCd > 0) S.festCd--; if (S.mandate > 0) S.mandate--; if (S.plague > 0) S.plague--;
    // grievances
    const agg = [new Map(), new Map(), new Map()];
    for (const h of S.bl) {
      if (h.type !== 'house' || h.built < 1 || !h.pop || !h.cov) continue;
      const c = h.level <= 2 ? 0 : h.level === 3 ? 1 : 2;
      for (const [k, v] of factors(h, h.n && h.n.food !== undefined ? h.n : needsOf(h))) agg[c].set(k, (agg[c].get(k) || 0) + v * h.pop);
    }
    S.griev = agg.map((m, c) => [...m.entries()].map(([k, v]) => [k, v / Math.max(1, st.popC[c])]).filter(e => Math.abs(e[1]) >= 1).sort((a, b) => a[1] - b[1]));
    // milestones
    while (S.ms < MILESTONES.length && MILESTONES[S.ms].c()) {
      const m = MILESTONES[S.ms++]; if (m.r) S.gold += m.r;
      log('Counsel fulfilled' + (m.r ? ' — the Senate grants ' + m.r + ' denarii.' : ' — your legacy is secure.'), 'good'); emit('milestone', m);
    }
    // seasons
    if (day % 4 === 0) {
      log(['Spring arrives. The fields are sown.', 'Summer. Long days and dry thatch.', 'Autumn. The harvest comes in.', 'Winter. The fields lie fallow — live off your stores.'][se], 'info');
      const r = rnd();
      if (day > 8) {
        if (r < 0.12 && se === 2) { const n = addGoods('grain', 40); if (n) log('A bumper harvest! Farmers bring ' + Math.round(n) + ' extra grain.', 'good'); }
        else if (r < 0.22) { const lost = takeGoods('bread', G.stock('bread') * 0.2) + takeGoods('grain', G.stock('grain') * 0.2); if (lost > 3) log('Rats in the stores spoiled ' + Math.round(lost) + ' sacks of food.', 'bad'); }
        else if (r < 0.30 && st.pop > 80) { S.plague = 3; log('A fever is spreading through the city. Fountains and baths slow it.', 'bad'); }
        else if (r < 0.40) { const g = 60 + Math.round(st.pop * 0.5); S.gold += g; log('A grateful merchant caravan leaves a gift of ' + g + ' denarii.', 'good'); }
      }
      emit('season', se);
    }
    if (day >= S.nextElection && !S.sandbox) election();
    else if (S.nextElection - day === 4 && !S.sandbox) log('The consular election is four days away. ' + S.rival.name + ' (' + (S.rival.fac === 0 ? 'Popularis' : 'Optimate') + ') stands against you.', 'info');
  }

  /* ---------- main step (dt in days) ---------- */
  G.step = function (dt) {
    if (!S || S.over) return;
    const d0 = Math.floor(S.t); S.t += dt; const d1 = Math.floor(S.t);
    if (S.roadDirty) roads();
    if (S.covDirty) coverage();
    S.acc += dt; if (S.acc >= 0.1) { slowTick(S.acc); S.acc = 0; }
    for (let i = S.bl.length - 1; i >= 0; i--) {
      const b = S.bl[i], d = B[b.type];
      if (b.built < 1) { b.built += dt / (d.bt || 0.5); if (b.built >= 1) { b.built = 1; S.covDirty = true; } continue; }
      if (b.fire > 0) {
        b.fire -= dt;
        if (b.fire <= 0) {
          log('A ' + d.n + ' burned to the ground.', 'bad');
          if (rnd() < 0.2) { const nb = S.bl.find(o => o !== b && o.built >= 1 && !(o.fire > 0) && Math.hypot(o.x - b.x, o.y - b.y) < 3.2 && !(o.guard && o.guard.some(act))); if (nb) ignite(nb); }
          removeBuilding(b);
        }
        continue;
      }
      if (d.out && !b.paused) produce(b, d, dt);
      if (d.porters) {
        b.cool -= dt;
        if (b.cool <= 0 && b.road && b.busy < Math.round(d.porters * b.staff)) b.cool = tryDispatch(b) ? 0.008 : 0.05;
      }
    }
    households(dt);
    moveWalkers(dt);
    S.pedAcc += dt; if (S.pedAcc > 0.02) { S.pedAcc = 0; spawnPed(); }
    finance(dt);
    if (d1 > d0) daily(d1);
  };

  G.status = function (b) {
    const d = B[b.type];
    if (b.built < 1) return ['Under construction', 'warn', 0];
    if (b.fire > 0) return ['On fire!', 'bad', 0];
    if (b.type === 'house') {
      if (!b.road) return ['No road access — nobody will move in', 'bad', 1];
      if (b.sick > 0) return ['Sickness in the house', 'bad', 5];
      if (b.hunger > 0.4) return ['Going hungry', 'bad', 3];
      return [b.pop + ' of ' + CAP[b.level] + ' residents', 'ok', 0];
    }
    if (b.paused) return ['Paused', 'warn', 0];
    if (!d.workers) return ['In service', 'ok', 0];
    if (!b.road) return ['No road access', 'bad', 1];
    if (b.staffN === 0) return ['No workers available', 'bad', S.stats.pop ? 2 : 0];
    if (S.strike > 0 && d.out) return ['The plebs have seceded', 'bad', 2];
    if (b.type === 'farm' && season() === 3) return ['Fallow for winter', 'warn', 0];
    if (b.stall === 'full') return ['Output full — waiting for porters', 'warn', 4];
    if (b.stall) return ['Waiting for ' + GOODS[b.stall].n.toLowerCase(), 'warn', 3];
    if (b.type === 'tavern' && !((b.in.ale || 0) > 0.2)) return ['No wine to serve', 'warn', 3];
    if (b.type === 'market' && !((b.in.bread || 0) + (b.in.fish || 0) > 0.5)) return ['Stalls are empty', 'warn', 3];
    if (b.staff < 1) return ['Understaffed (' + b.staffN + '/' + d.workers + ')', 'warn', 0];
    return ['Operating', 'ok', 0];
  };
})();
