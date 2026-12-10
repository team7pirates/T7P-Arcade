// Dynasty fun tool 3 (v0.47.0): Legacy. Two new Museum rooms.
//
// Ring of Honor: every team retires the numbers of its greats. AI teams do it
// on their own when a franchise legend retires; you choose for your team in the
// off-season (up to 2 a year). Great careers also get an award named after them.
// Charts: your team's wins by season, titles by team, and a fighter's career
// Power, from what each season records from now on (p.powerLog).

import * as R from './dynasty-rules.js';
import { ovr } from '../core/overall.js';

export const RING_PER_YEAR = 2;  // your picks each off-season
const LOG_MAX = 20;

export function migrate(L) {
  if (!L.honors) L.honors = {};         // team index → [entry]
  if (!L.awardNames) L.awardNames = {}; // award key → { name, pid, season }
  return L;
}

// A stable jersey number for a fighter (shown when it's retired).
export const jersey = (p) => ((p.cid || 0) * 7 + (p.pid || 0) * 3) % 99 + 1;

// ---------- What each season records ----------
R.hooks.seasonRowHonors = (L, row) => {
  migrate(L);
  for (const p of Object.values(L.players)) {
    if (p.team == null || p.retired || p.prospect) continue;
    p.tenure = p.tenure || {};
    p.tenure[p.team] = (p.tenure[p.team] || 0) + 1;
    p.powerLog = [...(p.powerLog || []), { s: L.season, power: p.power, team: p.team }].slice(-LOG_MAX);
    if (row.champion === p.team) { p.titlesWith = p.titlesWith || {}; p.titlesWith[p.team] = (p.titlesWith[p.team] || 0) + 1; }
  }
};

// A career's trophies, from the season rows.
export function honorsOf(L, pid) {
  const out = { gpt: 0, role: 0, roleBy: {}, allAfl: 0, roy: 0 };
  for (const r of L.history || []) {
    if (r.prodigy === pid) out.gpt += 1;
    for (const [role, x] of Object.entries(r.roleAwards || {})) if (x === pid) { out.role += 1; out.roleBy[role] = (out.roleBy[role] || 0) + 1; }
    if ((r.allAfl || []).includes(pid)) out.allAfl += 1;
    if (r.roy === pid) out.roy += 1;
  }
  return out;
}
// The team a fighter gave the most seasons to.
export function homeTeam(p) {
  const t = Object.entries(p.tenure || {}).sort((a, b) => b[1] - a[1])[0];
  return t ? { team: Number(t[0]), seasons: t[1] } : null;
}
export function merit(L, p) {
  const hn = honorsOf(L, p.pid); const home = homeTeam(p);
  const titles = home ? (p.titlesWith?.[home.team] || 0) : 0;
  const peak = Math.max(p.power, ...(p.powerLog || []).map((x) => x.power));
  return hn.gpt * 6 + titles * 4 + hn.role * 3 + hn.allAfl + (peak >= 95 ? 6 : peak >= 90 ? 3 : 0) + (home && home.seasons >= 5 ? 2 : 0);
}
function lineOf(L, p) {
  const hn = honorsOf(L, p.pid); const home = homeTeam(p);
  const titles = home ? (p.titlesWith?.[home.team] || 0) : 0;
  const bits = [];
  if (titles) bits.push(`${titles} Grail${titles > 1 ? 's' : ''}`);
  if (hn.gpt) bits.push(`${hn.gpt} GPT${hn.gpt > 1 ? 's' : ''}`);
  if (hn.role) bits.push(`${hn.role} role award${hn.role > 1 ? 's' : ''}`);
  if (hn.allAfl) bits.push(`${hn.allAfl}× All-AFL`);
  return bits.join(' · ') || 'A franchise great';
}
function entryFor(L, p, ti, by) {
  const home = p.tenure?.[ti] || 0;
  const peak = Math.max(p.power, ...(p.powerLog || []).map((x) => x.power));
  return { pid: p.pid, cid: p.cid, name: p.name, series: p.series, portrait: p.portrait, role: p.role, number: jersey(p), seasons: home, peak, season: L.season, line: lineOf(L, p), by };
}
export const isHonored = (L, ti, pid) => (L.honors?.[ti] || []).some((x) => x.pid === pid);

const news = (L, item) => { L.news = [{ week: L.week, ...item }, ...(L.news || [])].slice(0, 30); };

// ---------- When careers end ----------
R.hooks.afterRetire = (L, retired) => {
  migrate(L);
  L.honorCandidates = [];
  for (const r of retired) {
    const p = L.players[r.pid]; if (!p) continue;
    const home = homeTeam(p); const m = merit(L, p);
    if (home) {
      const isUser = L.user && home.team === L.user.team;
      if (isUser) {
        if (home.seasons >= 3 && m >= 5 && !isHonored(L, home.team, p.pid)) L.honorCandidates.push({ pid: p.pid, team: home.team, merit: m, seasons: home.seasons, line: lineOf(L, p) });
      } else if (home.seasons >= 4 && m >= 10 && !isHonored(L, home.team, p.pid)) {
        (L.honors[home.team] = L.honors[home.team] || []).push(entryFor(L, p, home.team, 'team'));
        news(L, { kind: 'RING OF HONOR', team: home.team, title: `${L.teams[home.team].name} retire No. ${jersey(p)} for ${p.name}`, text: `${home.seasons} seasons with the team. ${lineOf(L, p)}.` });
      }
    }
    // Awards named after the greats (one name per award, first come).
    const hn = honorsOf(L, p.pid);
    if (hn.gpt >= 2 && !L.awardNames.prodigy) {
      L.awardNames.prodigy = { name: p.name, pid: p.pid, season: L.season };
      news(L, { kind: 'AWARDS', team: home?.team ?? 0, title: `The GPT will carry ${p.name}'s name`, text: `${hn.gpt} Generational Player Trophies. From now on the award carries the name ${p.name}.` });
    }
    for (const [role, n] of Object.entries(hn.roleBy)) {
      if (n >= 2 && !L.awardNames[role]) {
        L.awardNames[role] = { name: p.name, pid: p.pid, season: L.season };
        news(L, { kind: 'AWARDS', team: home?.team ?? 0, title: `${R.AWARDS[role]} is now named for ${p.name}`, text: `${n} times the league's best ${role}.` });
      }
    }
  }
  L.honorCandidates.sort((a, b) => b.merit - a.merit);
  L.honorsThisYear = 0;
};

// You retire a number (from the off-season screen).
export function honor(L, pid) {
  migrate(L);
  const p = L.players[pid]; const c = (L.honorCandidates || []).find((x) => x.pid === pid);
  if (!p || !c || (L.honorsThisYear || 0) >= RING_PER_YEAR || isHonored(L, c.team, pid)) return false;
  (L.honors[c.team] = L.honors[c.team] || []).push(entryFor(L, p, c.team, 'you'));
  L.honorsThisYear = (L.honorsThisYear || 0) + 1;
  news(L, { kind: 'RING OF HONOR', team: c.team, title: `${L.teams[c.team].name} retire No. ${jersey(p)} for ${p.name}`, text: `${c.seasons} seasons with the team. ${c.line}.` });
  return true;
}
// "The Vanguard Blade · named for [name]" for a dedicated award.
export const awardTitle = (L, key) => (L.awardNames?.[key] ? `${R.AWARDS[key]} · named for ${L.awardNames[key].name}` : R.AWARDS[key]);

// ---------- Charts ----------
// A team's wins by season (from the season rows' standings).
export function winsBySeason(L, ti) {
  const since = L.teams[ti]?.since || 0; // v0.49.0: a moved team starts a fresh history
  return (L.history || []).filter((r) => r.season >= since).map((r) => { const s = (r.standings || []).find((x) => x.i === ti); return s ? { s: r.season, w: s.w, l: s.l, champ: r.champion === ti, playoffs: (r.field || []).includes(ti) } : null; }).filter(Boolean);
}
export function titlesByTeam(L) {
  const n = {};
  for (const r of L.history || []) { const k = `${r.champion}:${R.eraAt(L.teams[r.champion], r.season)}`; n[k] = (n[k] || 0) + 1; }
  return Object.entries(n).map(([k, c]) => { const [t, e] = k.split(':').map(Number); return { team: t, era: e, n: c }; }).sort((a, b) => b.n - a.n);
}
// Fighters with a career line to chart: your roster, the league's best, and
// everyone in a Ring of Honor or the Pantheon who still has a record.
export function chartable(L) {
  const seen = new Set(); const out = [];
  const add = (p, tag) => { if (p && !seen.has(p.pid) && (p.powerLog || []).length >= 1) { seen.add(p.pid); out.push({ pid: p.pid, name: p.name, tag }); } };
  if (L.user) for (const pid of L.teams[L.user.team].roster) add(L.players[pid], 'Your team');
  Object.values(L.players).filter((p) => p.team != null && !p.retired).sort((a, b) => ovr(b) - ovr(a)).slice(0, 12).forEach((p) => add(p, 'League best'));
  Object.values(L.honors || {}).flat().forEach((x) => add(L.players[x.pid], 'Ring of Honor'));
  return out;
}
