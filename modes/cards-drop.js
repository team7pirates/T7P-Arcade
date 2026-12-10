// Trading cards (v0.52.0): what Dynasty and My Career hand to the binder.
//
// At every season's end (dynasty-rules endSeason → hooks.seasonRowCards) the
// league builds a "drop": award cards plus packs, all snapshots taken now.
// The mode collects it into the binder later (collect), and rookie cards
// from that save get checked for upgrades.
// Who gets cards: original roster characters only. Generated newcomers (a
// reused headshot under a new name) and the secret prospects don't; the
// secret prospects only exist as Mythic pulls. Your own My Career fighter
// gets a card every season.

import * as R from './dynasty-rules.js';
import * as CARDS from '../core/cards.js';
import { characters } from '../core/characters.js';
import { ovr } from '../core/overall.js';

const SECRET = new Set([9500, 9501, 9502]);
const AGENT_NAME = { sammy: 'Sammy George', nia: 'Nia Vance', hale: 'Khalil Hale' };
export const cardable = (p) => !!p && !p.me && !p.retired && !SECRET.has(p.cid) && characters.get(p.cid)?.name === p.name;
const pick = (a) => a.splice(Math.floor(Math.random() * a.length), 1)[0];

function teamSnap(t) { return t ? { name: t.name, abbr: t.abbr, c1: t.c1, c2: t.c2, crest: t.crest, badge: t.badge || null, city: t.city || null } : null; }

export function snapshot(L, p, extra = {}) {
  const season = L.season;
  const rc = (p.career || 0) <= 1; // v0.60.0: only a real first season (was also the league's first card season)
  const final = !p.me && p.careerLen && p.career >= p.careerLen;
  const c = {
    id: `${L.cardSrc}|${p.pid}|${season}`, src: L.cardSrc, pid: p.pid, cid: p.cid ?? null, name: p.name, role: p.role, second: p.second || null,
    team: teamSnap(p.team != null ? L.teams[p.team] : null), season, year: p.career || 1,
    power: p.power, aura: p.aura, clutch: p.clutch, chaos: p.chaos, ovr: ovr(p), w: p.stats?.w || 0, l: p.stats?.l || 0, ko: p.stats?.ko || 0, dmg: p.stats?.dmg || 0, gp: p.stats?.gp || 0,
    rc, final: !!final, mode: L.user ? 'Dynasty' : 'My Career', ...extra,
  };
  if (!c.banner) c.banner = c.award ? null : final ? 'FINAL SEASON' : (p.power >= 99 ? '99 CLUB' : null);
  c.rarity = CARDS.rarityFor(c);
  c.line = c.line || lineFor(c);
  return c;
}
function lineFor(c) {
  const dmg = c.dmg >= 1000 ? `${Math.round(c.dmg / 1000)}K damage` : `${c.dmg} damage`;
  if (c.award === 'title') return `Lifted the Celestial Grail. ${c.ko} knockouts, ${dmg}.`;
  if (c.award === 'gpt') return `The Generational Player Trophy: the best in the league. ${c.ko} knockouts.`;
  if (c.award === 'roy') return `Rookie of the Year. ${c.ko} knockouts in year one.`;
  if (c.award === 'role') return `Best ${c.role} in the league. ${dmg}.`;
  if (c.final) return `The last ride: season ${c.year}. ${c.ko} knockouts.`;
  if (c.rc) return `Rookie card. ${c.gp} games, ${c.ko} knockouts.`;
  return `${c.gp} games, ${c.ko} knockouts, ${dmg}.`;
}

function packFrom(L, ownTeam) {
  let all = Object.values(L.players).filter((p) => p.team != null && cardable(p) && (p.stats?.gp || 0) > 0); // players who actually played
  if (all.length < 20) all = Object.values(L.players).filter((p) => p.team != null && cardable(p));
  const own = ownTeam != null ? all.filter((p) => p.team === ownTeam) : [];
  const rest = all.filter((p) => p.team !== ownTeam);
  const out = [];
  for (let k = 0; k < 2 && own.length; k++) out.push(pick(own));
  while (out.length < CARDS.PACK_SIZE && rest.length) out.push(pick(rest));
  return out.map((p) => snapshot(L, p, awardOf(L, p)));
}
// This season's award for a player, if any (from the history row just written).
function awardOf(L, p) {
  const row = curRow || L.history?.[0]; if (!row || row.season !== L.season) return {};
  if (row.prodigy === p.pid) return { award: 'gpt', banner: 'GENERATIONAL PLAYER TROPHY' };
  const champ = L.teams[row.champion];
  if (champ && p.team === champ.i && bestOf(L, champ)?.pid === p.pid) return { award: 'title', banner: 'MVP · CELESTIAL GRAIL' };
  if (row.roy === p.pid) return { award: 'roy', banner: 'ROOKIE OF THE YEAR' };
  const role = Object.entries(row.roleAwards || {}).find(([, pid]) => pid === p.pid);
  if (role) return { award: 'role', banner: R.AWARDS[role[0]].toUpperCase() };
  return {};
}
const bestOf = (L, t) => t.roster.map((pid) => L.players[pid]).filter(Boolean).sort((a, b) => ovr(b) - ovr(a))[0];

// The season's drop (dynasty-rules hook, right after the season's row).
let curRow = null;
R.hooks.seasonRowCards = (L, row) => {
  if (!L.cardSrc) return;
  curRow = row;
  try { buildDrop(L, row); } finally { curRow = null; }
};
function buildDrop(L, row) {
  if (L.cardFirst == null) L.cardFirst = L.season;
  const champ = L.teams[row.champion];
  L.cardRings = L.cardRings || {};
  (champ?.roster || []).forEach((pid) => { L.cardRings[pid] = 1; });
  const drop = { season: L.season, src: L.cardSrc, cards: [], packs: [] };
  if (L.user) {
    // Dynasty: the award winners, then a pack (two from your roster). A title earns a second pack.
    const winners = [row.prodigy, row.roy, ...Object.values(row.roleAwards || {}), champ ? bestOf(L, champ)?.pid : null];
    const seen = new Set();
    for (const pid of winners) { const p = L.players[pid]; if (!p || seen.has(pid) || !cardable(p)) continue; seen.add(pid); drop.cards.push(snapshot(L, p, awardOf(L, p))); }
    drop.packs.push(packFrom(L, L.user.team));
    if (row.champion === L.user.team) drop.packs.push(packFrom(L, L.user.team));
  } else if (L.career) {
    // My Career: your own card, then a pack.
    const p = L.players[L.career.pid];
    if (p && p.team != null) {
      const a = row.champion === p.team ? { award: 'title', banner: 'CELESTIAL GRAIL' } : row.prodigy === p.pid ? { award: 'gpt', banner: 'GENERATIONAL PLAYER TROPHY' }
        : row.roy === p.pid ? { award: 'roy', banner: 'ROOKIE OF THE YEAR' } : Object.entries(row.roleAwards || {}).find(([, pid]) => pid === p.pid) ? { award: 'role', banner: R.AWARDS[p.role].toUpperCase() }
          : (row.allAfl || []).includes(p.pid) ? { award: 'allafl', banner: 'ALL-AFL FIRST TEAM' } : {};
      drop.cards.push(snapshot(L, p, { ...a, self: true, rc: p.career <= 1, agent: AGENT_NAME[L.career.agent || 'nia'] }));
      drop.packs.push(packFrom(L, p.team));
    }
  }
  L.cardDrops = [...(L.cardDrops || []), drop];
}

// v0.49.0 relocations: a "Final Season in ___" team card.
export function teamCard(L, m) {
  if (!L.cardSrc) return;
  const t = L.teams[m.team]; const era = (t.eras || []).at(-1) || {};
  const c = { id: `${L.cardSrc}|team|${R.keyOf(t)}|${m.season}`, src: L.cardSrc, kind: 'team', name: m.from, team: { name: m.from, abbr: era.abbr || t.abbr, c1: era.c1 || t.c1, c2: era.c2 || t.c2, crest: era.crest ?? t.crest, badge: era.badge || null },
    season: m.season, award: 'final-team', banner: `FINAL SEASON IN ${String(m.fromPlace).toUpperCase()}`, line: `The last season in ${m.fromPlace}. Next stop: ${m.city}.`, mode: L.user ? 'Dynasty' : 'My Career' };
  c.rarity = CARDS.rarityFor(c);
  L.cardTeamDrops = [...(L.cardTeamDrops || []), c];
}
R.hooks.afterMove = (L, m) => teamCard(L, m);

// v0.53.0 (My Career story): beat the player who called you out → a "Rival defeated" card of your fighter.
export function rivalCard(L, q, week) {
  if (!L.cardSrc || !L.career) return null;
  const p = L.players[L.career.pid]; if (!p || !q) return null;
  const c = snapshot(L, p, { award: 'rival', banner: 'RIVAL DEFEATED', self: true, rc: false, agent: AGENT_NAME[L.career.agent || 'nia'], line: `Called out by ${q.name}. Answered in Week ${week}, head-to-head, and won.` });
  c.id = `${L.cardSrc}|rival|${L.season}|${q.pid}`; c.rarity = 'Rare';
  L.cardTeamDrops = [...(L.cardTeamDrops || []), c];
  return c;
}

export const pending = (L) => (L.cardDrops || []).reduce((n, d) => n + d.cards.length + d.packs.length * CARDS.PACK_SIZE, 0) + (L.cardTeamDrops || []).length;

// Put everything waiting into the binder. Returns what happened.
export async function collect(L) {
  const b = await CARDS.load();
  const got = []; let packs = 0;
  for (const d of L.cardDrops || []) {
    got.push(...CARDS.addCards(b, d.cards));
    for (const p of d.packs) { CARDS.addPack(b, { season: d.season, src: d.src, mode: L.user ? 'Dynasty' : 'My Career', label: `${L.user ? 'Dynasty' : 'My Career'} · Season ${d.season}`, cards: p }); packs += 1; }
  }
  got.push(...CARDS.addCards(b, L.cardTeamDrops || []));
  L.cardDrops = []; L.cardTeamDrops = [];
  const ups = L.cardSrc ? CARDS.upgradeRookies(b, L.cardSrc, (pid) => {
    const p = L.players[pid]; if (!p) return null;
    return { ovr: ovr(p), gpt: (L.history || []).some((r) => r.prodigy === pid), title: !!L.cardRings?.[pid] };
  }, Math.max(...(L.cardDrops || []).map((d) => d.season), L.season)) : [];
  await CARDS.save(b);
  return { got, packs, ups };
}
