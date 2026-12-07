// Loans (v0.58.0): one league, no minor league. A young card stuck behind a
// stacked roster goes to a team that will start him, plays, grows, and comes
// back. Trimmed from Khalil's design doc (see claude/backlog.md):
// - Half a season (6 weeks) or the rest of the season. Window: Week 1 up to
//   the Week 8 trade deadline.
// - The parent team keeps the cap hit. The borrower must start him.
// - Every team has one loan slot (an 11th card) for a loan in.
// - The parent can recall a card once.
// - Every loan ends before the off-season (before re-signing and the draft).
//
// A loaned card's p.team is the borrower, so the fight sim, lineups, growth
// and awards need no changes. p.loan = { from, to, season, start, until,
// recalled, strikes, base } remembers the rest; the parent keeps the pid in
// t.loansOut. Only the cap (R.payroll), roster spots (O.openSpots), lineups
// (R.aiStarters), trades, waivers and the season's end know about loans.
// Pure rules, no DOM.

import * as R from './dynasty-rules.js';

export const HALF = 6;              // weeks in a half-season loan
export const MAX_IN = 1;            // loan slots per team (cards loaned in)
export const YOUNG = 3;             // cards in their first 3 seasons can be loaned
export const STRIKES = 2;           // a borrower who benches him twice loses him
export const AI_CHANCE = 0.5;       // chance an AI team makes a loan in a given week

const teamOf = (L, i) => L.teams[i];
const playersOf = (L, t) => t.roster.map((pid) => L.players[pid]).filter(Boolean);
export const loanedIn = (L, t) => playersOf(L, t).filter((p) => p.loan && p.loan.to === t.i);
export const loanedOut = (L, t) => (t.loansOut || []).map((pid) => L.players[pid]).filter(Boolean);
export const onLoan = (p) => !!p?.loan;
export const windowOpen = (L) => L.phase === 'season' && L.week <= R.TRADE_DEADLINE;
export const windowWhy = (L) => (L.phase !== 'season' ? 'Loans open in Week 1 of the season.' : `The loan window closed at the Week ${R.TRADE_DEADLINE} deadline.`);
const lastWeek = (start, length) => (length === 'half' ? Math.min(R.WEEKS, start + HALF - 1) : R.WEEKS);

// Who can go out on loan from a team: young, healthy, not a starter, not
// already loaned, not your My Career fighter (he asks for his own loans).
export function loanable(L, t, { allowMe = false } = {}) {
  const five = new Set(R.aiStarters(L, t).map((p) => p.pid));
  return playersOf(L, t).filter((p) => !p.loan && p.career <= YOUNG && p.injury <= 0 && !five.has(p.pid) && (allowMe || !p.me) && !p.retired);
}
// Would this team start him? (it has room for a loan and he beats their weakest at his role, or they have nobody there)
export function wouldStart(L, t, p) {
  const five = R.aiStarters(L, t);
  const same = five.filter((q) => q.role === p.role).sort((a, b) => R.effPower(L, a) - R.effPower(L, b))[0];
  const weakest = five.slice().sort((a, b) => R.effPower(L, a) - R.effPower(L, b))[0];
  const bar = same || weakest;
  return !bar || R.effPower(L, p) >= R.effPower(L, bar) - 3;
}
// Teams that would take him on loan, best fit first (rebuilds love minutes for kids).
export function takers(L, p, { exclude = [] } = {}) {
  // Rebuilding teams always take a kid (they play kids); others only if he'd be in their five anyway.
  return L.teams.filter((t) => t.i !== p.team && !exclude.includes(t.i) && loanedIn(L, t).length < MAX_IN && (t.stage === 'rebuild' || wouldStart(L, t, p)))
    .map((t) => ({ t, fit: (t.stage === 'rebuild' ? 6 : t.stage === 'few' ? 3 : 0) + (t.roster.some((pid) => L.players[pid].role === p.role) ? 0 : 5) }))
    .sort((a, b) => b.fit - a.fit).map((x) => x.t);
}

export function canLoan(L, pid, toTi) {
  const p = L.players[pid]; const to = teamOf(L, toTi);
  if (!p || !to) return { ok: false, why: 'Nobody there.' };
  if (!windowOpen(L)) return { ok: false, why: windowWhy(L) };
  if (p.loan) return { ok: false, why: `${p.name} is already on loan.` };
  if (p.loanedSeason === L.season) return { ok: false, why: `${p.name} already went out on loan this season.` };
  if (p.team === toTi) return { ok: false, why: 'He already plays there.' };
  if (p.career > YOUNG && !p.me) return { ok: false, why: `Only cards in their first ${YOUNG} seasons go out on loan.` };
  if (p.injury > 0) return { ok: false, why: 'Not while he\'s hurt.' };
  if (loanedIn(L, to).length >= MAX_IN) return { ok: false, why: `${to.name} already have a card on loan.` };
  return { ok: true };
}

// Send pid from his team to toTi. length: 'half' | 'full'. nextWeek: made after
// this week's games (the AI does it at the end of a week), so it starts next week.
export function loan(L, pid, toTi, length = 'half', { nextWeek = false } = {}) {
  const chk = canLoan(L, pid, toTi); if (!chk.ok) return chk;
  const p = L.players[pid]; const from = teamOf(L, p.team); const to = teamOf(L, toTi);
  from.roster = from.roster.filter((x) => x !== pid);
  from.loansOut = [...(from.loansOut || []), pid];
  to.roster.push(pid);
  const start = Math.min(R.WEEKS, L.week + (nextWeek ? 1 : 0));
  p.loan = { from: from.i, to: to.i, season: L.season, start, until: lastWeek(start, length), length, recalled: false, strikes: 0,
    base: { gp: p.stats.gp, w: p.stats.w, l: p.stats.l, dmg: p.stats.dmg, ko: p.stats.ko, power: p.power } };
  p.loanedSeason = L.season;
  p.team = to.i;
  L.news.unshift({ week: L.week, kind: 'LOAN', team: to.i, title: `${to.name} take ${p.name} on loan from ${from.name}`,
    text: `${length === 'half' ? `${HALF} weeks (through Week ${p.loan.until})` : 'The rest of the season'}. ${from.name} keep paying him. ${to.name} start him.` });
  return { ok: true, until: p.loan.until };
}

// Bring him home. why: 'done' (the loan ran out), 'recall', 'benched', 'season'.
export function bringBack(L, pid, why = 'done') {
  const p = L.players[pid]; if (!p?.loan) return null;
  const ln = p.loan; const from = teamOf(L, ln.from); const to = teamOf(L, ln.to);
  to.roster = to.roster.filter((x) => x !== pid);
  from.loansOut = (from.loansOut || []).filter((x) => x !== pid);
  if (!from.roster.includes(pid)) from.roster.push(pid);
  p.team = from.i;
  const sameSeason = ln.season === L.season;
  const b = sameSeason ? ln.base : { gp: 0, w: 0, l: 0, dmg: 0, ko: 0, power: ln.base.power };
  const rec = { season: ln.season, from: from.i, to: to.i, length: ln.length, weeks: [ln.start, Math.min(ln.until, L.week)], why,
    gp: p.stats.gp - b.gp, w: p.stats.w - b.w, l: p.stats.l - b.l, dmg: Math.round(p.stats.dmg - b.dmg), ko: p.stats.ko - b.ko, power0: ln.base.power, power1: p.power };
  p.loanLog = [rec, ...(p.loanLog || [])].slice(0, 6);
  p.loan = null;
  const verb = { done: 'is back from his loan at', recall: 'is recalled from', benched: 'comes home early from', season: 'returns from his loan at' }[why] || 'returns from';
  L.news.unshift({ week: L.week, kind: 'LOAN', team: from.i, title: `${p.name} ${verb} ${to.name}`,
    text: `${rec.gp} game${rec.gp === 1 ? '' : 's'}, ${rec.w}-${rec.l}${rec.power1 > rec.power0 ? `, Power ${rec.power0} → ${rec.power1}` : ''}.${why === 'benched' ? ` ${to.name} promised to start him and didn't.` : ''}` });
  if (R.hooks.loanReturned) { try { R.hooks.loanReturned(L, p, rec); } catch (e) { console.error(e); } }
  return rec;
}
// The parent calls him back early (once per loan).
export function recall(L, pid) {
  const p = L.players[pid];
  if (!p?.loan) return { ok: false, why: 'He isn\'t on loan.' };
  if (p.loan.recalled) return { ok: false, why: 'You already used the recall.' };
  if (L.phase !== 'season') return { ok: false, why: 'Loans end on their own after the season.' };
  p.loan.recalled = true;
  return { ok: true, rec: bringBack(L, pid, 'recall') };
}

// ---------- Weekly: returns, broken promises, AI loans ----------
export function weekly(L, games = [], rand = () => R.nextRand(L)) {
  const out = [];
  // Revenge games: a loaned card against the team that loaned him out.
  for (const x of revengeGames(L, games)) {
    if (!x.g.result) continue;
    const played = x.g.result.home.includes(x.p.pid) || x.g.result.away.includes(x.p.pid);
    if (!played) continue;
    const won = x.g.result.winner === x.team; const line = x.g.result.lines?.[x.p.pid] || [0, 0];
    L.news.unshift({ week: L.week, kind: 'REVENGE', team: x.team, title: won ? `${x.p.name} beats the team that loaned him out` : `${teamOf(L, x.parent).name} spoil ${x.p.name}'s revenge game`,
      text: `On loan at ${teamOf(L, x.team).name}, against ${teamOf(L, x.parent).name}: ${Math.round(line[0]).toLocaleString()} damage, ${line[1]} KO.` });
    out.push({ kind: 'revenge', pid: x.p.pid, won });
  }
  const loanees = Object.values(L.players).filter((p) => p.loan);
  for (const p of loanees) {
    const ln = p.loan;
    // The borrower promised to start him. Your Dynasty team benching a healthy loanee is a strike.
    if (L.user && ln.to === L.user.team && !p.me) {
      const g = games.find((x) => x.home === ln.to || x.away === ln.to);
      const played = g?.result && (g.result.home.includes(p.pid) || g.result.away.includes(p.pid));
      if (g && !played && R.available(p)) {
        ln.strikes = (ln.strikes || 0) + 1;
        if (ln.strikes >= STRIKES) { out.push({ kind: 'benched', pid: p.pid, rec: bringBack(L, p.pid, 'benched') }); continue; }
        out.push({ kind: 'strike', pid: p.pid, strikes: ln.strikes });
      }
    }
    if (L.week >= ln.until && ln.until < R.WEEKS) out.push({ kind: 'done', pid: p.pid, rec: bringBack(L, p.pid, 'done') });
  }
  // AI teams loan young bench cards to teams that will start them.
  if (windowOpen(L) && rand() < AI_CHANCE) {
    // Any non-rebuilding team's young bench card with room to grow; one a week at most.
    const kids = L.teams.filter((t) => (!L.user || t.i !== L.user.team) && t.stage !== 'rebuild').flatMap((t) => loanable(L, t)).filter((p) => p.potential - p.power >= 2);
    const kid = kids.length ? kids[Math.floor(rand() * kids.length)] : null;
    const to = kid && takers(L, kid, { exclude: L.user ? [L.user.team] : [] })[0];
    if (to) { const r = loan(L, kid.pid, to.i, rand() < 0.5 ? 'half' : 'full', { nextWeek: true }); if (r.ok) out.push({ kind: 'ai', pid: kid.pid }); }
  }
  return out;
}
// Before the off-season: everyone goes home.
export function endAll(L) {
  return Object.values(L.players).filter((p) => p.loan).map((p) => bringBack(L, p.pid, 'season'));
}
// This week's games where a loaned card meets the team that loaned him out.
export function revengeGames(L, games) {
  const out = [];
  for (const g of games) for (const ti of [g.home, g.away]) {
    const opp = ti === g.home ? g.away : g.home;
    for (const p of playersOf(L, teamOf(L, ti))) if (p.loan && p.loan.from === opp) out.push({ g, p, team: ti, parent: opp });
  }
  return out;
}

// Hooks into the season (dynasty-rules endWeek, dynasty-off startOffseason).
R.hooks.loansWeekly = (L, games, rand) => weekly(L, games, rand);
R.hooks.endLoans = (L) => endAll(L);
R.hooks.revengeGames = (L, games) => revengeGames(L, games);
