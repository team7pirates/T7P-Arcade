// Summer League (v0.59.0): after free agency, before Week 1. Every team sends
// its rookies and second-year cards (filled out with its deepest bench, then
// unsigned free agents) to 3 games. The top 4 records play a semifinal and a
// final for The Crucible Cup; the best player is the Rising Star.
//
// What it's for:
// - The reveal: every rookie who plays shows what he really is (his draft
//   tag: 💎 Diamond, 💔 Broken diamond, or solid), as if deep-scouted.
// - My Career: a big summer earns a rookie or sophomore the first 3 starts of
//   the season (skip the bench); a bad one costs coach trust.
// - Dynasty: unsigned standouts you can sign at the minimum.
// Summer games use the same fight engine but never touch the season's
// records, stats, fatigue or injuries. Pure rules, no DOM.

import * as R from './dynasty-rules.js';
import * as O from './dynasty-off.js';
import { runMatch } from '../core/combat.js';
import { damageDealt } from './brawl-rules.js';
import { ovr } from '../core/overall.js';

export const GAMES = 3;            // round-robin games a team
export const SQUAD = 5;
export const CUP = 'The Crucible Cup';
export const MVP = 'Rising Star';
export const STAR_STARTS = 3;      // My Career: weeks you start after a big summer
export const STANDOUT_TOP = 0.1;   // the top 10% of summer players are standouts
export const STAR_GRADE = 1.2;     // My Career: a summer averaging near a B (the weekly grade's scale) or the Rising Star = a big summer (about 1 rookie in 6)
export const BAD_GRADE = 0.7;      // My Career: a D-range average = a rough summer (about 1 in 12)

const roster = (L, t) => t.roster.map((pid) => L.players[pid]).filter((p) => p && !p.retired);
// Who goes to Summer League: rookies and second-year cards first, then the
// best unsigned free agent (a summer invite), then the deepest bench.
export function squad(L, t, invites) {
  const ps = roster(L, t).filter((p) => p.injury <= 0);
  const young = ps.filter((p) => p.career <= 2).sort((a, b) => (b.me ? 1 : 0) - (a.me ? 1 : 0) || ovr(b) - ovr(a)); // your My Career fighter always plays
  const out = young.slice(0, SQUAD - 1);
  if (invites.length) { const p = invites.shift(); p.summerInvite = t.i; out.push(p); } // one summer invite a team
  const bench = ps.filter((p) => !out.includes(p)).sort((a, b) => ovr(a) - ovr(b));
  while (out.length < SQUAD && bench.length) out.push(bench.shift());
  while (out.length < SQUAD && invites.length) { const p = invites.shift(); p.summerInvite = t.i; out.push(p); }
  return out.slice(0, SQUAD);
}
export const isOn = (L) => !L.summerOff;
const target = (L) => L.season + 1; // the season this Summer League leads into

// Play it (once per off-season). Returns L.summer.
export function run(L) {
  if (!isOn(L)) return null;
  if (L.summer && L.summer.season === target(L)) return L.summer;
  const seed = (L.seed ^ (target(L) * 2654435761)) >>> 0;
  let s = seed;
  const rand = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const invites = O.faPool(L).filter((p) => p.injury <= 0).sort((a, b) => ovr(b) - ovr(a)).slice(0, 40);
  for (const p of invites) delete p.summerInvite;
  const squads = {};
  for (const t of L.teams) squads[t.i] = squad(L, t, invites).map((p) => p.pid);
  const box = {}; // pid -> { team, gp, w, dmg, ko }
  const fight = (a, b) => {
    const ctx = {};
    const A = squads[a].map((pid) => R.fightCard(L, L.players[pid], ctx));
    const B = squads[b].map((pid) => R.fightCard(L, L.players[pid], ctx));
    const res = runMatch(A, B, { seed: Math.floor(rand() * 2 ** 31) });
    const dmg = damageDealt(res.events, SQUAD, SQUAD);
    const ko = { A: [0, 0, 0, 0, 0], B: [0, 0, 0, 0, 0] }; const act = { A: 0, B: 0 };
    for (const ev of res.events) {
      if (ev.t === 'round-start') { act.A = 0; act.B = 0; } else if (ev.t === 'enter') act[ev.side] = ev.idx;
      else if (ev.t === 'ko') { const by = ev.side === 'A' ? 'B' : 'A'; ko[by][act[by]] += 1; }
    }
    const winner = res.winner === 'A' ? a : b;
    for (const [side, ti] of [['A', a], ['B', b]]) squads[ti].forEach((pid, k) => {
      const x = box[pid] || (box[pid] = { pid, team: ti, gp: 0, w: 0, dmg: 0, ko: 0 });
      x.gp += 1; x.w += winner === ti ? 1 : 0; x.dmg += dmg[side][k] || 0; x.ko += ko[side][k] || 0;
    });
    return { a, b, winner, score: res.score };
  };
  // Three rounds of random pairings.
  const table = Object.fromEntries(L.teams.map((t) => [t.i, { team: t.i, w: 0, l: 0, rd: 0 }]));
  const games = [];
  for (let r = 0; r < GAMES; r++) {
    const order = L.teams.map((t) => t.i).sort(() => rand() - 0.5);
    for (let k = 0; k + 1 < order.length; k += 2) {
      const g = fight(order[k], order[k + 1]); g.round = r + 1; games.push(g);
      const loser = g.winner === g.a ? g.b : g.a;
      table[g.winner].w += 1; table[loser].l += 1;
      table[g.a].rd += g.score[0] - g.score[1]; table[g.b].rd += g.score[1] - g.score[0];
    }
  }
  const standings = Object.values(table).sort((x, y) => y.w - x.w || y.rd - x.rd || rand() - 0.5);
  const [s1, s2, s3, s4] = standings.slice(0, 4).map((x) => x.team);
  const semis = [fight(s1, s4), fight(s2, s3)];
  const final = fight(semis[0].winner, semis[1].winner);
  const champ = final.winner;
  // How each player did against what his Overall says he should do: his share of
  // his squad's damage over his share of its Overall (1 = as expected).
  const squadOf = {}; for (const [ti, pids] of Object.entries(squads)) for (const pid of pids) squadOf[pid] = Number(ti);
  for (const x of Object.values(box)) {
    const mates = squads[x.team].map((pid) => box[pid]).filter(Boolean);
    const dSum = mates.reduce((n, y) => n + y.dmg + y.ko * 2000, 0) || 1;
    const pSum = squads[x.team].reduce((n, pid) => n + ovr(L.players[pid]), 0) || 1;
    x.over = Math.round(((x.dmg + x.ko * 2000) / dSum) / (ovr(L.players[x.pid]) / pSum) * 100) / 100;
    // The weekly grade's yardstick (career-rules grade()): damage against the
    // squad's average, with the same Overall handicap, plus KOs per game.
    const avgD = mates.reduce((n, y) => n + y.dmg, 0) / Math.max(1, mates.length);
    const pw = (pid) => ovr(L.players[pid], R.effPower(L, L.players[pid]));
    const avgPw = squads[x.team].reduce((n, pid) => n + pw(pid), 0) / squads[x.team].length;
    const handicap = Math.min(1.6, Math.max(1, (avgPw / Math.max(1, pw(x.pid))) ** 2));
    x.grade = Math.round(((avgD ? (x.dmg / avgD) * handicap : 1) + (x.ko / Math.max(1, x.gp)) * 0.35) * 100) / 100;
  }
  // The Rising Star: the best summer (damage, KOs and wins), from the champions' side if close.
  const score = (x) => x.dmg / 1000 + x.ko * 4 + x.w * 3 + (x.team === champ ? 4 : 0);
  const lines = Object.values(box).sort((a, b) => score(b) - score(a));
  const mvp = lines[0];
  const nStand = Math.max(5, Math.round(lines.length * STANDOUT_TOP));
  const standouts = lines.slice(0, nStand).map((x) => x.pid);
  // The reveal: every rookie who played gets a deep read.
  const reveals = [];
  for (const x of lines) {
    const p = L.players[x.pid];
    if (p.draftSeason === L.season && (p.scout || 0) < 2) { p.scout = 2; reveals.push({ pid: p.pid, team: p.team, tag: O.scoutTag(p) }); }
  }
  // Small rewards: summer buzz.
  for (const pid of standouts) { const p = L.players[pid]; p.hype = Math.min(100, (p.hype || 50) + 2); }
  for (const pid of squads[champ]) { const p = L.players[pid]; p.hype = Math.min(100, (p.hype || 50) + 2); }
  const m = L.players[mvp.pid]; m.hype = Math.min(100, m.hype + 3); m.aura = Math.min(100, m.aura + 2);
  m.summerMvp = [...(m.summerMvp || []), target(L)];
  L.summer = {
    season: target(L), squads, games, standings: standings.map((x) => ({ ...x })), semis, final, champ,
    mvp: { ...mvp }, lines: lines.slice(0, 40), standouts, reveals,
    invites: Object.values(box).filter((x) => L.players[x.pid].team == null).sort((a, b) => score(b) - score(a)).map((x) => x.pid).slice(0, 6),
    seen: false,
  };
  L.summerHistory = [{ season: target(L), champ, mvp: mvp.pid, mvpTeam: mvp.team }, ...(L.summerHistory || [])].slice(0, 30);
  L.news = L.news || [];
  L.news.unshift({ week: 0, off: true, kind: 'SUMMER', team: champ, trophy: CUP, title: `${L.teams[champ].name} win ${CUP}`, text: `${L.teams[final.winner === final.a ? final.a : final.b].name} beat ${L.teams[final.winner === final.a ? final.b : final.a].name} ${Math.max(...final.score)}–${Math.min(...final.score)} in the Summer League final. ${MVP}: ${m.name}.` });
  L.summer.players = lines.length;
  if (R.hooks.summerDone) { try { R.hooks.summerDone(L, L.summer, lines); } catch (e) { console.error(e); } }
  return L.summer;
}
// A player's summer line, or null.
export const lineOf = (L, pid) => (L.summer?.lines || []).find((x) => x.pid === pid) || null;
export const isStandout = (L, pid) => !!L.summer?.standouts.includes(pid);

// Runs as free agency closes (fa → ready), for Dynasty and My Career alike.
R.hooks.summer = (L) => run(L);
R.hooks.summerStarGrade = STAR_GRADE; R.hooks.summerBadGrade = BAD_GRADE; // read by career-rules.js
// The trophy pictures (art/afl/trophies).
R.TROPHY_ART[CUP] = 'summer-cup';
R.TROPHY_ART[MVP] = 'summer-mvp';
