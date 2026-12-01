/* The 1st Citizen — HUD, panels, input and the main loop */
(function () {
  'use strict';
  const G = window.G, B = G.BUILD, GOODS = G.GOODS, N = G.N, cam = G.cam;
  const $ = s => document.querySelector(s);
  const SAVE_KEY = 'first-citizen-rome-v2';
  const ui = G.ui = { tool: null, hover: null, sel: null, tab: 'city', speed: 1, overlay: false, drag: null, path: [], cat: 'civic', modal: false };
  const fmt = n => Math.round(n).toLocaleString('en-US');
  const sgn = n => (n >= 0 ? '+' : '−') + fmt(Math.abs(n));
  const ICON = {
    grain: '<path d="M8 15V6" stroke="#b8902f" stroke-width="1.3"/><g fill="#e8c04a" stroke="#a37c20" stroke-width=".5"><ellipse cx="8" cy="3.2" rx="1.6" ry="2.4"/><ellipse cx="5.3" cy="6.2" rx="1.4" ry="2.2" transform="rotate(-32 5.3 6.2)"/><ellipse cx="10.7" cy="6.2" rx="1.4" ry="2.2" transform="rotate(32 10.7 6.2)"/><ellipse cx="5.3" cy="9.8" rx="1.4" ry="2.2" transform="rotate(-32 5.3 9.8)"/><ellipse cx="10.7" cy="9.8" rx="1.4" ry="2.2" transform="rotate(32 10.7 9.8)"/></g>',
    flour: '<path d="M5 4.6 6 2h4l1 2.6c2 2 2.5 4.4 2 7.4-.3 1.5-1 2-2.5 2h-5c-1.500 0-2.200-.5-2.500-2-.5-3 0-5.400 2-7.400z" fill="#f3ecd8" stroke="#8f8160" stroke-linejoin="round"/><path d="M5.200 4.700h5.600" stroke="#9a6a3a" stroke-width="1.3" stroke-linecap="round"/><path d="M6.500 8.500h3M6.500 10.500h3" stroke="#c9bd9c" stroke-width=".9" stroke-linecap="round"/>',
    bread: '<path d="M2 10.500c0-3.500 2.700-6 6-6s6 2.500 6 6c0 1-.5 1.500-1.500 1.500h-9c-1 0-1.500-.5-1.500-1.500z" fill="#cf8f3e" stroke="#7a4f1e"/><path d="M5.400 6.600l1 2.200M8 6l1 2.200M10.600 6.600l1 2.200" stroke="#f6dc9c" stroke-width="1.200" stroke-linecap="round"/>',
    fish: '<path d="M1.500 8c2-3 5-4 8-3 1.500.5 2.500 1.500 3 3-.5 1.500-1.500 2.500-3 3-3 1-6 0-8-3z" fill="#74b9d1" stroke="#2f6f8a"/><path d="M12 8l3-2.600v5.200z" fill="#4f95b0" stroke="#2f6f8a" stroke-linejoin="round"/><circle cx="5" cy="7.300" r=".9" fill="#12222c"/><path d="M8 6.500c.8 1 .8 2 0 3" fill="none" stroke="#2f6f8a" stroke-width=".7"/>',
    logs: '<rect x="1.500" y="5" width="11" height="6" rx="3" fill="#8a5a33" stroke="#4f3018"/><ellipse cx="12.500" cy="8" rx="2" ry="3" fill="#e0c092" stroke="#4f3018"/><ellipse cx="12.500" cy="8" rx=".8" ry="1.300" fill="none" stroke="#8a5a33" stroke-width=".7"/><path d="M4 7h4M5 9.200h3" stroke="#5f3c1e" stroke-width=".7" stroke-linecap="round"/>',
    planks: '<g fill="#d6ac6e" stroke="#7a5630" stroke-width=".8"><rect x="1.500" y="2.800" width="13" height="2.900"/><rect x="1.500" y="6.500" width="13" height="2.900"/><rect x="1.500" y="10.200" width="13" height="2.900"/></g><path d="M4 4.200h5M7 8h5M3.500 11.600h6" stroke="#a87f48" stroke-width=".6"/>',
    stone: '<path d="M2 12.500l1.500-6.500 4-3 5 1.500 2 4.500-1.500 4H4z" fill="#adb3b9" stroke="#565c62" stroke-linejoin="round"/><path d="M7.500 3l-1 5 3.500 5M6.500 8l-3-1.800" fill="none" stroke="#7b8187" stroke-width=".8"/>',
    ore: '<path d="M2 12.500l2-6.500 4-3 4.500 2 1.500 5-2 3H4z" fill="#5d5568" stroke="#2a2531" stroke-linejoin="round"/><path d="M6 6.800l1.600 1.600L6 10 4.400 8.400zM10.200 5.600l1.100 1.100-1.100 1.100-1.100-1.100z" fill="#f2a35a"/><path d="M10 9.800l.9.900-.9.900-.9-.9z" fill="#ffe28a"/>',
    tools: '<rect x="7" y="6" width="2" height="9" rx=".8" fill="#a8743f" stroke="#5a3d20" stroke-width=".6"/><path d="M3 2.500h8c1.500 0 2.500 1 2.500 2.500v1.500H3z" fill="#8299b3" stroke="#34445a" stroke-linejoin="round"/>',
    wool: '<g fill="#f5f1e8" stroke="#8f8b80" stroke-width=".8"><circle cx="4.800" cy="9" r="3"/><circle cx="8" cy="6.300" r="3.200"/><circle cx="11.200" cy="9" r="3"/><circle cx="8" cy="10.700" r="3"/></g>',
    cloth: '<path d="M5 2l3 1.600L11 2l4 3-2 2.600-1.500-1V14h-7V6.600L3 7.600 1 5z" fill="#c8598f" stroke="#6e2a4c" stroke-linejoin="round"/><path d="M6.500 3.200c.5 1 2.500 1 3 0" fill="none" stroke="#6e2a4c" stroke-width=".7"/>',
    ale: '<path d="M6.500 1.500h3v2c2 1.500 2.500 3.500 2 6-.4 2-1.500 3.500-3.500 5-2-1.500-3.100-3-3.500-5-.5-2.500 0-4.500 2-6z" fill="#bd6a42" stroke="#63301c" stroke-linejoin="round"/><path d="M6.300 3.800c-1.900.2-2.400 1.800-1.500 3.200M9.700 3.800c1.900.2 2.400 1.800 1.500 3.200" fill="none" stroke="#63301c" stroke-width=".9"/><path d="M5 8.200h6" stroke="#8e2548" stroke-width="1.600"/>'
  };
  const chip = g => '<svg class="gi" viewBox="0 0 16 16" aria-label="' + GOODS[g].n + '">' + ICON[g] + '</svg>';
  const moodCol = v => v >= 60 ? 'var(--good)' : v >= 40 ? 'var(--warn)' : 'var(--bad)';
  const bar = (f, col) => '<div class="bar"><i style="width:' + Math.round(G.clamp(f, 0, 1) * 100) + '%' + (col ? ';background:' + col : '') + '"></i></div>';
  let S = null, cv = null, lastUI = 0, last = 0, down = null;
  const keys = new Set();

  /* ---------- modal & toasts ---------- */
  function modal(html) { ui.modal = true; $('#modal .box').innerHTML = html; $('#modal').style.display = 'grid'; }
  function closeModal() { ui.modal = false; $('#modal').style.display = 'none'; }
  function toast(m, k) {
    const t = document.createElement('div'); t.className = 'toast ' + (k || ''); t.textContent = m; const box = $('#toasts'); box.appendChild(t);
    while (box.children.length > 4) box.firstChild.remove();
    setTimeout(() => t.remove(), 5200);
  }
  function intro() {
    const has = !!localStorage.getItem(SAVE_KEY);
    modal('<div class="eyebrow">Senatus Populusque</div><h1>The 1st Citizen</h1>' +
      '<p>The Republic has sent you, a newly elected consul, to found a colony on the river.</p>' +
      '<p>Feed its people. Keep plebeians, equites and patricians content. Carry your laws through a divided Senate. Win election after election — until the Senate itself names you <em>Princeps</em>, first among citizens.</p>' +
      '<div class="btns">' + (has ? '<button class="btn primary" data-act="continue">Continue your city</button><button class="btn" data-act="newgame">Found a new colony</button>' : '<button class="btn primary" data-act="newgame">Found the colony</button>') +
      '<button class="btn" data-act="help">How to play</button></div>');
  }
  function help() {
    modal('<div class="eyebrow">A consul’s primer</div><h1>How to play</h1><div class="left">' +
      '<p><b>Build.</b> Pick a building below and click the map. Drag to lay roads. Right-click or <kbd>Esc</kbd> cancels. Everything that makes or needs goods must touch a road.</p>' +
      '<p><b>Logistics.</b> Goods are real. Producers fill a small output store; <b>porters</b> from the Curia and each Horreum walk the roads to collect it, then carry inputs out to workshops, markets and tabernae. Long hauls mean idle workshops — build Horrea near the work.</p>' +
      '<p><b>Chains.</b> Grain → Mill → Bakery → bread. Logs → Sawyard → planks. Ore + logs → Forge → tools. Wool → Textrina → cloth. Farms lie fallow in winter, so store food.</p>' +
      '<p><b>Dwellings</b> grow from Casa to Insula, Domus and Villa as they gain food, water, cloth, wine, temples, baths, schooling, safety and gardens. Their residents rise from <b>Plebeians</b> to <b>Equites</b> to <b>Patricians</b> — each order with its own demands, taxes and votes.</p>' +
      '<p><b>Politics.</b> Every year the people elect a consul. By default they vote by centuries, weighted for wealth. Laws need a Senate majority and cost <b>auctoritas</b>; the tribunes can veto what wounds an unhappy plebs. If the plebs despair they will secede and all work stops.</p>' +
      '<p><b>Controls.</b> Drag or <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> to move, wheel to zoom, <kbd>Space</kbd> pause, <kbd>1</kbd><kbd>2</kbd><kbd>3</kbd> speed, <kbd>R</kbd> road, <kbd>X</kbd> demolish, <kbd>H</kbd> mood map, <kbd>N</kbd> day/night.</p>' +
      '</div><div class="btns"><button class="btn primary" data-act="' + (S ? 'close' : 'intro') + '">Understood</button></div>');
  }
  function electionModal(r) {
    const rows = r.by.map((o, c) => o.votes ? '<div class="elrow"><span>' + G.CLASSES[c] + '<br><small>' + fmt(o.votes) + ' votes</small></span>' + '<div class="bar"><i style="width:' + Math.round(o.sup * 100) + '%"></i></div><b class="num">' + Math.round(o.sup * 100) + '%</b></div>' : '').join('');
    const fac = r.rival.fac === 0 ? 'the Popularis' : 'the Optimate', pct = Math.round(r.share * 100);
    modal('<div class="eyebrow">Consular election · Year ' + G.roman(r.year) + ' · ' + (r.tributa ? 'Tribal assembly' : 'Assembly of the centuries') + '</div>' +
      (r.win ? '<h1>' + (r.princeps ? 'Hail, Princeps!' : 'The people return you') + '</h1>' : '<h1>You are voted out</h1>') +
      '<div class="big" style="color:' + (r.win ? 'var(--good)' : 'var(--bad)') + '">' + pct + '%</div>' +
      '<p>against ' + r.rival.name + ', ' + fac + '</p>' + rows +
      (r.win ? (r.princeps ? '<p>Three times the people have chosen you. The Senate rises and names you <em>Princeps</em> — the First Citizen. Your word now carries further in the Senate, and your city may yet outlast you.</p>' : '<p>You take up the fasces for another year as ' + G.title() + '.</p>')
        : '<p>' + r.rival.name + ' takes up the fasces. You governed ' + fmt(r.pop) + ' citizens through ' + r.term + ' term' + (r.term > 1 ? 's' : '') + '.</p>') +
      '<div class="btns">' + (r.win ? '<button class="btn primary" data-act="close">Continue</button>' : '<button class="btn primary" data-act="newgame">Found a new colony</button><button class="btn" data-act="sandbox">Stay on as a private citizen</button>') + '</div>');
  }

  /* ---------- build bar ---------- */
  function costHTML(c) {
    if (!c) return '';
    let h = ''; if (c.gold) h += '<span class="coin"></span>' + c.gold + ' ';
    for (const k in c) if (k !== 'gold') h += chip(k) + c[k] + ' ';
    return h;
  }
  function renderBuild() {
    $('#cats').innerHTML = G.CATS.map(c => '<button data-act="cat" data-v="' + c[0] + '" class="' + (ui.cat === c[0] ? 'on' : '') + '">' + c[1] + '</button>').join('') +
      '<span class="spacer" style="flex:1"></span><button data-act="tool" data-v="bulldoze" class="' + (ui.tool === 'bulldoze' ? 'on' : '') + '" style="color:var(--bad)">Demolish</button>';
    let h = '';
    for (const id in B) { const d = B[id]; if (d.cat !== ui.cat || d.hidden) continue; h += '<button class="bi' + (ui.tool === id ? ' on' : '') + '" data-act="tool" data-v="' + id + '" data-b="' + id + '"><canvas width="160" height="120" data-icon="' + id + '"></canvas><b>' + d.n + '</b><span>' + costHTML(d.cost) + '</span></button>'; }
    $('#items').innerHTML = h;
    document.querySelectorAll('canvas[data-icon]').forEach(c => G.drawIcon(c, c.dataset.icon));
  }
  function setTool(t) { ui.tool = t === ui.tool ? null : t; ui.path = []; ui.drag = null; if (ui.tool) ui.sel = null; renderBuild(); $('#hint').style.display = 'none'; cv.style.cursor = ui.tool ? 'crosshair' : 'default'; }
  function buildTip(id) {
    const d = B[id]; let h = '<b>' + d.n + '</b>' + d.d + '<div style="margin-top:6px">';
    if (d.workers) h += '<div class="row"><span class="mute">Workers</span><span>' + d.workers + '</span></div>';
    if (d.out) { h += '<div class="row"><span class="mute">Makes</span><span>' + chip(d.out) + (d.rate * d.per) + ' ' + GOODS[d.out].n.toLowerCase() + ' / day</span></div>'; }
    if (d.in) h += '<div class="row"><span class="mute">Uses</span><span>' + Object.keys(d.in).map(g => chip(g) + (d.in[g] * d.rate) + ' ' + GOODS[g].n.toLowerCase()).join(', ') + ' / day</span></div>';
    if (d.up) h += '<div class="row"><span class="mute">Upkeep</span><span>' + d.up + ' / day</span></div>';
    if (d.cost) h += '<div class="row"><span class="mute">Cost</span><span>' + costHTML(d.cost) + '</span></div>';
    return h + '</div>';
  }

  /* ---------- top bar & advisor ---------- */
  function refreshTop() {
    const c = G.cal(), st = S.stats, net = G.net(), ph = S.t % 1;
    $('#s-title').textContent = G.title() + (S.sandbox ? ' (retired)' : '');
    $('#s-date').innerHTML = '<small>' + (ph > 0.78 || ph < 0.08 ? 'Night' : 'Day') + ' ' + c.dos + ' of ' + G.SEASONS[c.season] + '</small><b>Year ' + G.roman(c.year) + '</b>';
    $('#s-gold').innerHTML = '<small>Treasury</small><b class="' + (S.gold < 0 ? 'neg' : '') + '">' + fmt(S.gold) + '</b><i class="' + (net >= 0 ? 'pos' : 'neg') + '">' + sgn(net) + '/d</i>';
    $('#s-pop').innerHTML = '<small>Citizens</small><b>' + st.pop + '</b><i class="mute">/ ' + st.cap + '</i>';
    const fi = G.foodInfo();
    $('#s-food').innerHTML = '<small>Food</small><b class="' + (!st.pop ? '' : fi.days < 2 ? 'neg' : fi.days < 5 ? 'wrn' : 'pos') + '">' + (!st.pop ? fmt(fi.food) : fi.days > 60 ? '60+ d' : fi.days.toFixed(1) + ' d') + '</b>';
    $('#s-appr').innerHTML = '<small>Approval</small><b style="color:' + moodCol(st.appr) + '">' + Math.round(st.appr) + '%</b>';
    $('#s-work').innerHTML = '<small>Labour</small><b>' + st.employed + '</b><i class="mute">/ ' + st.jobs + ' posts</i>' + (st.unemp > 0.1 ? '<i class="wrn">' + Math.round(st.unemp * 100) + '% idle</i>' : '');
    $('#s-auct').innerHTML = '<small>Auctoritas</small><b style="color:var(--gold)">' + Math.floor(S.auct) + '</b>';
    const dl = S.nextElection - c.day;
    $('#s-elec').innerHTML = '<small>Election</small><b class="' + (dl <= 4 && !S.sandbox ? 'wrn' : '') + '">' + (S.sandbox ? '—' : dl + ' d') + '</b>';
    document.querySelectorAll('.speed .tb').forEach(b => b.classList.toggle('on', +b.dataset.v === ui.speed));
    $('#b-overlay').classList.toggle('on', ui.overlay);
    document.querySelectorAll('.bi').forEach(b => b.classList.toggle('na', !G.afford(B[b.dataset.b].cost)));
    const m = G.MILESTONES[S.ms];
    $('#advisor').innerHTML = '<h3>Counsel</h3>' + (m ? '<div class="t">' + m.t + '</div>' + (m.r ? '<div class="r"><span class="coin"></span>' + m.r + ' denarii from the Senate</div>' : '') : '<div class="t">Your legacy is secure. The city is yours to shape.</div>') +
      (S.strike > 0 ? '<div class="pill bad">Secession of the plebs — ' + S.strike + ' d</div>' : '') + (S.toolF < 1 ? '<div class="pill warn">No tools: output −20%</div>' : '') +
      (S.slow ? '<div class="pill warn">Equites’ slowdown</div>' : '') + (S.evade ? '<div class="pill warn">Patricians evading tax</div>' : '') + (S.festival > 0 ? '<div class="pill ok">Public games</div>' : '') + alertHTML(alerts().slice(0, 4));
  }

  /* ---------- inspector ---------- */
  function refreshInspect() {
    const el = $('#inspect'), b = ui.sel && G.bmap.get(ui.sel);
    if (!b) { el.style.display = 'none'; ui.sel = null; return; }
    el.style.display = 'block';
    const d = B[b.type], st = G.status(b);
    let h = '<h2>' + (b.type === 'house' ? G.HOUSE[b.level] + ' <small>· ' + G.CLASSES[b.level <= 2 ? 0 : b.level === 3 ? 1 : 2] + '</small>' : d.n) + '</h2><span class="pill ' + st[1] + '">' + st[0] + '</span>';
    if (b.built < 1) h += bar(b.built);
    else if (b.type === 'house') {
      const info = G.houseInfo(b);
      h += '<div class="row"><span class="mute">Mood</span><b style="color:' + moodCol(b.happy) + '">' + Math.round(b.happy) + ' → ' + Math.round(info.target) + '</b></div>' + bar(b.happy / 100, moodCol(b.happy));
      h += '<div class="row"><span class="mute">Larder</span><span>' + b.larder.toFixed(1) + ' food</span></div>';
      if (b.level < 4) h += '<h3>To become a ' + G.HOUSE[b.level + 1] + '</h3>' + (info.missing.length ? info.missing.map(k => '<div class="row"><span class="neg">✗ ' + G.NEEDN[k] + '</span></div>').join('') : '<div class="row"><span class="pos">' + (b.pop >= G.CAP[b.level] * 0.7 ? '✓ Improving…' : 'Needs more residents first') + '</span></div>');
      h += '<h3>What they feel</h3>' + info.factors.slice().sort((a, c) => a[1] - c[1]).map(f => '<div class="row"><span>' + f[0] + '</span><span class="' + (f[1] < 0 ? 'neg' : 'pos') + '">' + (f[1] > 0 ? '+' : '') + f[1] + '</span></div>').join('');
    } else {
      h += '<div class="mute" style="margin-bottom:6px">' + d.d + '</div>';
      if (d.workers) h += '<div class="row"><span class="mute">Workers</span><span>' + b.staffN + ' / ' + d.workers + '</span></div>' + bar(b.staff);
      if (d.site) h += '<div class="row"><span class="mute">Site quality</span><span>' + Math.round(b.site * 100 / (d.site === 'fertile' ? 1.4 : 1)) + '%</span></div>';
      const wn = G.wantsOf(b, d);
      if (wn) for (const g in wn) h += '<div class="row"><span>' + chip(g) + GOODS[g].n + ' in</span><span>' + (b.in[g] || 0).toFixed(0) + ' / ' + wn[g] + '</span></div>' + bar((b.in[g] || 0) / wn[g], GOODS[g].c);
      if (d.out) h += '<div class="row"><span>' + chip(d.out) + GOODS[d.out].n + ' out</span><span>' + b.out.toFixed(0) + ' / ' + d.ocap + '</span></div>' + bar(b.out / d.ocap, GOODS[d.out].c);
      if (d.storage) {
        const tot = G.whTotal(b); h += '<div class="row"><span class="mute">Stored</span><span>' + fmt(tot) + ' / ' + d.storage + '</span></div>' + bar(tot / d.storage);
        h += '<div class="row"><span class="mute">Porters out</span><span>' + b.busy + ' / ' + Math.round(d.porters * b.staff) + '</span></div>';
        for (const g in b.stock) if (b.stock[g] >= 0.5) h += '<div class="row"><span>' + chip(g) + GOODS[g].n + '</span><span>' + fmt(b.stock[g]) + '</span></div>';
      }
      if (b.type === 'tavern') h += '<div class="row"><span class="mute">Patrons in reach</span><span>' + (b.patrons || 0) + '</span></div>';
    }
    h += '<div class="btns">';
    if (d.workers && b.built >= 1) h += '<button class="btn" data-act="pause">' + (b.paused ? 'Resume' : 'Pause') + '</button><button class="btn' + (b.prio ? ' primary' : '') + '" data-act="prio" data-tip="Staff this building before all others when workers are short">Priority</button>';
    if (b.type !== 'townhall') h += '<button class="btn danger" data-act="demolish">Demolish</button>';
    el.innerHTML = h + '</div>';
  }

  /* ---------- tabs ---------- */
  const TAB = {};
  function alerts() {
    const a = [], fi = G.foodInfo(), st = S.stats;
    if (st.pop) {
      if (fi.days < 2) a.push(['bad', 'Food for only ' + fi.days.toFixed(1) + ' days']);
      else if (fi.days < 5) a.push(['warn', 'Food for ' + fi.days.toFixed(1) + ' days']);
      else if (fi.season === 2 && fi.days < 9) a.push(['warn', 'Winter is coming: only ' + fi.days.toFixed(0) + ' days of food stored']);
    }
    const waiting = {}; let makers = 0;
    for (const b of S.bl) { if (b.built >= 1 && b.staffN > 0 && b.stall && b.stall !== 'full') waiting[b.stall] = 1; if (B[b.type].out) makers += b.staffN; }
    for (const g in GOODS) {
      if (g === 'bread' || g === 'fish') continue;
      const n = G.stock(g), tr = S.trend[g] || 0;
      if (waiting[g] && n < 1) a.push(['bad', GOODS[g].n + ' has run out — workshops are waiting', g]);
      else if (g === 'tools' && makers > 0 && n < 3) a.push([n < 0.5 ? 'bad' : 'warn', n < 0.5 ? 'No tools left: output −20%' : 'Tools are nearly gone', g]);
      else if (tr < -0.4 && n > 0 && n / -tr < 4) a.push(['warn', GOODS[g].n + ' runs out in about ' + Math.max(1, Math.round(n / -tr)) + ' d', g]);
      else if (g === 'planks' && n < 8) a.push(['warn', 'Planks are low — building will stall', g]);
    }
    const [u, c] = G.storage(); if (c && u / c > 0.92) a.push(['warn', 'Storehouses are nearly full — build a Horreum']);
    return a;
  }
  const alertHTML = a => a.map(x => '<div class="alert ' + x[0] + '">' + (x[2] ? chip(x[2]) : '<span class="dot"></span>') + x[1] + '</div>').join('');
  TAB.city = function () {
    const f = S.fin, net = G.net(), st = S.stats, [used, cap] = G.storage(), fi = G.foodInfo(), al = alerts();
    const r = (l, v, s) => '<div class="row"><span>' + l + '</span><span class="' + (v * s >= 0 ? 'pos' : 'neg') + '">' + sgn(v * s) + '</span></div>';
    let h = al.length ? '<h3>Warnings</h3>' + alertHTML(al) : '';
    h += '<h3>Aerarium · per day</h3>' + r('Taxes', f.tax, 1) + r('Trade', f.trade, 1) + r('Wages', f.wages, -1) + r('Upkeep', f.upkeep, -1) + (f.edicts ? r('Laws in force', f.edicts, -1) : '') +
      '<div class="row" style="border-top:1px solid var(--line);margin-top:4px;padding-top:5px"><b>Net</b><b class="' + (net >= 0 ? 'pos' : 'neg') + '">' + sgn(net) + '</b></div>';
    const dc = fi.days < 2 ? 'neg' : fi.days < 5 ? 'wrn' : 'pos', bal = fi.made - fi.eat;
    h += '<h3>Food supply</h3><div class="row"><span>' + chip('bread') + chip('fish') + 'On hand <small>stores, stalls, larders</small></span><span>' + fmt(fi.food) + '</span></div>' +
      '<div class="row"><span>Eaten per day <small>' + st.pop + ' citizens</small></span><span>' + fi.eat.toFixed(1) + '</span></div>' +
      '<div class="row"><span>Made yesterday</span><span class="' + (bal >= 0 ? 'pos' : 'wrn') + '">' + fi.made.toFixed(1) + '</span></div>' +
      '<div class="row"><b>Feeds the city for</b><b class="' + dc + '">' + (fi.days > 60 ? '60+' : fi.days.toFixed(1)) + ' days</b></div>' + bar(fi.days / 12, 'var(--' + (dc === 'neg' ? 'bad' : dc === 'wrn' ? 'warn' : 'good') + ')') +
      '<small>' + (fi.season === 3 ? 'Winter: farms are fallow, so the city lives on its stores.' : bal >= 0 ? 'Bakers and fishers are keeping pace with appetite.' : 'The city eats ' + (-bal).toFixed(1) + ' more than it makes each day.') + '</small>';
    h += '<h3>Stores · ' + fmt(used) + ' / ' + cap + '</h3>' + bar(cap ? used / cap : 0, used / cap > 0.9 ? 'var(--bad)' : null) + '<table><tr class="mute"><td></td><td class="r">Stock</td><td class="r">Per day</td><td class="r">Lasts</td></tr>';
    for (const g in GOODS) {
      const n = G.stock(g), tr = S.trend[g] || 0, left = tr < -0.2 && n > 0 ? n / -tr : Infinity;
      h += '<tr><td>' + chip(g) + GOODS[g].n + '</td><td class="r">' + fmt(n) + '</td><td class="r ' + (tr > 0.2 ? 'pos' : tr < -0.2 ? 'neg' : 'mute') + '">' + (Math.abs(tr) < 0.2 ? '·' : (tr > 0 ? '+' : '−') + Math.abs(tr).toFixed(1)) + '</td><td class="r ' + (left < 4 ? 'neg' : left < 10 ? 'wrn' : 'mute') + '">' + (left === Infinity ? '—' : left > 99 ? '99+ d' : Math.round(left) + ' d') + '</td></tr>';
    }
    h += '</table><small>Per day is the recent change in your storehouses; Lasts is how long a shrinking stock will hold.</small><h3>City</h3><div class="row"><span>Crime</span><span class="' + (S.crime > 40 ? 'neg' : S.crime > 15 ? 'wrn' : 'pos') + '">' + Math.round(S.crime) + '</span></div><div class="row"><span>Sick households</span><span class="' + (st.sick ? 'wrn' : 'pos') + '">' + st.sick + '</span></div>' +
      '<div class="row"><span>Idle workers</span><span>' + Math.max(0, st.labour - st.employed) + '</span></div><div class="row"><span>Unfilled posts</span><span>' + Math.max(0, st.jobs - st.employed) + '</span></div><div class="row"><span>Porters on the road</span><span>' + S.walkers.length + '</span></div>';
    return h;
  };
  TAB.people = function () {
    const st = S.stats, w = G.voteWeights(); let h = '<h3>The three orders</h3>';
    for (let c = 0; c < 3; c++) {
      const g = S.griev[c] || [], worst = g.slice(0, 3).filter(e => e[1] < 0), best = g.slice(-2).filter(e => e[1] > 0).reverse();
      h += '<div class="card"><div class="row"><b class="t">' + G.CLASSES[c] + '</b><span>' + st.popC[c] + ' citizens</span></div>' +
        '<div class="sub">' + ['Casae and insulae', 'Domus', 'Villas'][c] + ' · vote ×' + w[c] + '</div>';
      if (st.popC[c]) h += '<div class="row" style="margin-top:4px"><span class="mute">Mood</span><b style="color:' + moodCol(st.apprC[c]) + '">' + Math.round(st.apprC[c]) + '</b></div>' + bar(st.apprC[c] / 100, moodCol(st.apprC[c])) +
        worst.map(e => '<div class="row"><span>' + e[0] + '</span><span class="neg">' + e[1].toFixed(0) + '</span></div>').join('') + best.map(e => '<div class="row"><span>' + e[0] + '</span><span class="pos">+' + e[1].toFixed(0) + '</span></div>').join('');
      else h += '<p class="mute">' + ['No one lives here yet. Build dwellings beside a road.', 'None yet. An Insula becomes a Domus once it has cloth, a taberna with wine and a temple.', 'None yet. A Domus becomes a Villa with baths, a ludus, vigiles, gardens and a varied diet.'][c] + '</p>';
      h += '</div>';
    }
    const nm = { water: 'Fountain water', market: 'Market or Curia granary', tavern: 'Taberna with wine', faith: 'Temple', health: 'Thermae', school: 'Ludus', safety: 'Vigiles' };
    h += '<h3>Homes served</h3>'; for (const k in nm) h += '<div class="row"><span>' + nm[k] + '</span><span>' + Math.round((st.needs[k] || 0) * 100) + '%</span></div>' + bar(st.needs[k] || 0);
    h += '<h3>Dwellings</h3>'; for (let l = 1; l <= 4; l++) h += '<div class="row"><span>' + G.HOUSE[l] + ' <small>(holds ' + G.CAP[l] + ')</small></span><span>' + (st.lv[l] || 0) + '</span></div>';
    if (S.flow) h += '<h3>Yesterday</h3><div class="row"><span>Arrived</span><span class="pos">+' + S.flow.arrived + '</span></div><div class="row"><span>Left or died</span><span class="' + (S.flow.left ? 'neg' : '') + '">' + S.flow.left + '</span></div>';
    return h;
  };
  function senateLive() {
    const st = S.stats, f = G.forecast(), seats = G.senate(), c = G.cal(), dl = S.nextElection - c.day;
    let h = '<h3>' + G.title() + '</h3><div class="row"><span>Auctoritas</span><b style="color:var(--gold)">' + Math.floor(S.auct) + ' / 100</b></div>' + bar(S.auct / 100);
    if (!S.sandbox && S.rival) {
      h += '<div class="card"><div class="row"><b class="t">Election in ' + dl + ' day' + (dl === 1 ? '' : 's') + '</b><b style="color:' + (f.share >= 0.5 ? 'var(--good)' : 'var(--bad)') + '">' + Math.round(f.share * 100) + '%</b></div>' +
        '<div class="sub">' + (S.pol.tributa ? 'Tribal assembly · equal votes' : 'By centuries · weighted for wealth') + '</div><div class="vote"><i style="width:' + Math.round(f.share * 100) + '%"></i></div>' +
        '<p>Your rival is <b>' + S.rival.name + '</b>, ' + (S.rival.fac === 0 ? 'a Popularis who courts the plebeians.' : 'an Optimate with friends among the patricians.') + '</p>';
      f.by.forEach((o, i) => { if (o.votes) h += '<div class="row"><span>' + G.CLASSES[i] + ' <small>' + fmt(o.votes) + ' votes</small></span><span style="color:' + (o.sup >= 0.5 ? 'var(--good)' : 'var(--bad)') + '">' + Math.round(o.sup * 100) + '%</span></div>'; });
      h += '<div class="btns"><button class="btn' + (S.auct < 15 || S.canvass >= 0.08 ? ' off' : '') + '" data-act="canvass" data-tip="Send your clients into the forum: +4% of every order’s vote at the next election. Twice per term at most.">Canvass · 15 auct.</button>' +
        '<button class="btn' + (S.festCd > 0 || S.gold < 150 ? ' off' : '') + '" data-act="games" data-tip="Public games: +10 mood for everyone for 4 days and +4 auctoritas. Uses up to 20 wine.">' + (S.festCd > 0 ? 'Games in ' + S.festCd + ' d' : 'Hold games · 150') + '</button></div></div>';
    }
    h += '<h3>The Senate · 100 seats</h3><div class="senate">' + seats.map((n, i) => '<div class="f' + i + '" style="flex:' + n + '" data-tip="<b>' + G.FACTIONS[i] + '</b>' + ['Champions of the plebs. They grow as the plebeian share of the city grows.', 'Equestrian men of business. They like order and commerce.', 'The old families. They guard property and tradition.'][i] + '">' + n + '</div>').join('') + '</div>' +
      '<div class="row mute"><span>Populares</span><span>Moderates</span><span>Optimates</span></div><h3>Laws</h3>';
    for (const law of G.LAWS) {
      const v = G.lawVote(law.id), on = S.pol[law.id];
      h += '<div class="card' + (on ? ' on' : '') + '"><div class="row"><b class="t">' + law.n + '</b>' + (on ? '<span class="pos">In force</span>' : '') + '</div><div class="sub">' + law.sub + (law.cost ? ' · ' + law.cost + ' denarii/day' : '') + '</div><p>' + law.d + '</p>' +
        '<div class="vote"><i style="width:' + v.yes + '%"></i></div><div class="row"><small>' + (v.enact ? 'To enact' : 'To repeal') + ': ' + v.yes + ' ayes, ' + (100 - v.yes) + ' noes</small>' +
        (v.veto ? '<small class="neg">Tribunes will veto</small>' : '<small class="' + (v.pass ? 'pos' : 'neg') + '">' + (v.pass ? 'Would pass' : 'Would fail') + '</small>') + '</div>' +
        '<div class="btns" style="margin-top:6px"><button class="btn' + (v.can ? (v.pass && !v.veto ? ' primary' : '') : ' off') + '" data-act="law" data-v="' + law.id + '">' + (v.enact ? 'Propose' : 'Move repeal') + ' · ' + law.ac + ' auct.</button></div></div>';
    }
    return h;
  }
  function senateStatic() {
    const P = S.pol, seg = (k, labels) => '<div class="seg">' + labels.map((l, i) => '<button data-act="pol" data-k="' + k + '" data-v="' + i + '" class="' + (P[k] === i ? 'on' : '') + '">' + l + '</button>').join('') + '</div>';
    const tax = (k, c) => '<div class="row"><span>' + G.CLASSES[c] + '</span><b id="tv-' + k + '">' + P[k] + '%</b></div><input type="range" min="0" max="30" step="1" value="' + P[k] + '" data-pol="' + k + '">';
    return '<h3>Consular edicts</h3><div class="card"><div class="sub">Tributum · tax by order</div>' + tax('taxL', 0) + tax('taxA', 1) + tax('taxM', 2) + '<p class="mute">Above 10% an order resents it; below, they thank you.</p>' +
      '<div class="sub">Wages for public labour</div>' + seg('wage', ['Low', 'Fair', 'Generous']) + '<div class="sub">Annona · the bread ration</div>' + seg('ration', ['Meagre', 'Normal', 'Generous']) + '</div>';
  }
  TAB.senate = () => '<div id="sen-live">' + senateLive() + '</div><div id="sen-static">' + senateStatic() + '</div>';
  TAB.trade = function () {
    const posts = G.count('tradepost');
    let h = '<h3>Emporium orders</h3><p class="mute" style="margin-top:0">' + (posts ? posts + ' emporium' + (posts > 1 ? 's' : '') + ' — up to ' + posts * 14 + ' goods a day when fully staffed. ' : 'Build an Emporium (Logistics) to trade. ') + 'Exports sell stock above the level you set; imports buy until it is reached.</p><table>';
    for (const g in GOODS) {
      const o = S.trade[g], p = GOODS[g].p;
      h += '<tr><td>' + chip(g) + GOODS[g].n + '<br><small>sell ' + (p * 0.8).toFixed(1) + ' · buy ' + (p * 1.5).toFixed(1) + '</small></td><td><select data-trade="' + g + '"><option value="0"' + (o.mode === 0 ? ' selected' : '') + '>—</option><option value="1"' + (o.mode === 1 ? ' selected' : '') + '>Import to</option><option value="2"' + (o.mode === 2 ? ' selected' : '') + '>Export above</option></select></td><td class="r"><input type="number" min="0" max="900" step="10" value="' + o.keep + '" data-keep="' + g + '"></td></tr>';
    }
    return h + '</table>';
  };
  TAB.annals = () => '<h3>Annals of the city</h3>' + S.log.map(l => { const y = Math.floor(l.d / 16) + 1, s = Math.floor(l.d / 4) % 4; return '<div class="log ' + l.k + '"><small>' + G.SEASONS[s] + ', Year ' + G.roman(y) + '</small>' + l.m + '</div>'; }).join('');
  function renderTab(full) {
    document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.v === ui.tab));
    const el = $('#tabc');
    if (ui.tab === 'senate' && !full && $('#sen-live')) { $('#sen-live').innerHTML = senateLive(); return; }
    if (ui.tab === 'trade' && !full) return;
    const sc = el.scrollTop; el.innerHTML = TAB[ui.tab](); el.scrollTop = full ? 0 : sc;
  }

  /* ---------- actions ---------- */
  const ACT = {
    speed: v => { ui.speed = +v; }, tab: v => { ui.tab = v; renderTab(true); }, cat: v => { ui.cat = v; renderBuild(); }, tool: v => setTool(v),
    overlay: () => { ui.overlay = !ui.overlay; }, help, intro, close: closeModal,
    save: () => { save(); toast('City saved.', 'good'); },
    new: () => modal('<div class="eyebrow">Abandon the city?</div><h1>Found a new colony</h1><p>Your current city and its save will be replaced.</p><div class="btns"><button class="btn primary" data-act="newgame">Found a new colony</button><button class="btn" data-act="close">Stay</button></div>'),
    newgame: () => { start(G.newGame()); closeModal(); },
    continue: () => { try { start(G.load(localStorage.getItem(SAVE_KEY))); closeModal(); } catch (e) { localStorage.removeItem(SAVE_KEY); start(G.newGame()); closeModal(); toast('The old save could not be read; a new colony was founded.', 'bad'); } },
    sandbox: () => { G.continueSandbox(); closeModal(); },
    pause: () => { const b = G.bmap.get(ui.sel); if (b) b.paused = !b.paused; refreshInspect(); },
    prio: () => { const b = G.bmap.get(ui.sel); if (b) b.prio = !b.prio; refreshInspect(); },
    demolish: () => { const b = G.bmap.get(ui.sel); if (b) { G.demolish(b.x, b.y); ui.sel = null; refreshInspect(); } },
    pol: (v, el) => { S.pol[el.dataset.k] = +v; $('#sen-static').innerHTML = senateStatic(); },
    law: v => { const r = G.proposeLaw(v); if (!r) toast('Not enough auctoritas to bring that motion.', 'bad'); renderTab(false); },
    canvass: () => { if (!G.canvass()) toast(S.canvass >= 0.08 ? 'Your clients have canvassed all they can this term.' : 'Not enough auctoritas.', 'bad'); renderTab(false); },
    games: () => { if (!G.festival()) toast(S.festCd > 0 ? 'The people are still recovering from the last games.' : 'The treasury cannot pay for games.', 'bad'); renderTab(false); }
  };
  function save() { try { localStorage.setItem(SAVE_KEY, G.save()); } catch (e) { /* storage unavailable */ } }
  function start(state) {
    S = state; G.clearFx(); ui.sel = null; ui.tool = null; ui.speed = 1;
    G.centerOn(S.hall[0] + 1.5, S.hall[1] + 2.5); cam.z = 1.1;
    renderBuild(); renderTab(true); refreshTop(); refreshInspect();
  }

  /* ---------- map input ---------- */
  function tileAt(e) { const t = G.toTile(e.clientX, e.clientY); return [Math.floor(t[0]), Math.floor(t[1])]; }
  function lpath(a, b) {
    const p = []; let x = a[0], y = a[1]; const push = () => { if (G.inB(x, y)) p.push(G.idx(x, y)); };
    push(); while (x !== b[0]) { x += Math.sign(b[0] - x); push(); } while (y !== b[1]) { y += Math.sign(b[1] - y); push(); }
    return p;
  }
  function hint(e) {
    const el = $('#hint'); if (!ui.tool || !ui.hover || ui.tool === 'bulldoze' || ui.modal) { el.style.display = 'none'; return; }
    const d = B[ui.tool]; let txt, ok;
    if (ui.tool === 'road') { let c = 0; for (const k of ui.path) if (G.canPlace('road', k % N, (k / N) | 0).ok) c += G.roadCost(k % N, (k / N) | 0); const r = G.canPlace('road', ui.hover[0], ui.hover[1]); ok = ui.path.length ? true : r.ok; txt = ui.path.length ? 'Road · ' + c + ' denarii' : r.ok ? 'Road · drag to lay' : r.why; }
    else { const o = Math.floor(d.size / 2), r = G.canPlace(ui.tool, ui.hover[0] - o, ui.hover[1] - o); ok = r.ok; txt = r.ok ? d.n : r.why; if (r.site && r.site.ok) txt += ' · ' + r.site.label + ' ' + Math.round(r.site.f * 100 / (d.site === 'fertile' ? 1.4 : 1)) + '%'; }
    el.textContent = txt; el.style.color = ok ? 'var(--good)' : 'var(--bad)'; el.style.display = 'block'; el.style.left = e.clientX + 18 + 'px'; el.style.top = e.clientY + 14 + 'px';
  }
  function bindCanvas() {
    cv.addEventListener('contextmenu', e => e.preventDefault());
    cv.addEventListener('pointerdown', e => {
      if (!S) return; try { cv.setPointerCapture(e.pointerId); } catch (err) { /* synthetic pointer */ }
      const t = tileAt(e); ui.hover = t; down = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, btn: e.button, moved: false };
      if (e.button === 0 && (ui.tool === 'road' || ui.tool === 'bulldoze')) { ui.drag = t; ui.path = lpath(t, t); }
    });
    cv.addEventListener('pointermove', e => {
      if (!S) return; ui.hover = tileAt(e);
      if (down) {
        if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) down.moved = true;
        if (ui.drag) ui.path = lpath(ui.drag, ui.hover);
        else if (down.moved && (down.btn !== 0 || !ui.tool)) { cam.x = down.cx - (e.clientX - down.x) / cam.z; cam.y = down.cy - (e.clientY - down.y) / cam.z; clampCam(); }
      }
      hint(e);
    });
    const up = e => {
      if (!S || !down) return; const d = down; down = null; ui.hover = tileAt(e); if (ui.drag) ui.path = lpath(ui.drag, ui.hover);
      if (ui.drag) {
        let n = 0;
        for (const k of ui.path) { const x = k % N, y = (k / N) | 0; if (ui.tool === 'road') { if (G.place('road', x, y)) n++; } else if (G.demolish(x, y)) n++; }
        if (!n && ui.tool === 'road' && ui.path.length === 1) { const r = G.canPlace('road', ui.path[0] % N, (ui.path[0] / N) | 0); if (!r.ok) toast(r.why, 'bad'); }
        ui.drag = null; ui.path = []; hint(e); return;
      }
      if (d.moved) return;
      if (d.btn === 2) { if (ui.tool) setTool(ui.tool); else { ui.sel = null; refreshInspect(); } return; }
      if (d.btn !== 0 || !ui.hover) return;
      if (ui.tool) {
        const o = Math.floor(B[ui.tool].size / 2), x = ui.hover[0] - o, y = ui.hover[1] - o, r = G.canPlace(ui.tool, x, y);
        if (r.ok) G.place(ui.tool, x, y); else toast(r.why, 'bad');
      } else {
        const [x, y] = ui.hover, o = G.inB(x, y) ? S.occ[G.idx(x, y)] : 0; ui.sel = o > 0 ? o : null; refreshInspect();
      }
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', () => { down = null; ui.drag = null; ui.path = []; });
    cv.addEventListener('pointerleave', () => { if (!down) { ui.hover = null; $('#hint').style.display = 'none'; } });
    cv.addEventListener('wheel', e => {
      e.preventDefault(); if (!S) return;
      const before = G.toTile(e.clientX, e.clientY); cam.z = G.clamp(cam.z * (e.deltaY < 0 ? 1.12 : 0.89), 0.4, 2.4);
      const after = G.toTile(e.clientX, e.clientY), dx = before[0] - after[0], dy = before[1] - after[1];
      cam.x += (dx - dy) * 32; cam.y += (dx + dy) * 16; clampCam();
    }, { passive: false });
  }
  function clampCam() { cam.x = G.clamp(cam.x, -N * 32, N * 32); cam.y = G.clamp(cam.y, 0, N * 32); }

  function bindDom() {
    document.addEventListener('pointerdown', e => {
      const el = e.target.closest('[data-act]'); if (!el || el.classList.contains('off')) return;
      const f = ACT[el.dataset.act]; if (f) { e.preventDefault(); f(el.dataset.v, el); }
    });
    document.addEventListener('input', e => {
      const t = e.target; if (!S) return;
      if (t.dataset.pol) { S.pol[t.dataset.pol] = +t.value; const l = $('#tv-' + t.dataset.pol); if (l) l.textContent = t.value + '%'; }
      if (t.dataset.keep) S.trade[t.dataset.keep].keep = Math.max(0, +t.value || 0);
      if (t.dataset.trade) S.trade[t.dataset.trade].mode = +t.value;
    });
    const tip = $('#tip');
    document.addEventListener('mouseover', e => {
      const el = e.target.closest('[data-tip],[data-b]'); if (!el) { tip.style.display = 'none'; return; }
      tip.innerHTML = el.dataset.b ? buildTip(el.dataset.b) : el.dataset.tip; tip.style.display = 'block';
      const r = el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
      tip.style.left = G.clamp(r.left + r.width / 2 - w / 2, 8, innerWidth - w - 8) + 'px';
      tip.style.top = (r.top > innerHeight / 2 ? r.top - h - 8 : r.bottom + 8) + 'px';
    });
    addEventListener('keydown', e => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
      const k = e.key.toLowerCase(); keys.add(k);
      if (!S || ui.modal) return;
      if (k === 'escape') { if (ui.tool) setTool(ui.tool); else { ui.sel = null; refreshInspect(); } }
      else if (k === ' ') { e.preventDefault(); ui.speed = ui.speed ? 0 : 1; }
      else if (k === '1') ui.speed = 1; else if (k === '2') ui.speed = 2; else if (k === '3') ui.speed = 4;
      else if (k === 'r') setTool('road'); else if (k === 'x') setTool('bulldoze'); else if (k === 'h') ui.overlay = !ui.overlay; else if (k === 'n') G.nightOn = !G.nightOn;
    });
    addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
    addEventListener('blur', () => keys.clear());
    addEventListener('resize', G.resize);
    addEventListener('beforeunload', () => { if (S && !S.over) save(); });
  }

  G.listeners.push((e, p) => {
    if (e === 'log') { if (p.k !== 'info') toast(p.m, p.k); }
    else if (e === 'fx') G.addFloater(p);
    else if (e === 'election') { electionModal(p); if (p.win) save(); else localStorage.removeItem(SAVE_KEY); }
    else if (e === 'season') save();
  });

  function frame(ts) {
    const dt = Math.min(0.1, (ts - last) / 1000 || 0); last = ts;
    if (S) {
      const run = !ui.modal && ui.speed > 0 && !S.over;
      if (run) G.step(dt * ui.speed / G.DAY);
      if (!ui.modal) {
        const v = 520 * dt / cam.z; let mx = 0, my = 0;
        if (keys.has('a') || keys.has('arrowleft')) mx -= v; if (keys.has('d') || keys.has('arrowright')) mx += v;
        if (keys.has('w') || keys.has('arrowup')) my -= v; if (keys.has('s') || keys.has('arrowdown')) my += v;
        if (mx || my) { cam.x += mx; cam.y += my; clampCam(); }
      }
      G.render(dt, run);
      if (ts - lastUI > 300) { lastUI = ts; refreshTop(); refreshInspect(); if (!ui.modal) renderTab(false); }
    }
    requestAnimationFrame(frame);
  }

  addEventListener('DOMContentLoaded', () => {
    cv = $('#c'); G.initRender(cv); bindCanvas(); bindDom(); intro(); requestAnimationFrame(frame);
  });
})();
