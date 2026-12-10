// Dynasty fun tool 1 (v0.45.0): Rivalries.
//
// Every pair of teams has a heat meter (0-100) in L.heat. It rises when they
// play close games, pull upsets, meet in the playoffs or trade with each other,
// and cools a bit every off-season. At HOT (60) a pair is a rivalry: their games
// are Rivalry Week (big-game stakes, like the six trophy rivalries). At BLAZING
// (85) it's bad blood: winners gain extra Hype and losers lose some.
// The six trophy rivalries never drop below 50. Used by Dynasty and My Career
// (both run on this league engine).

import * as R from './dynasty-rules.js';
import { ovr } from '../core/overall.js';

const CAP = 100;
const DECAY = 0.75;          // each off-season, heat keeps 75%
// Regular season meeting
const MEET = 6, CLOSE = 10, UPSET = 10, UPSET_GAP = 10, DIVISION = 3, TOP10 = 5;
// Playoff meeting, by round
const PLAYOFF = { playin: 25, quarters: 35, semis: 45, final: 60 };
// A trade between the two teams (more if a star moved)
const TRADE = 8, STAR_TRADE = 6, STAR = 85;

export function migrate(L) {
  if (!L.heat) L.heat = {};
  if (L.heatTrades == null) L.heatTrades = (L.trades || []).length; // older trades don't count
  if (!L.heatFormed) L.heatFormed = {};
  return L;
}

const team = (L, i) => L.teams[i];
function add(L, a, b, n) {
  if (a == null || b == null || a === b || !n) return;
  const k = R.heatKey(a, b);
  L.heat[k] = Math.max(0, Math.min(CAP, Math.round(((L.heat[k] || 0) + n) * 10) / 10));
}
export const addHeat = (L, a, b, n) => add(L, a, b, n); // v0.56.0: the coach's press conference can stoke a rivalry
const closeGame = (r) => r && r.score && Math.min(...r.score) >= 1 && Math.abs(r.score[0] - r.score[1]) === 1;
const loserOf = (g) => (g.result.winner === g.home ? g.away : g.home);

// What one game adds. Ranks are read before this week's ranking update.
export function heatFromGame(L, g, playoffRound = null) {
  if (!g || !g.result) return 0;
  const w = team(L, g.result.winner); const l = team(L, loserOf(g));
  let n = playoffRound ? (PLAYOFF[playoffRound] || 10) : MEET;
  if (closeGame(g.result)) n += CLOSE;
  if (!playoffRound) {
    if (w.rank && l.rank && w.rank - l.rank >= UPSET_GAP) n += UPSET;
    if (w.div === l.div) n += DIVISION;
    if (w.rank && l.rank && w.rank <= 10 && l.rank <= 10) n += TOP10;
  }
  return n;
}

function tradesSinceLast(L) {
  const list = L.trades || [];
  for (let k = L.heatTrades || 0; k < list.length; k++) {
    const t = list[k];
    const moved = [...(t.aGot || []), ...(t.bGot || [])].map((pid) => L.players[pid]).filter(Boolean);
    add(L, t.a, t.b, TRADE + (moved.some((p) => ovr(p) >= STAR) ? STAR_TRADE : 0));
  }
  L.heatTrades = list.length;
}

const news = (L, item) => { L.news = [{ week: L.week, ...item }, ...(L.news || [])].slice(0, 30); };

// A pair that just became a rivalry gets a story once (and again only if it
// cooled off and came back).
function announce(L) {
  for (const [k, h] of Object.entries(L.heat)) {
    const [a, b] = k.split('-').map(Number);
    if (R.isRivalry(a, b, L)) continue;
    if (h >= R.HOT && !L.heatFormed[k]) {
      L.heatFormed[k] = L.season;
      news(L, { kind: 'RIVALRY', team: a, title: `A new rivalry: ${team(L, a).name} vs ${team(L, b).name}`, text: `${heatReason(L, a, b)} The next time they meet, it's Rivalry Week.` });
    } else if (h < R.HOT - 10 && L.heatFormed[k]) delete L.heatFormed[k];
  }
}
function heatReason(L, a, b) {
  const book = meetings(L, a, b);
  if (book.playoff) return 'They met in the playoffs and neither side forgot it.';
  if (book.close >= 2) return `${book.close} close games and counting.`;
  return 'Bad blood has been building for a while.';
}
// A light head-to-head summary from this season's schedule and playoffs.
function meetings(L, a, b) {
  let close = 0; let playoff = false;
  for (const wk of L.schedule || []) for (const g of wk) if (g.result && ((g.home === a && g.away === b) || (g.home === b && g.away === a)) && closeGame(g.result)) close += 1;
  const po = L.playoffs;
  if (po) for (const k of ['playin', 'quarters', 'semis']) for (const g of po[k] || []) if ((g.home === a && g.away === b) || (g.home === b && g.away === a)) playoff = true;
  if (po?.final && ((po.final.home === a && po.final.away === b) || (po.final.home === b && po.final.away === a))) playoff = true;
  return { close, playoff };
}

// ---------- Trash talk before rivalry games ----------
const TALK = [
  (c, us, them) => `Coach ${c}: "${them} keep saying our name. This week they'll have to say it to our faces."`,
  (c, us, them) => `Coach ${c}: "I've had this one circled since the schedule came out."`,
  (c, us, them) => `Coach ${c}: "${them} are good. We're better. Simple as that."`,
  (c, us, them) => `Coach ${c}: "Last time hurt. Nobody in that locker room has let it go."`,
  (c, us, them) => `Coach ${c}: "Tell ${them} to bring their best five. They're going to need all of them."`,
  (c, us, them) => `Coach ${c}: "It's just another game." (Nobody believes him.)`,
  (c, us, them) => `Coach ${c}: "${us} fans have been waiting for this all season. So have we."`,
  (c, us, them) => `Coach ${c}: "We don't like them. They don't like us. Let's go."`,
];
function trashTalk(L) {
  if (L.phase !== 'season' || L.week >= R.WEEKS) return;
  const next = L.schedule[L.week] || [];
  const hot = next.filter((g) => R.isBigRivalry(g.home, g.away, L))
    .map((g) => ({ g, h: R.heatOf(L, g.home, g.away), mine: L.user && (g.home === L.user.team || g.away === L.user.team) }))
    .sort((x, y) => (y.mine - x.mine) || (y.h - x.h)).slice(0, 2);
  for (const { g } of hot) {
    const talker = R.nextRand(L) < 0.5 ? g.home : g.away; const other = talker === g.home ? g.away : g.home;
    const t = team(L, talker);
    const line = TALK[Math.floor(R.nextRand(L) * TALK.length)](t.coachName || 'the head coach', t.name, team(L, other).name);
    news(L, { kind: 'RIVALRY', team: talker, title: `Rivalry Week: ${team(L, g.away).name} at ${team(L, g.home).name}`, text: line });
  }
}

// ---------- Hooks ----------
R.hooks.afterWeekRivalry = (L, games) => {
  migrate(L);
  for (const g of games) if (g.result) add(L, g.home, g.away, heatFromGame(L, g));
  tradesSinceLast(L);
  announce(L);
  trashTalk(L);
};
R.hooks.seasonRowRivalry = (L, row) => {
  migrate(L);
  // Last season's heat cools first, so this postseason's meetings stay hot.
  for (const k of Object.keys(L.heat)) { L.heat[k] = Math.round(L.heat[k] * DECAY * 10) / 10; if (L.heat[k] < 1) delete L.heat[k]; }
  const po = L.playoffs;
  if (po) {
    for (const k of ['playin', 'quarters', 'semis']) for (const g of po[k] || []) if (g.result) add(L, g.home, g.away, heatFromGame(L, g, k));
    if (po.final?.result) add(L, po.final.home, po.final.away, heatFromGame(L, po.final, 'final'));
  }
  tradesSinceLast(L);
  announce(L);
  row.hottest = heatIndex(L, 3).map((x) => ({ a: x.a, b: x.b, heat: x.heat }));
};

// ---------- For the screens ----------
export function label(h) {
  return h >= R.BLAZING ? 'Bad blood' : h >= R.HOT ? 'Rivalry' : h >= 35 ? 'Heating up' : h >= 15 ? 'Warm' : 'Cold';
}
// The hottest pairs in the league (trophy rivalries included at their floor).
export function heatIndex(L, n = 10) {
  migrate(L);
  const keys = new Set(Object.keys(L.heat));
  for (const [a, b] of R.RIVALRIES) {
    const ai = R.byKey(L, a); const bi = R.byKey(L, b);
    if (ai >= 0 && bi >= 0) keys.add(R.heatKey(ai, bi));
  }
  return [...keys].map((k) => { const [a, b] = k.split('-').map(Number); return { a, b, heat: R.heatOf(L, a, b), trophy: R.isRivalry(a, b, L)?.[2] || null }; })
    .filter((x) => x.heat > 0).sort((x, y) => y.heat - x.heat).slice(0, n);
}
// One team's rivals, hottest first.
export function rivalsOf(L, ti, n = 3) {
  return heatIndex(L, 400).filter((x) => x.a === ti || x.b === ti).slice(0, n).map((x) => ({ ...x, other: x.a === ti ? x.b : x.a }));
}
