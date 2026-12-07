// Dynasty fun tool 5 (v0.49.0): Team Identity, Relocation and Realignment.
//
// - Team Identity: rename a team, change its colors and abbreviation, and
//   build a crest from a shape, an icon and two colors (drawn as SVG in
//   dynasty-rules.js). A rebrand keeps the team's history.
// - Relocation (off-season only): pick a city. Each shows fan demand and
//   market size. A formula decides how many fans come along. The team starts
//   a new era: history, titles and the Ring of Honor stay with the old city;
//   rivalries stay but cool; the Toughest Places edge resets; altitude belongs
//   to Sovereign Peak, not the team.
// - League settings: AI teams may relocate on their own (off by default in
//   Dynasty, always on in My Career), and realignment (off by default)
//   reshuffles divisions every 3 seasons and moves a relocated team to the
//   division that fits its new city.

import * as R from './dynasty-rules.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

export const MARKET = ['', 'Small', 'Mid', 'Big'];
export const REALIGN_EVERY = 3;
export const MOVE_COOLDOWN = 3;   // seasons before a team can move again
export const AI_MOVE_CHANCE = 0.3; // per off-season, one team at most
export const HEAT_COOL = 0.6;     // rivalry heat kept after a move
export const REALIGN_COOL = 0.75; // heat kept after a division change
export const HYPE_DIP = 8;

// Open cities. fit = the division that suits them (0 Origin, 1 Elemental,
// 2 Cyber-Martial, 3 Mythic). market 1-3. demand = starting fan demand.
export const CITIES = [
  { id: 'portvalor', city: 'Port Valor', region: 'The Shonen Seas', arena: 'Valor Harbor Arena', fit: 0, market: 3, demand: 70, names: ['Corsairs', 'Tide Breakers'] },
  { id: 'shinsei', city: 'Shinsei Metro', region: 'The Shonen Seas', arena: 'Shinsei Metro Dome', fit: 2, market: 3, demand: 64, names: ['Ronin', 'Mech Knights'] },
  { id: 'hollow', city: 'Hollow Springs', region: 'Spirit Valley', arena: 'The Lantern Hall', fit: 3, market: 1, demand: 58, names: ['Spirits', 'Reapers'] },
  { id: 'mistveil', city: 'Mistveil', region: 'Spirit Valley', arena: 'Mistveil Bowl', fit: 1, market: 2, demand: 52, names: ['Wraiths', 'Mist Dancers'] },
  { id: 'halcyon', city: 'Halcyon City', region: 'The DC Frontier', arena: 'Halcyon Tower Arena', fit: 0, market: 3, demand: 60, names: ['Sentinels', 'Vigilantes'] },
  { id: 'skyreach', city: 'Skyreach', region: 'The DC Frontier', arena: 'The Aerie', fit: 3, market: 2, demand: 55, names: ['Wyverns', 'Thunderbirds'] },
  { id: 'frostholm', city: 'Frostholm', region: 'The DC Frontier', arena: 'The Glacier Bowl', fit: 1, market: 1, demand: 47, names: ['Frost Giants', 'Yetis'] },
  { id: 'kurogane', city: 'Kurogane City', region: 'The Cursed Highlands', arena: 'The Iron Gate Dojo', fit: 0, market: 2, demand: 57, names: ['Shoguns', 'Iron Fists'] },
  { id: 'ember', city: 'Ember Ridge', region: 'The Cursed Highlands', arena: 'The Ember Pit', fit: 1, market: 1, demand: 50, names: ['Firebrands', 'Ashwalkers'] },
  { id: 'lotus', city: 'Lotus Bay', region: 'The Cursed Highlands', arena: 'Lotus Bay Pavilion', fit: 0, market: 2, demand: 54, names: ['Monks', 'Lotus Blades'] },
  { id: 'brasshaven', city: 'Brasshaven', region: 'The Alchemy Plains', arena: 'The Gearworks', fit: 2, market: 2, demand: 56, names: ['Automatons', 'Cogs'] },
  { id: 'goldmere', city: 'Goldmere', region: 'The Alchemy Plains', arena: 'The Transmutation Ring', fit: 1, market: 2, demand: 51, names: ['Golems', 'Transmuters'] },
  { id: 'arcadia', city: 'Neo Arcadia', region: 'The Marvel Reach', arena: 'Arcadia Grid Arena', fit: 2, market: 3, demand: 66, names: ['Circuits', 'Overclock'] },
  { id: 'starfall', city: 'Starfall Bay', region: 'The Marvel Reach', arena: 'Starfall Amphitheater', fit: 3, market: 2, demand: 53, names: ['Cosmics', 'Comets'] },
  { id: 'thunder', city: 'Thunder Isle', region: 'The Outlands', arena: 'Thunderhead Stadium', fit: 1, market: 1, demand: 49, names: ['Tempests', 'Storm Riders'] },
  { id: 'coral', city: 'Coral Atoll', region: 'The Outlands', arena: 'The Reef Dome', fit: 3, market: 1, demand: 45, names: ['Krakens', 'Sirens'] },
];

// ---------- Save upkeep ----------
export function migrate(L, career = false) {
  if (!L || !L.teams) return L;
  if (!L.settings) L.settings = { aiMoves: !!career, realign: false };
  if (career) L.settings.aiMoves = true; // My Career: any AI team, yours included, might move
  if (!L.cities) L.cities = Object.fromEntries(CITIES.map((c) => [c.id, { demand: c.demand, team: null }]));
  if (!L.vacant) L.vacant = [];
  if (!L.moves) L.moves = [];
  L.teams.forEach((t, i) => {
    if (!t.key) t.key = t.abbr;
    if (t.fit == null) t.fit = Math.floor(i / 8);
    if (t.fans == null) t.fans = 240 + ((i * 37) % 9) * 18 + (t.titles || 0) * 25;
    if (!t.eras) t.eras = [];
    if (t.since == null) t.since = 0;
  });
  return L;
}

export const nickname = (name) => String(name || '').trim().split(/\s+/).slice(-1)[0] || 'Club';
export const cityOf = (t) => t.city || t.arena;
const rosterHype = (L, t) => avg((t.roster || []).map((pid) => L.players[pid]?.hype ?? 50));
const playoffSeasons = (L, ti, since) => (L.history || []).filter((r) => r.season >= since && (r.field || []).includes(ti)).length;
const seasonsThere = (L, t) => Math.max(0, L.season - Math.max(1, t.since || 1) + 1);

// Every open place a team can move to: the new cities and any original home
// a team has left behind (Sovereign Peak brings its altitude with it).
export function destinations(L) {
  const open = CITIES.filter((c) => L.cities[c.id] && L.cities[c.id].team == null)
    .map((c) => ({ ...c, demand: L.cities[c.id].demand, vacant: false }));
  const left = (L.vacant || []).map((v) => ({ ...v, region: 'Former home', names: v.names || ['Legends', 'Returners'], vacant: true }));
  return [...open, ...left].sort((a, b) => b.demand * b.market - a.demand * a.market);
}
export const findDest = (L, id) => destinations(L).find((d) => d.id === id) || null;

// The relocation formula (Khalil, 2026-12-06): kept % = 25 + Hype/4
// + 2 per playoff season in the old city − 1 per season there, 15%–70%.
export function keptPct(L, ti) {
  const t = L.teams[ti];
  const raw = 25 + rosterHype(L, t) / 4 + 2 * playoffSeasons(L, ti, Math.max(1, t.since || 1)) - seasonsThere(L, t);
  return Math.round(clamp(raw, 15, 70));
}
export const newFansFrom = (d) => Math.round(d.demand * d.market * 2.5);
export function projectMove(L, ti, d) {
  const t = L.teams[ti]; const kept = keptPct(L, ti);
  const keptFans = Math.round((t.fans || 0) * kept / 100);
  return { kept, keptFans, newFans: newFansFrom(d), total: keptFans + newFansFrom(d) };
}

export function canMove(L, ti) {
  const t = L.teams[ti];
  if (L.phase !== 'offseason') return { ok: false, why: 'Teams only move in the off-season.' };
  if (t.movedSeason != null && L.season - t.movedSeason < MOVE_COOLDOWN) return { ok: false, why: `${t.name} just moved. A team can move again ${MOVE_COOLDOWN} seasons after its last move.` };
  if (L.user && ti === L.user.team && !(L.user.career || []).some((c) => c.team === ti)) return { ok: false, why: 'Coach a season here first. You can\'t move a team in your first season with it.' };
  if (!destinations(L).length) return { ok: false, why: 'Every city has a team already.' };
  return { ok: true };
}

export function suggestNames(t, d) {
  const c = d.city.replace(/^The /, '');
  const out = [`${c} ${nickname(t.name)}`, ...d.names.map((n) => `${c} ${n}`)];
  return [...new Set(out)].slice(0, 3);
}
export function suggestAbbr(L, name, ti) {
  const words = String(name).replace(/[^A-Za-z0-9 ]/g, '').split(/\s+/).filter(Boolean);
  const tries = [words.map((w) => w[0]).join('').slice(0, 3), (words[0] || 'XXX').slice(0, 3), `${(words[0] || 'X')[0]}${(words.at(-1) || 'XX').slice(0, 2)}`];
  for (const x of tries) { const a = x.toUpperCase().padEnd(3, 'X'); if (!L.teams.some((o) => o.i !== ti && o.abbr === a)) return a; }
  return `${(words[0] || 'T')[0].toUpperCase()}${ti}`.slice(0, 3);
}
export const abbrTaken = (L, abbr, ti) => L.teams.some((o) => o.i !== ti && o.abbr === abbr);

// ---------- Rebrand (no move: history stays) ----------
export function rebrand(L, ti, b) {
  const t = L.teams[ti];
  if (b.name) t.name = String(b.name).trim().slice(0, 32);
  if (b.abbr && !abbrTaken(L, b.abbr, ti)) t.abbr = String(b.abbr).toUpperCase().slice(0, 4);
  if (b.c1) t.c1 = b.c1;
  if (b.c2) t.c2 = b.c2;
  if (b.badge !== undefined) t.badge = b.badge;
  return t;
}

// ---------- Relocation ----------
const cool = (L, ti, keep) => {
  for (const k of Object.keys(L.heat || {})) {
    const [a, b] = k.split('-').map(Number);
    if (a === ti || b === ti) L.heat[k] = Math.round(L.heat[k] * keep * 10) / 10;
  }
};
function news(L, n) { L.news = L.news || []; L.news.unshift({ week: 0, off: true, ...n }); }

export function relocate(L, ti, destId, brand = {}) {
  const t = L.teams[ti]; const d = findDest(L, destId);
  if (!d) return null;
  const proj = projectMove(L, ti, d);
  const oldName = t.name; const oldPlace = cityOf(t);
  // Close the current era: the old city keeps it.
  const era = { from: Math.max(1, t.since || 1), to: L.season };
  R.IDENTITY.forEach((k) => { era[k] = t[k] ?? null; });
  t.eras.push(era);
  // The Ring of Honor stays with the old city.
  (L.honors?.[ti] || []).forEach((x) => { if (x.era == null) x.era = t.eras.length - 1; });
  // Free the old home.
  if (!t.city) L.vacant.push({ id: `home-${R.keyOf(t)}-${L.season}`, city: t.arena, arena: t.arena, fit: t.fit, market: 2, demand: 35, names: [nickname(oldName), 'Returners'] });
  else if (t.cityId && L.cities[t.cityId]) { L.cities[t.cityId].team = null; L.cities[t.cityId].demand = 30; }
  else if (t.cityId) L.vacant.push({ id: `home-${R.keyOf(t)}-${L.season}`, city: t.city, arena: t.arena, fit: t.fit, market: 2, demand: 35, names: [nickname(oldName), 'Returners'] });
  // Take the new one.
  if (d.vacant) L.vacant = L.vacant.filter((v) => v.id !== d.id);
  else L.cities[d.id].team = ti;
  t.city = d.city; t.cityId = d.id; t.arena = d.arena; t.fit = d.fit;
  t.name = String(brand.name || suggestNames(t, d)[0]).trim().slice(0, 32);
  t.abbr = brand.abbr && !abbrTaken(L, brand.abbr, ti) ? String(brand.abbr).toUpperCase().slice(0, 4) : suggestAbbr(L, t.name, ti);
  if (brand.c1) t.c1 = brand.c1;
  if (brand.c2) t.c2 = brand.c2;
  if (brand.badge !== undefined) t.badge = brand.badge;
  t.since = L.season + 1; t.movedSeason = L.season; t.titles = 0;
  t.fans = proj.total;
  // Hype dips; the arena edge and the rivalries cool.
  (t.roster || []).forEach((pid) => { const p = L.players[pid]; if (p) p.hype = clamp((p.hype ?? 50) - HYPE_DIP, 0, 100); });
  if (L.toughest?.list) { L.toughest.list = L.toughest.list.filter((x) => x.team !== ti).map((x, k) => ({ ...x, rank: k + 1 })); }
  cool(L, ti, HEAT_COOL);
  const move = { season: L.season, team: ti, from: oldName, fromPlace: oldPlace, to: t.name, city: d.city, region: d.region, kept: proj.kept, fans: proj.total, altitude: d.arena === R.ALTITUDE_ARENA, lostAltitude: era.arena === R.ALTITUDE_ARENA && d.arena !== R.ALTITUDE_ARENA, div: null };
  if (L.settings?.realign && t.div !== d.fit) move.div = swapInto(L, ti, d.fit);
  L.moves.push(move);
  news(L, { kind: 'ON THE MOVE', team: ti, title: `${oldName} move to ${d.city}`, text: `They'll play as the ${t.name} at ${d.arena}. About ${proj.kept}% of the old fans are coming along; the history stays in ${oldPlace}.${move.altitude ? ' They get the altitude, too.' : ''}${move.lostAltitude ? ' The altitude stays behind on the mountain.' : ''}` });
  if (R.hooks.afterMove) R.hooks.afterMove(L, move);
  return move;
}

// ---------- Realignment ----------
// Move ti into division d, swapping with the team there that fits least.
function swapInto(L, ti, d) {
  const t = L.teams[ti]; const from = t.div;
  const there = L.teams.filter((o) => o.div === d && o.i !== ti);
  const out = there.sort((a, b) => (a.fit === d) - (b.fit === d) || (a.fit === from ? -1 : 0) - (b.fit === from ? -1 : 0))[0];
  if (!out) return null;
  t.div = d; out.div = from;
  cool(L, ti, REALIGN_COOL); cool(L, out.i, REALIGN_COOL);
  return { team: ti, other: out.i, from, to: d };
}

export function realign(L, rand = () => R.nextRand(L)) {
  const swaps = [];
  for (let k = 0; k < 2; k++) {
    const misfit = L.teams.filter((t) => t.div !== t.fit && !swaps.some((s) => s.team === t.i || s.other === t.i));
    if (misfit.length) { const t = misfit[Math.floor(rand() * misfit.length)]; const s = swapInto(L, t.i, t.fit); if (s) swaps.push(s); continue; }
    // Everyone fits: shake it up with one random swap between two divisions.
    if (k > 0) break;
    const a = L.teams[Math.floor(rand() * L.teams.length)];
    const d = (a.div + 1 + Math.floor(rand() * 3)) % 4;
    const s = swapInto(L, a.i, d); if (s) swaps.push(s);
  }
  if (swaps.length) {
    L.realigned = { season: L.season + 1, swaps };
    news(L, { kind: 'REALIGNMENT', team: swaps[0].team, title: 'The AFL realigns its divisions', text: swaps.map((s) => `${L.teams[s.team].name} move to the ${R.DIVISIONS[s.to]}; ${L.teams[s.other].name} go to the ${R.DIVISIONS[s.from]}.`).join(' ') });
  }
  return swaps;
}

// ---------- The off-season window (entering the Team Moves step) ----------
function aiMove(L, rand) {
  const userTeam = L.user ? L.user.team : null;
  const cands = L.teams.filter((t) => t.i !== userTeam && (t.movedSeason == null || L.season - t.movedSeason >= 5));
  if (!cands.length || !destinations(L).length) return null;
  const w = cands.map((t) => Math.max(10, 520 - (t.fans || 0)) + (t.w < t.l ? 120 : 0) + (t.stage === 'rebuild' ? 60 : 0));
  let r = rand() * w.reduce((a, b) => a + b, 0); let pick = cands[0];
  for (let k = 0; k < cands.length; k++) { r -= w[k]; if (r <= 0) { pick = cands[k]; break; } }
  const ds = destinations(L).map((d) => ({ d, s: d.demand * d.market + rand() * 40 })).sort((a, b) => b.s - a.s);
  const d = ds[0].d;
  const name = `${d.city} ${rand() < 0.6 ? nickname(pick.name) : d.names[0]}`;
  return relocate(L, pick.i, d.id, { name });
}

export function movesWindow(L) {
  if (L.movesDone === L.season) return;
  L.movesDone = L.season;
  const rand = () => R.nextRand(L);
  // Fan demand drifts a little every year.
  for (const c of CITIES) { const s = L.cities[c.id]; if (s && s.team == null) s.demand = clamp(Math.round(s.demand + (rand() - 0.45) * 12), 20, 95); }
  (L.vacant || []).forEach((v) => { v.demand = clamp(Math.round(v.demand + (rand() - 0.35) * 10), 20, 90); });
  if (L.settings?.aiMoves && rand() < AI_MOVE_CHANCE) aiMove(L, rand);
  if (L.settings?.realign && L.season % REALIGN_EVERY === 0) realign(L, rand);
}
R.hooks.movesWindow = movesWindow;

// ---------- Fans: grow or shrink with the season ----------
R.hooks.seasonRowIdentity = (L, row) => {
  migrate(L);
  for (const t of L.teams) {
    const po = (row.field || []).includes(t.i); const champ = row.champion === t.i;
    t.fans = clamp(Math.round((t.fans || 250) * 1.02 + t.w * 4 - t.l * 3 + (po ? 15 : 0) + (champ ? 40 : 0)), 60, 1600);
  }
};

// Moves and realignment from the off-season that just ended, for the magazine.
export const lastMoves = (L) => (L.moves || []).filter((m) => m.season === L.season - 1);
export const lastRealign = (L) => (L.realigned && L.realigned.season === L.season ? L.realigned : null);
export const fansLabel = (n) => (n >= 1000 ? `${Math.round(n / 100) / 10}M` : `${n}K`);
