// Dynasty fun tool 4 (v0.48.0): arena conditions.
//
// Every season has its own Toughest Places to Play: a top 10 ranked from how
// each team did the season before. A big home record, a playoff run, a title,
// and a loud, famous roster (Hype and Aura) all count. It changes every year,
// like college football's lists. The edge itself lives in dynasty-rules.js
// (homeEdge): home cards start with special meter, the top 3 cost visitors 1 Power.
// One arena, Sovereign Peak, sits at altitude for good.

import * as R from './dynasty-rules.js';

const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

// Score one team's season. Home wins count most.
function seasonScore(L, ti, champion) {
  let hw = 0; let hl = 0;
  for (const wk of L.schedule || []) for (const g of wk) if (g.result && g.home === ti) (g.result.winner === ti ? hw++ : hl++);
  let pw = 0;
  const po = L.playoffs;
  if (po) for (const g of [...(po.playin || []), ...(po.quarters || []), ...(po.semis || []), ...(po.final ? [po.final] : [])]) if (g.result && g.result.winner === ti) pw += 1;
  const roster = (L.teams[ti].roster || []).map((pid) => L.players[pid]).filter(Boolean);
  const hype = avg(roster.map((p) => p.hype || 50)); const aura = avg(roster.map((p) => p.aura || 50));
  const score = hw * 3 - hl + pw * 4 + (champion === ti ? 6 : 0) + hype / 10 + aura / 12;
  return { team: ti, homeW: hw, homeL: hl, poW: pw, score: Math.round(score * 10) / 10 };
}

export function rankToughest(L, champion = null, forSeason = L.season + 1) {
  const all = L.teams.map((t) => seasonScore(L, t.i, champion)).sort((a, b) => b.score - a.score);
  const prev = L.toughest?.list || [];
  const list = all.slice(0, 10).map((x, k) => ({ ...x, rank: k + 1, last: prev.find((y) => y.team === x.team)?.rank ?? null }));
  return { season: forSeason, list };
}

// Saves from before v0.48.0: rank this season from last season's standings.
export function migrate(L) {
  if (L.toughest && L.toughest.season >= L.season) return L;
  const last = (L.history || [])[0]; // newest first
  if (!last || !last.standings) return L;
  const list = last.standings.map((s) => {
    const roster = (L.teams[s.i].roster || []).map((pid) => L.players[pid]).filter(Boolean);
    return { team: s.i, homeW: null, homeL: null, poW: (last.field || []).includes(s.i) ? 1 : 0, score: s.w * 2 + (last.champion === s.i ? 6 : 0) + avg(roster.map((p) => p.hype || 50)) / 10 };
  }).sort((a, b) => b.score - a.score).slice(0, 10).map((x, k) => ({ ...x, rank: k + 1, last: null }));
  L.toughest = { season: L.season, list };
  return L;
}

const news = (L, item) => { L.news = [{ week: L.week, ...item }, ...(L.news || [])].slice(0, 30); };

R.hooks.seasonRowArena = (L, row) => {
  L.toughest = rankToughest(L, row.champion, row.season + 1);
  const top = L.toughest.list[0];
  if (top) news(L, { kind: 'ARENAS', team: top.team, title: `${L.teams[top.team].arena} is the toughest place to play`, text: `Next season's list is out. No. 1: ${L.teams[top.team].name}${top.homeW != null ? `, ${top.homeW}-${top.homeL} at home` : ''}. Visiting teams, bring earplugs.` });
  row.toughest = L.toughest.list.slice(0, 3).map((x) => x.team);
};

// For the screens: a short line about a team's arena this season.
export function arenaNote(L, ti) {
  const rank = R.toughRank(L, ti); const alt = R.atAltitude(L, ti);
  const tier = rank ? R.TOUGH_TIERS.find((t) => rank <= t.upTo) : null;
  const bits = [];
  if (rank) bits.push(`No. ${rank} toughest place to play: home cards start with +${tier.meter} special meter${tier.visitors ? `, visitors −${tier.visitors} Power` : ''}`);
  if (alt) bits.push(`Altitude: visitors −${R.ALTITUDE_POWER} Power and +${R.ALTITUDE_FATIGUE} fatigue`);
  return bits;
}
