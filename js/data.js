/* The 1st Citizen — static game data */
(function () {
  'use strict';
  const G = window.G = { TW: 64, TH: 32, ZH: 24, N: 52, DAY: 20, SEASON_DAYS: 4, YEAR_DAYS: 16, TERM_DAYS: 16 };
  G.T = { GRASS: 0, WATER: 1, FOREST: 2, STONE: 3, ORE: 4, FERTILE: 5 };
  G.SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
  G.CLASSES = ['Plebeians', 'Equites', 'Patricians'];
  G.HOUSE = ['', 'Casa', 'Insula', 'Domus', 'Villa'];

  // n: name, c: colour, p: base trade price
  G.GOODS = {
    grain: { n: 'Grain', c: '#d8b24a', p: 3 },
    flour: { n: 'Flour', c: '#efe6cf', p: 5 },
    bread: { n: 'Bread', c: '#c98a3c', p: 6 },
    fish: { n: 'Fish', c: '#6fb1c9', p: 5 },
    logs: { n: 'Logs', c: '#8a5a33', p: 3 },
    planks: { n: 'Planks', c: '#c9a064', p: 6 },
    stone: { n: 'Stone', c: '#9aa0a6', p: 6 },
    ore: { n: 'Ore', c: '#7d6a94', p: 8 },
    tools: { n: 'Tools', c: '#5c7ea0', p: 18 },
    wool: { n: 'Wool', c: '#e8e4da', p: 5 },
    cloth: { n: 'Cloth', c: '#c0568a', p: 14 },
    ale: { n: 'Wine', c: '#a03a5a', p: 9 }
  };

  G.CATS = [['civic', 'Homes & Viae'], ['food', 'Food'], ['industry', 'Industry'], ['logistics', 'Logistics'], ['service', 'Services']];

  /* Fields: size, cost, workers, up(keep/day), bt (build days), in/out/per/rate (cycles per day),
     ocap (output buffer), wants (delivered stock caps), radius+service, storage, porters, site, poll, beauty */
  G.BUILD = {
    road: { n: 'Via', cat: 'civic', size: 1, cost: { gold: 3 }, d: "Porters and citizens travel only by road. Drag to lay a line. Roads laid over water become bridges (15 denarii each)." },
    house: { n: 'Dwelling', cat: 'civic', size: 2, cost: { gold: 20, planks: 4 }, bt: 0.4, d: "A housing plot. Starts as a humble Casa and grows into an Insula, a Domus and finally a Villa as its residents gain food, water, goods and services." },
    well: { n: 'Fountain', cat: 'civic', size: 1, cost: { gold: 30, stone: 4 }, bt: 0.3, radius: 7, service: 'well', d: "A public fountain: clean water for nearby homes. Lowers sickness and fire risk." },
    park: { n: 'Hortus', cat: 'civic', size: 1, cost: { gold: 25 }, bt: 0.2, radius: 3.5, service: 'beauty', beauty: 1.2, d: "A public garden that makes the neighbourhood pleasant. Villas demand one nearby." },
    monument: { n: 'Statue of the Princeps', cat: 'civic', size: 1, cost: { gold: 600, stone: 30, tools: 4 }, bt: 2, radius: 7, service: 'beauty', beauty: 3, d: "A gilded statue of yourself. Vanity, yes — but the people admire it, and it adds to your auctoritas every day." },

    farm: { n: 'Grain Farm', cat: 'food', size: 3, cost: { gold: 60, planks: 6 }, workers: 4, up: 1, bt: 0.6, out: 'grain', per: 1, rate: 12, ocap: 30, site: 'fertile', d: 'Grows grain. Best on dark fertile soil. Sown in spring, richest in autumn, fallow in winter.' },
    fishery: { n: 'Fishery', cat: 'food', size: 2, cost: { gold: 50, planks: 6 }, workers: 3, up: 1, bt: 0.5, out: 'fish', per: 1, rate: 8, ocap: 20, site: 'water', d: 'Catches fish. Must stand beside water. Slower in winter.' },
    windmill: { n: 'Mill', cat: 'food', size: 2, cost: { gold: 90, planks: 8, stone: 6 }, workers: 2, up: 1.5, bt: 0.8, in: { grain: 1 }, out: 'flour', per: 1, rate: 12, ocap: 20, d: "Turns grain into flour on its great millstones." },
    bakery: { n: 'Bakery', cat: 'food', size: 2, cost: { gold: 80, planks: 6, stone: 6 }, workers: 3, up: 1.5, bt: 0.7, in: { flour: 1 }, out: 'bread', per: 1.5, rate: 10, ocap: 24, poll: 0.4, fireRisk: 2.5, d: 'Bakes flour into bread — 3 loaves for every 2 sacks.' },
    brewery: { n: 'Winery', cat: 'food', size: 2, cost: { gold: 100, planks: 8, stone: 6 }, workers: 3, up: 1.5, bt: 0.8, out: 'ale', per: 1, rate: 5, ocap: 20, poll: 0.5, fireRisk: 1.5, d: "Tends its own vines and presses wine for the tabernae. Needs no deliveries." },

    lumber: { n: 'Timber Camp', cat: 'industry', size: 2, cost: { gold: 40, tools: 1 }, workers: 3, up: 1, bt: 0.4, out: 'logs', per: 1, rate: 8, ocap: 20, site: 'forest', d: 'Fells trees within 4 tiles. Needs forest nearby — more trees, more logs.' },
    sawmill: { n: 'Sawyard', cat: 'industry', size: 2, cost: { gold: 70, planks: 6, tools: 2 }, workers: 3, up: 1.5, bt: 0.6, in: { logs: 1 }, out: 'planks', per: 1, rate: 8, ocap: 20, poll: 0.8, d: 'Saws logs into planks, the stuff of every building.' },
    quarry: { n: 'Quarry', cat: 'industry', size: 2, cost: { gold: 80, planks: 6, tools: 2 }, workers: 4, up: 1.5, bt: 0.7, out: 'stone', per: 1, rate: 4, ocap: 16, site: 'stone', poll: 1, d: 'Cuts stone. Must be within 3 tiles of grey rock outcrops.' },
    mine: { n: 'Mine', cat: 'industry', size: 2, cost: { gold: 120, planks: 10, tools: 3 }, workers: 4, up: 2, bt: 0.9, out: 'ore', per: 1, rate: 4, ocap: 16, site: 'ore', poll: 1, d: 'Digs ore. Must be within 3 tiles of dark ore seams.' },
    smithy: { n: 'Forge', cat: 'industry', size: 2, cost: { gold: 110, planks: 6, stone: 10 }, workers: 3, up: 2, bt: 0.8, in: { ore: 1, logs: 0.5 }, out: 'tools', per: 1, rate: 3, ocap: 12, poll: 1.5, fireRisk: 2.5, d: "Forges ore (and logs for charcoal) into tools. Without tools every workshop runs 20% slower." },
    pasture: { n: 'Sheep Pasture', cat: 'industry', size: 3, cost: { gold: 60, planks: 8 }, workers: 2, up: 1, bt: 0.5, out: 'wool', per: 1, rate: 4, ocap: 16, d: 'Raises sheep for wool. Thin shearing in winter.' },
    weaver: { n: 'Textrina', cat: 'industry', size: 2, cost: { gold: 90, planks: 8, stone: 4 }, workers: 3, up: 1.5, bt: 0.7, in: { wool: 1 }, out: 'cloth', per: 1, rate: 4, ocap: 16, d: "Weaves wool into cloth for tunics and togas. Insulae and better homes wear it out steadily." },

    townhall: { n: 'Curia', cat: 'logistics', size: 3, hidden: true, workers: 3, up: 0, storage: 600, porters: 6, radius: 8, service: 'market', d: "The Senate house and seat of the consul. Stores goods, fields six porters and feeds homes within 8 tiles from its own granary." },
    warehouse: { n: 'Horreum', cat: 'logistics', size: 2, cost: { gold: 80, planks: 12, stone: 4 }, workers: 3, up: 1.5, bt: 0.7, storage: 300, porters: 5, d: "A granary-warehouse. Stores 300 goods and fields five porters who collect from producers and supply workshops, markets and tabernae. Keep it close to what it serves." },
    market: { n: 'Macellum', cat: 'logistics', size: 2, cost: { gold: 80, planks: 10 }, workers: 3, up: 1.5, bt: 0.6, radius: 9, service: 'market', wants: { bread: 40, fish: 40, cloth: 20 }, d: "Sells bread, fish and cloth to homes within 9 tiles. Porters keep its stalls stocked." },
    tradepost: { n: 'Emporium', cat: 'logistics', size: 2, cost: { gold: 200, planks: 16, stone: 8 }, workers: 3, up: 3, bt: 1, d: "Buys and sells up to 14 goods a day with passing merchants. Set orders in the Trade tab." },

    tavern: { n: 'Taberna', cat: 'service', size: 2, cost: { gold: 100, planks: 10, stone: 4 }, workers: 2, up: 2, bt: 0.7, radius: 8, service: 'tavern', wants: { ale: 30 }, d: "Hot food, dice and gossip — while the wine lasts. Serves homes within 8 tiles." },
    chapel: { n: 'Temple', cat: 'service', size: 2, cost: { gold: 150, planks: 10, stone: 16 }, workers: 2, up: 2, bt: 1, radius: 10, service: 'faith', d: "A temple to the gods of the city, for homes within 10 tiles." },
    clinic: { n: 'Thermae', cat: 'service', size: 2, cost: { gold: 180, planks: 12, stone: 10, tools: 2 }, workers: 3, up: 3, bt: 1, radius: 10, service: 'health', d: "Public baths with a resident medicus. Halves the length of illness and prevents deaths within 10 tiles." },
    school: { n: 'Ludus', cat: 'service', size: 2, cost: { gold: 160, planks: 14, stone: 8 }, workers: 3, up: 3, bt: 1, radius: 10, service: 'school', d: "A grammaticus teaches letters and rhetoric. Equites and patricians insist on it." },
    watch: { n: 'Vigiles Barracks', cat: 'service', size: 2, cost: { gold: 140, planks: 6, stone: 14, tools: 2 }, workers: 4, up: 3, bt: 1, radius: 10, service: 'safety', d: "The vigiles deter thieves and douse most fires within 10 tiles." }
  };
  for (const k in G.BUILD) G.BUILD[k].id = k;

  /* Laws need a Senate majority. st = stance of [Populares, Equestrian moderates, Optimates] from -1 to 1;
     ac = auctoritas spent to bring the motion; cost = denarii per day while in force. */
  G.LAWS = [
    { id: 'dole', n: 'Lex Frumentaria', sub: 'The grain dole', st: [1, -0.3, -1], ac: 12, cost: 0, d: 'Free bread for every casa and insula. Plebeians +8 mood; poor homes eat 20% more; patricians resent the expense.' },
    { id: 'agraria', n: 'Lex Agraria', sub: 'Land for the landless', st: [1, 0, -1], ac: 18, cost: 0, d: 'Public land is parcelled out to smallholders. Farms yield 15% more and plebeians +6 mood; patricians −8.' },
    { id: 'tributa', n: 'Lex Hortensia', sub: 'One citizen, one vote', st: [1, -0.2, -1], ac: 20, cost: 0, d: 'Consuls are chosen by the tribal assembly instead of by centuries weighted for wealth. Plebeians +4 mood, patricians −5 — and every vote counts the same.' },
    { id: 'sabbath', n: 'Lex de Feriis', sub: 'More festival days', st: [1, -0.5, -0.2], ac: 8, cost: 0, d: 'More holy days in the calendar. Everyone +5 mood; all output −12%.' },
    { id: 'carts', n: 'Collegium Vectorum', sub: 'A guild of carters', st: [0.1, 1, 0.1], ac: 8, cost: 10, d: 'A chartered carters’ guild: porters haul 20 goods per trip instead of 12.' },
    { id: 'patrol', n: 'Lex de Vigilibus', sub: 'Night patrols', st: [0.1, 0.6, 0.6], ac: 8, cost: 14, d: 'Paid watchmen walk every street after dark. Crime falls sharply.' },
    { id: 'sumptuaria', n: 'Lex Sumptuaria', sub: 'Curbs on luxury', st: [0.6, -0.4, -0.9], ac: 14, cost: 0, d: 'Limits on feasts and finery. Patrician tax yield +25%; patricians −6 mood, equites −2, plebeians +2.' },
    { id: 'curfew', n: 'Senatus Consultum Ultimum', sub: 'The final decree', st: [-1, 0.2, 1], ac: 10, cost: 4, d: 'Emergency powers and a curfew. Crime falls and a secession is broken at once, but everyone is −6 mood. The tribunes will veto it if the plebs are already unhappy.' }
  ];
  G.FACTIONS = ['Populares', 'Moderates', 'Optimates'];
  G.RIVALS = ['Gaius Cassius Varro', 'Lucius Aemilius Scaurus', 'Marcus Livius Drusus', 'Quintus Fabius Pictor', 'Publius Clodius Rufus', 'Titus Sempronius Longus', 'Appius Claudius Crassus', 'Gnaeus Servilius Caepio'];
  G.roman = function (n) { const r = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]; let s = ''; for (const [v, c] of r) while (n >= v) { s += c; n -= v; } return s || 'N'; };
})();
