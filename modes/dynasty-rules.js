// DYNASTY rules: the Anime Fighting League (AFL).
// Pure functions, no DOM, so the season can be simulated in Node too
// (see /home/claude/sim/dynasty*.mjs). Screens live in dynasty.js.
//
// Release 1 ("The Season"): league setup with a simulated last season,
// coach quiz, 12-week schedule, weekly lineups with the rival's final swap,
// fatigue + injuries, growth every 3 weeks, Hype (combat) and Aura (media),
// division-winner playoffs, the Zenith Clash, awards and job security.
// Release 2 ("The Off-season") lives in dynasty-off.js.

import { runMatch, rng, beats, ROLES } from '../core/combat.js';
import { ovr } from '../core/overall.js';
import { aiLineup, rivalSwap, damageDealt, shuffle, matchup } from './brawl-rules.js';

export const SAVE_VERSION = 1;
export const SLOTS = 3;
export const ROSTER_SIZE = 10;
export const STARTERS = 5;
export const MAX_PER_SERIES = 3;
export const WEEKS = 12;
export const TRADE_DEADLINE = 8;
// v0.21.0 (Khalil): a hard cap, no soft-cap penalties. Sized so a team can
// carry 3 supermax deals and fill the rest of a 10-card roster. The cap and
// all new contracts grow 5% a season.
export const CAP = 168;            // the season-1 cap (v0.36.0: was 160; room for a second-round pick)
export const CAP_GROWTH = 1.05;
export const MAX_DEAL = 35;        // the most any contract pays a season (season 1)
export const SUPERMAX_SHARE = 0.85; // a deal at 85%+ of the max is a supermax
export const SUPERMAX_LIMIT = 3;
let SCALE = 1; // the league's cap growth so far (1.05 ^ seasons)
export const setCapScale = (league) => { if (league.capScale == null) league.capScale = 1; SCALE = league.capScale; return SCALE; };
export const capScale = () => SCALE;
export const maxDeal = () => Math.round(MAX_DEAL * SCALE * 10) / 10;
export const capNow = () => Math.round(CAP * SCALE * 10) / 10;
export const MAG_EVERY = 3;
export const BOOM_JUMP = 3; // v0.55.0: a Raw talent breakout
export const SCOUT_WEEKLY = 8;   // scouting points a week
export const SCOUT_COST = 6;     // 3/4 of a week's points
// Filled in by dynasty-off.js so the season loop can call off-season pieces
// (AI trades, the draft class) without a circular import.
export const hooks = {};

export const DIVISIONS = ['Origin', 'Elemental', 'Cyber-Martial', 'Mythic'];
export const CONFERENCES = ['Eastern', 'Western'];
// Division trophies (Khalil's art, 2026-11-17): Origin, Elemental, Cyber-Martial, Mythic.
export const DIV_TROPHY = ['The Sentinel Vanguard', 'The Northern Cross', 'The Golden Shore', 'The Sovereign Shield'];
export const ARENA_ART = [2001, 2002, 2003, 2004];

// [abbr, name, primary, secondary, arena]; 8 per division, in division order.
export const TEAMS = [
  ['T7P', 'Team 7 Pirates', '#15131A', '#D4AF37', 'The Black Flag Colosseum'],
  ['SPC', 'Shinobi Pirate Ciphers', '#0F8C8C', '#C0C6CC', 'The Cipher Dome'],
  ['KBP', "Kobi's Prodigies", '#5B2A86', '#D4AF37', 'Generational Arena'],
  ['JNX', 'Jinx Assassins', '#0B0B0E', '#9B4DFF', 'The Silent Keep'],
  ['AST', 'Astral Knights', '#12234D', '#F2F4FA', 'Starlight Pavilion'],
  ['CRV', 'Crimson Vanguard', '#B3122E', '#4A4F57', 'Vanguard Fortress'],
  ['MCH', 'Mecha Titans', '#6E7378', '#FF7A1A', 'The Titanium Foundry'],
  ['SPB', 'Spectral Blades', '#E8ECF0', '#121214', 'The Ethereal Ring'],
  ['OBS', 'Obsidian Dragons', '#0E0E10', '#12A150', 'The Obsidian Crater'],
  ['AZR', 'Azure Sorcerers', '#1E7FD6', '#C0C6CC', 'Mana Pool Pavilion'],
  ['STM', 'Storm Syndicate', '#2E2A6E', '#FFD92E', 'The Eye of the Storm'],
  ['LUN', 'Lunar Phantoms', '#5C6670', '#EEF1F4', 'Crescent Moon Arena'],
  ['SOL', 'Solar Flares', '#FF8A1E', '#C2182B', 'The Solar Core'],
  ['IRO', 'Iron Alchemists', '#9E3B22', '#8A9199', 'The Crucible'],
  ['VOD', 'Void Walkers', '#3D1466', '#050507', 'Event Horizon Center'],
  ['CRY', 'Crystal Guardians', '#8ED8F0', '#F2B8C6', 'The Prism'],
  ['NEO', 'Neon Ronin', '#FF2E93', '#18E0FF', 'Neon City Circuit'],
  ['CYB', 'Cybernetic Samurai', '#3A3F45', '#2BD55A', 'The Silicon Dojo'],
  ['APX', 'Apex Brawlers', '#B71C2A', '#B58A3C', 'The Apex Ring'],
  ['GRV', 'Gravity Monks', '#8A4FC4', '#A86B32', 'The Floating Temple'],
  ['CHR', 'Chrome Shinobi', '#C7CCD1', '#FFD21F', 'The Chrome Citadel'],
  ['ROG', 'Rogue Mechas', '#4A4F55', '#4CE36A', 'The Scrapyard'],
  ['QNT', 'Quantum Fighters', '#1F4FA8', '#FFFFFF', 'Atom Smash Arena'],
  ['STL', 'Steel Lotus', '#4A7FA8', '#FF6FA8', 'The Metallic Garden'],
  ['CEL', 'Celestial Kitsune', '#F4F1EA', '#C2182B', 'The Nine-Tailed Shrine'],
  ['ABY', 'Abyssal Leviathans', '#0D3A6B', '#6ED6A8', 'Deep Sea Dome'],
  ['SOV', 'Sovereign Griffons', '#D4AF37', '#FFFFFF', 'Sovereign Peak'],
  ['VIP', 'Venom Vipers', '#3FBF3F', '#0E0E0E', "The Viper's Nest"],
  ['VAL', 'Valkyrie Legion', '#4AB3F0', '#C9CED3', 'The Sky Hall'],
  ['CHM', 'Chimera Coalition', '#A8733A', '#2E6B34', 'The Beast Pen'],
  ['ONI', 'Oni Warlords', '#B3121E', '#3A3A3D', 'The Demon Gate'],
  ['BEH', 'Dire Behemoths', '#6B4A2E', '#EDE6D6', 'Behemoth Crater'],
];

export const RIVALRIES = [
  ['T7P', 'SPC', "The Pirate's Bounty"],
  ['KBP', 'JNX', 'The Silent Dagger'],
  ['CEL', 'ONI', 'The Blood Moon Mask'],
  ['NEO', 'CYB', 'The Silicon Katana'],
  ['SOL', 'LUN', 'The Eclipse Relic'],
  ['OBS', 'CRY', 'The Shattered Prism'],
];

export const AWARDS = {
  prodigy: 'The Generational Player Trophy',
  Striker: 'The Vanguard Blade', Tank: 'The Obsidian Shield', Speedster: 'The Phantom Step Award',
  Mystic: 'The Aether Eye', Tactician: 'The Cipher Scroll',
  coach: "The Grandmaster's Cloak", awakening: 'The Awakening Award', phoenix: 'The Phoenix Rebirth Trophy',
};

// Trophy art in art/afl/trophies/<file>.webp. Missing ones (division trophies, coach award) fall back to the crest.
export const TROPHY_ART = {
  "The Pirate's Bounty": 'pirates-bounty', 'The Silent Dagger': 'silent-dagger', 'The Blood Moon Mask': 'blood-moon',
  'The Silicon Katana': 'silicon-katana', 'The Eclipse Relic': 'eclipse-relic', 'The Shattered Prism': 'shattered-prism',
  'The Celestial Grail': 'grail', 'The Generational Prodigy Player': 'prodigy', 'The Generational Player Trophy': 'prodigy', 'The Generational Prodigy Award': 'prodigy',
  'The Vanguard Blade': 'vanguard', 'The Obsidian Shield': 'obsidian', 'The Phantom Step Award': 'phantom',
  'The Aether Eye': 'aether', 'The Cipher Scroll': 'cipher',
  "The Grandmaster's Cloak": 'cloak', 'The Awakening Award': 'awakening', 'The Phoenix Rebirth Trophy': 'phoenix',
  'The Sentinel Vanguard': 'div-east', 'The Northern Cross': 'div-north', 'The Golden Shore': 'div-west', 'The Sovereign Shield': 'div-south',
};
export const trophyFile = (name) => (TROPHY_ART[name] ? `art/afl/trophies/${TROPHY_ART[name]}.webp` : null);

// Rookie coach names: any culture for any team (Khalil's rule for newcomers).
const FIRST = ['Haku', 'Marcus', 'Ren', 'Elena', 'Kenji', 'Darius', 'Aiko', 'Viktor', 'Sora', 'Imani', 'Tobias', 'Mei', 'Rafael', 'Yuki', 'Andre', 'Lena',
  'Kaito', 'Nadia', 'Felix', 'Hana', 'Omar', 'Rin', 'Silas', 'Zara', 'Kofi', 'Ingrid', 'Takumi', 'Bianca', 'Leon', 'Saya', 'Dmitri', 'Amara', 'Jonah', 'Noor'];
const LAST = ['Ardent', 'Kurogane', 'Vance', 'Hoshino', 'Mercer', 'Okafor', 'Senju', 'Castellano', 'Tachibana', 'Holt', 'Varga', 'Nakamura', 'Reyes', 'Kirishima',
  'Brandt', 'Sato', 'Delacroix', 'Mbeki', 'Fujiwara', 'Lindqvist', 'Haddad', 'Arata', 'Novak', 'Kaneda', 'Osei', 'Takeda', 'Moreau', 'Ishikawa', 'Quinn', 'Aizawa'];

// ---------- The coach quiz (5 questions) ----------
export const QUIZ = [
  { key: 'origin', q: 'Where did you come from?', options: [
    { id: 'street', label: 'The streets', bio: 'Street fighter' },
    { id: 'academy', label: 'A fighting academy', bio: 'Academy graduate' },
    { id: 'royal', label: 'A royal bloodline', bio: 'Royal bloodline' },
    { id: 'wasteland', label: 'The wastelands', bio: 'Wasteland survivor' },
  ] },
  { key: 'style', q: 'How do you coach?', options: [
    { id: 'attack', label: 'All-out attack', bio: 'All-out attack', perk: 'Strikers and Speedsters +1 Power' },
    { id: 'defense', label: 'Defense first', bio: 'Defense first', perk: 'Tanks +1 Power, and your cards wear down 10% slower' },
    { id: 'mind', label: 'Mind games', bio: 'Mind games', perk: 'Rival coaches only get their final swap half the time' },
  ] },
  { key: 'career', q: 'What did you do before coaching?', options: [
    { id: 'champion', label: 'Underground champion', bio: 'Underground champion', perk: 'Your roster starts with +8 Hype' },
    { id: 'medic', label: 'Team medic', bio: 'Team medic', perk: 'Injuries heal a week faster' },
    { id: 'scout', label: 'Scout', bio: 'Scout', perk: '+2 scouting points a week (used when the draft arrives)' },
    { id: 'analyst', label: 'Film analyst', bio: 'Film analyst', perk: 'Game Plans show one extra key' },
  ] },
  { key: 'anime', q: 'What is your favorite anime?', series: true },
  { key: 'chasing', q: 'What are you chasing?', options: [
    { id: 'rings', label: 'Rings', bio: 'Rings' },
    { id: 'money', label: 'Money', bio: 'Money' },
    { id: 'legacy', label: 'Legacy', bio: 'Legacy' },
  ] },
];

// ---------- Money ----------
// Cap hit per season from Power, nudged by Hype (low-key cards ignore Hype).
// v0.63.0: contracts are priced on Overall. Drafted and created cards run a
// little lower on Aura and Clutch than the original roster, so a league's
// average Overall sits about 1.5 under its Power after a few seasons; the
// shift keeps total payroll where it was (10-season sims, 3 leagues).
export const PAY_OVR_SHIFT = 1;
export const payOvr = (p) => ovr(p) + PAY_OVR_SHIFT;
export function payFor(power, hype = 50, lowKey = false) {
  // v0.22.0: a flatter, higher curve (Khalil wanted higher salaries): Power 70 ≈ 6.7,
  // 80 ≈ 16, 90 ≈ 31, 94+ = the 35 max.
  const base = 0.0047 * Math.max(0, power - 48) ** 2.35;
  const mood = lowKey ? 1 : 1 + Math.max(-0.2, Math.min(0.2, (hype - 50) / 250));
  return Math.max(1, Math.min(maxDeal(), Math.round(base * mood * SCALE * 10) / 10));
}
export const isSupermax = (per) => per >= maxDeal() * SUPERMAX_SHARE;
export const capHit = (p) => (p.contract && p.contract.left > 0 ? Math.round((p.contract.total / p.contract.years) * 10) / 10 : 0);
// v0.58.0: a loaned card's cap hit stays with the team that loaned him out (team.loansOut).
export const payroll = (league, team) => Math.round((team.roster.reduce((n, pid) => { const p = league.players[pid]; return n + (p.loan && p.loan.to === team.i ? 0 : capHit(p)); }, 0)
  + (team.loansOut || []).reduce((n, pid) => n + capHit(league.players[pid]), 0) + (team.dead || 0)) * 10) / 10;
// This season's cap (the same for every team; it grows each season).
export const capOf = () => capNow();
export const supermaxCount = (league, team, skip = []) => team.roster.filter((pid) => !skip.includes(pid) && isSupermax(capHit(league.players[pid]))).length;

// ---------- Setup ----------
const DEV = [1, 2, 3]; // Normal, Star, Superstar growth speed

function makePlayer(c, rand, pid) {
  const iron = rand() < 0.05;
  const careerLen = iron ? 9 + Math.floor(rand() * 2) : 4 + Math.floor(rand() * 3);
  const career = 1 + Math.floor(rand() * careerLen);        // where they are in it right now
  const dev = rand() < 0.62 ? 0 : rand() < 0.75 ? 1 : 2;
  const room = career <= 2 ? 3 + Math.floor(rand() * 7) : career <= 4 ? Math.floor(rand() * 4) : 0;
  return {
    pid, cid: c.id, name: c.name, series: c.series, franchise: c.franchise, portrait: !!c.portrait,
    role: c.mainRole, second: c.secondRole || null,
    power: c.powerLevel, potential: Math.min(99, c.powerLevel + room),
    aura: c.aura ?? 50, clutch: c.clutch ?? 50, chaos: c.chaos ?? 50,
    dev, iron, career, careerLen,
    lowKey: rand() < 0.25,
    hype: 50, fatigue: 0, injury: 0, mileage: career * 8,
    team: null, contract: null, growth: 0,
    stats: blankStats(), lastStats: null,
  };
}
const blankStats = () => ({ gp: 0, dmg: 0, ko: 0, sp: 0, w: 0, l: 0 });

// Build all 32 rosters with a snake draft: every team covers all five roles,
// no more than 3 from one series, and each AI GM drafts with its own skill,
// so the league has contenders and rebuilds from day one.
function buildRosters(league, rand) {
  const pool = Object.values(league.players).sort((a, b) => ovr(b) - ovr(a));
  const order = shuffle(league.teams.map((_, i) => i), rand);
  const skill = league.teams.map(() => rand() * 10);           // bigger = sloppier picks
  // The first three rounds go strictly in order, so stars bunch up on some
  // teams (contenders) and others start thin (rebuilds).
  for (let round = 0; round < ROSTER_SIZE; round++) {
    const seq = round < 3 ? order : (round % 2 ? order : order.slice().reverse());
    for (const ti of seq) {
      const team = league.teams[ti];
      const mine = team.roster.map((pid) => league.players[pid]);
      const roles = new Set(mine.map((p) => p.role));
      const series = {};
      mine.forEach((p) => { series[p.series] = (series[p.series] || 0) + 1; });
      const needRole = round < 5 ? ROLES.filter((r) => !roles.has(r)) : null;
      let best = null; let bestV = -Infinity;
      for (const p of pool) {
        if (p.team != null) continue;
        if ((series[p.series] || 0) >= MAX_PER_SERIES) continue;
        let v = ovr(p) - rand() * skill[ti];
        if (needRole && needRole.length && !needRole.includes(p.role)) v -= 30;
        if (v > bestV) { bestV = v; best = p; }
        if (bestV > ovr(p) + 1) break;
      }
      best.team = ti;
      team.roster.push(best.pid);
    }
  }
}

function signAll(league, rand) {
  for (const p of Object.values(league.players)) {
    if (p.team == null) continue;
    const years = 1 + Math.floor(rand() * 4);
    p.contract = { total: Math.round(payFor(payOvr(p), p.hype, p.lowKey) * years * 10) / 10, years, left: years };
  }
  // These deals were signed in past seasons, for less: every team starts at
  // 84–97% of the cap, so the cap matters from day one.
  for (const t of league.teams) {
    const pay = t.roster.reduce((n, pid) => n + capHit(league.players[pid]), 0);
    const target = CAP * (0.84 + rand() * 0.13);
    if (pay <= target) continue;
    const k = target / pay;
    for (const pid of t.roster) { const c = league.players[pid].contract; c.total = Math.round(c.total * k * 10) / 10; }
  }
}

// Round robin for one division (circle method): 7 rounds of 4 games.
function roundRobin(ids) {
  const a = ids.slice();
  const rounds = [];
  for (let r = 0; r < a.length - 1; r++) {
    const games = [];
    for (let i = 0; i < a.length / 2; i++) games.push(r % 2 ? [a[i], a[a.length - 1 - i]] : [a[a.length - 1 - i], a[i]]);
    rounds.push(games);
    a.splice(1, 0, a.pop());
  }
  return rounds;
}

// 12 weeks: 7 division weeks + 5 weeks against other divisions.
export function makeSchedule(rand, teams = null) {
  // v0.49.0: divisions come from each team's div (realignment can move teams).
  const div = (d) => (teams ? teams.filter((t) => t.div === d).map((t) => t.i) : [0, 1, 2, 3, 4, 5, 6, 7].map((i) => d * 8 + i));
  const divRounds = [0, 1, 2, 3].map((d) => roundRobin(shuffle(div(d), rand)));
  const weeks = [];
  for (let r = 0; r < 7; r++) weeks.push(divRounds.flatMap((rr) => rr[r]));
  const pairings = [[[0, 1], [2, 3]], [[0, 2], [1, 3]], [[0, 3], [1, 2]], [[0, 1], [2, 3]], [[0, 2], [1, 3]]];
  pairings.forEach((pair, k) => {
    const games = [];
    for (const [d1, d2] of pair) {
      const a = shuffle(div(d1), rand); const b = shuffle(div(d2), rand);
      a.forEach((t, i) => games.push(k % 2 ? [t, b[(i + k) % 8]] : [b[(i + k) % 8], t]));
    }
    weeks.push(games);
  });
  // Mix cross-division weeks in among division weeks.
  const order = [0, 1, 7, 2, 3, 8, 4, 9, 5, 10, 6, 11];
  return order.map((i) => weeks[i].map(([home, away]) => ({ home, away, result: null })));
}

function pickName(rand, used) {
  for (let k = 0; k < 200; k++) {
    const n = `${FIRST[Math.floor(rand() * FIRST.length)]} ${LAST[Math.floor(rand() * LAST.length)]}`;
    if (!used.has(n)) { used.add(n); return n; }
  }
  return `Coach ${used.size + 1}`;
}

export function newLeague(chars, seed = Date.now()) {
  const rand = rng(seed);
  SCALE = 1;
  const league = {
    capScale: 1,
    v: SAVE_VERSION, seed, rngState: seed ^ 0x5bd1e995, season: 0, week: 1, phase: 'season',
    teams: TEAMS.map(([abbr, name, c1, c2, arena], i) => ({
      i, abbr, name, c1, c2, arena, div: Math.floor(i / 8), crest: 1001 + i, roster: [], lineup: null,
      w: 0, l: 0, rw: 0, rl: 0, streak: 0, last: [], stage: 'few', expect: null, coachName: '',
      prevRank: null, rank: null, titles: 0, hype: 50,
    })),
    players: {}, nextPid: 1, schedule: [], news: [], history: [], user: null, playoffs: null, lastWeekScores: [],
    pantheon: [], headshots: [], trades: [], careersFixed: true,
  };
  const used = new Set();
  league.teams.forEach((t) => { t.coachName = pickName(rand, used); });
  for (const c of chars) {
    if (!c.powerLevel || c.retired) continue;
    const p = makePlayer(c, rand, league.nextPid++);
    league.players[p.pid] = p;
  }
  buildRosters(league, rand);
  signAll(league, rand);
  league.teams.forEach((t) => { t.stage = stageOf(league, t); });
  league.schedule = makeSchedule(rand);
  return league;
}

// A seeded random stream that survives save/load.
export function nextRand(league) {
  const r = rng(league.rngState)();
  league.rngState = (league.rngState + 0x9E3779B9 + Math.floor(r * 1e9)) >>> 0;
  return r;
}
const randOf = (league) => () => nextRand(league);

// ---------- Team strength and stage ----------
// v0.49.0: a team's permanent key (its first abbreviation). Rivalry trophies
// follow the franchise through rebrands and moves.
export const keyOf = (t) => t.key || t.abbr;
export const byKey = (league, k) => league.teams.findIndex((t) => keyOf(t) === k);
export const rival = (league, ti) => {
  const abbr = keyOf(league.teams[ti]);
  const r = RIVALRIES.find((x) => x[0] === abbr || x[1] === abbr);
  if (r) return { team: byKey(league, r[0] === abbr ? r[1] : r[0]), trophy: r[2] };
  return null;
};
export const isRivalry = (a, b, league) => { const ka = keyOf(league.teams[a]); const kb = keyOf(league.teams[b]); return RIVALRIES.find((r) => (r[0] === ka && r[1] === kb) || (r[1] === ka && r[0] === kb)) || null; };

// ---------- v0.49.0: team identity (crests, eras) ----------
// A custom crest is drawn as SVG from {shape, icon, c1, c2}.
export const CREST_SHAPES = {
  shield: 'M50 6 L88 18 L84 60 Q78 84 50 96 Q22 84 16 60 L12 18 Z',
  circle: 'M50 6 A44 44 0 1 1 49.9 6 Z',
  diamond: 'M50 4 L94 50 L50 96 L6 50 Z',
  hex: 'M50 4 L90 27 L90 73 L50 96 L10 73 L10 27 Z',
  star: 'M50 4 L62 36 L96 38 L70 60 L79 94 L50 75 L21 94 L30 60 L4 38 L38 36 Z',
  banner: 'M14 6 H86 V80 L50 96 L14 80 Z',
};
export const CREST_ICONS = ['⚔️', '🔥', '⚡', '🐉', '🌊', '🌙', '☀️', '💀', '🦅', '🐺', '🦁', '🐍', '👑', '⭐', '🌀', '❄️', '🗡️', '🛡️', '🏴‍☠️', '🦊', '🤖', '🌸', '⛰️', '👁️'];
export function badgeSvg(b) {
  const d = CREST_SHAPES[b.shape] || CREST_SHAPES.shield;
  const esc = (x) => String(x).replace(/[<>&"]/g, '');
  const txt = b.text ? `<text x="50" y="84" text-anchor="middle" font-family="Arial Black,Arial,sans-serif" font-weight="900" font-size="15" fill="${esc(b.c2)}">${esc(b.text).slice(0, 4)}</text>` : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="${d}" fill="${esc(b.c1)}" stroke="${esc(b.c2)}" stroke-width="5" stroke-linejoin="round"/><text x="50" y="${b.text ? 58 : 64}" text-anchor="middle" font-size="${b.text ? 36 : 42}">${esc(b.icon || '')}</text>${txt}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
export const crestSrc = (t) => (t && t.badge ? badgeSvg(t.badge) : `art/afl/crests/${t?.crest ?? 1001}.webp`);
// Eras: a move starts a new history; the old one stays with the old city.
export const IDENTITY = ['name', 'abbr', 'arena', 'c1', 'c2', 'crest', 'badge', 'city'];
export function eraAt(t, season) {
  const eras = t.eras || [];
  for (let k = 0; k < eras.length; k++) if (season <= eras[k].to) return k;
  return eras.length;
}
export function identity(t, era) {
  const e = (t.eras || [])[era];
  return e ? { ...t, ...e, era, old: true } : { ...t, era: (t.eras || []).length };
}
export const eraLabel = (x) => (x && x.old ? `${x.city || x.arena}, seasons ${x.from}–${x.to}` : '');
export const teamAt = (league, ti, season) => { const t = league.teams[ti]; return t ? identity(t, eraAt(t, season)) : t; };
// v0.45.0: rivalry heat (0-100) for every pair of teams, built up by close
// games, upsets, playoff meetings and trades (modes/dynasty-rivalry.js).
// The six trophy rivalries never drop below CLASSIC_FLOOR.
export const HOT = 60;       // a rivalry from here: Rivalry Week stakes
export const BLAZING = 85;   // bad blood: bigger Hype swings
export const CLASSIC_FLOOR = 50;
export const heatKey = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);
export function heatOf(league, a, b) {
  const h = league.heat?.[heatKey(a, b)] || 0;
  return isRivalry(a, b, league) ? Math.max(CLASSIC_FLOOR, h) : h;
}
// Is this a rivalry game (a trophy rivalry, or a pair that's heated up)?
export const isBigRivalry = (a, b, league) => !!isRivalry(a, b, league) || heatOf(league, a, b) >= HOT;

// Chance the home team wins (home edge built in).
export function winChance(league, home, away) {
  const d = strength(league, league.teams[home]) - strength(league, league.teams[away]) + 0.8;
  return 1 / (1 + Math.exp(-d / 3.2));
}
export function strength(league, team) {
  const ps = team.roster.map((pid) => league.players[pid]).sort((a, b) => ovr(b) - ovr(a));
  const top = ps.slice(0, 5).reduce((n, p) => n + ovr(p), 0) / 5;
  const depth = ps.slice(5).reduce((n, p) => n + ovr(p), 0) / Math.max(1, ps.length - 5);
  return top * 0.8 + depth * 0.2;
}
export function stageOf(league, team) {
  const ranked = league.teams.slice().sort((a, b) => strength(league, b) - strength(league, a));
  const r = ranked.indexOf(team);
  return r < 8 ? 'contender' : r < 20 ? 'few' : 'rebuild';
}
export const STAGE_LABEL = { contender: 'Contender', few: 'A few pieces away', rebuild: 'Rebuild' };
export const EXPECT_LABEL = { contender: 'Make the playoffs', few: 'Win 7 or more', rebuild: 'Win more than last season' };

// ---------- Effective Power for a match ----------
export function effPower(league, p, ctx = {}) {
  let pw = p.power - Math.floor(Math.max(0, p.fatigue - 30) / 10);
  const u = league.user;
  if (u && p.team === u.team) {
    if (u.quiz.anime && p.series === u.quiz.anime) pw += 1;
    if (u.quiz.style === 'attack' && (p.role === 'Striker' || p.role === 'Speedster')) pw += 1;
    if (u.quiz.style === 'defense' && p.role === 'Tank') pw += 1;
  }
  return pw;
}
export function fightCard(league, p, ctx = {}) {
  const big = ctx.big && p.hype >= 80 ? 1 : 0;
  const card = {
    id: p.cid, pid: p.pid, name: p.name, powerLevel: Math.min(99, effPower(league, p, ctx) + phoneBoost(league, p, 'power') + boost(league, p, 'power')), mainRole: p.role, secondRole: p.second,
    aura: Math.min(100, p.aura + boost(league, p, 'aura') + phoneBoost(league, p, 'aura')), clutch: Math.min(100, p.clutch + big * 8 + phoneBoost(league, p, 'clutch')), chaos: Math.min(100, p.chaos + boost(league, p, 'chaos') + phoneBoost(league, p, 'chaos')), franchise: p.franchise, portrait: p.portrait,
  };
  // v0.62.0: Berry shop: the film room (+2 Clutch) and an assistant coach (+1 Power, all season).
  const u = league.user;
  if (u && p.team === u.team) {
    if (u.facilities?.film) card.clutch = Math.min(100, card.clutch + 2);
    if (u.assistant?.season === league.season) card.powerLevel = Math.min(99, card.powerLevel + 1);
  }
  if (ctx.crowdMeter) card.startMeter = Math.min(100, (card.startMeter || 0) + ctx.crowdMeter);
  if (ctx.roadPower) card.powerLevel = Math.max(1, card.powerLevel - ctx.roadPower);
  const out = ctx.style ? applyStyle(card, ctx.style, ctx.counter) : card;
  // A head start past ~15 meter flips when specials land (one attack sooner),
  // which swings fights far more than it looks: crowd + Tempo stay under it.
  if (out.startMeter) out.startMeter = Math.min(MAX_START_METER, out.startMeter);
  return out;
}
export const MAX_START_METER = 14;

// ---------- v0.46.0: team styles (Dynasty fun tool 2, Game plans) ----------
// Each team picks a style for every game. Every style trades something away;
// each one counters another (aggressive > tempo > defensive > aggressive), and
// the team that counters gets COUNTER_POWER on every card.
export const STYLES = {
  balanced: { label: 'Balanced', icon: '⚖️', short: 'No tricks. Nothing to counter.', mods: {} },
  aggressive: { label: 'Aggressive', icon: '🔥', short: 'Specials hit harder and charge faster. Cards are a little easier to KO.', mods: { spMult: 1.1, meterMult: 1.05, hpMult: 0.985 } },
  defensive: { label: 'Defensive', icon: '🛡️', short: 'A little more health and a last stand when low. Specials charge slower.', mods: { hpMult: 1.005, lastStand: 0.03, meterMult: 0.95 } },
  tempo: { label: 'Tempo', icon: '⚡', short: 'Every card starts with a head start on its special meter. Specials hit a bit softer.', mods: { startMeter: 10, spMult: 0.97 } },
};
export const STYLE_IDS = Object.keys(STYLES);
export const COUNTERS = { aggressive: 'tempo', tempo: 'defensive', defensive: 'aggressive' }; // key beats value
export const counterOf = (style) => Object.keys(COUNTERS).find((k) => COUNTERS[k] === style) || null; // what beats it
export const COUNTER_POWER = 2;
export const beatsStyle = (a, b) => COUNTERS[a] === b;
function applyStyle(card, style, counter) {
  const m = STYLES[style]?.mods || {};
  if (m.spMult) card.spMult = (card.spMult || 1) * m.spMult;
  if (m.meterMult) card.meterMult = (card.meterMult || 1) * m.meterMult;
  if (m.hpMult) card.hpMult = (card.hpMult || 1) * m.hpMult;
  if (m.lastStand) card.lastStand = (card.lastStand || 0) + m.lastStand;
  if (m.startMeter) card.startMeter = Math.min(100, (card.startMeter || 0) + m.startMeter);
  if (counter) card.powerLevel = Math.min(99, card.powerLevel + COUNTER_POWER);
  card.style = style;
  return card;
}
// Each AI coach leans toward the style that suits their roster.
export function styleLean(league, t) {
  if (t.styleLean && t.styleLean.season === league.season) return t.styleLean.style;
  const roles = (t.roster || []).map((pid) => league.players[pid]?.role);
  const n = (r) => roles.filter((x) => x === r).length;
  const score = { aggressive: n('Striker') * 2 + n('Mystic'), defensive: n('Tank') * 2 + n('Tactician'), tempo: n('Speedster') * 2 + n('Mystic') };
  const style = Object.entries(score).sort((a, b) => b[1] - a[1])[0][0];
  t.styleLean = { season: league.season, style };
  return style;
}
const styleKey = (league) => `${league.season}-${league.phase}-${league.phase === 'playoffs' ? roundOf(league.playoffs || {}) : league.week}`;
// The AI's call for this game: usually its lean, sometimes something else, and
// a coach who's seen you run the same style 3 games straight may counter it.
export function aiStyle(league, ti) {
  const k = styleKey(league);
  if (!league.styleCalls || league.styleCalls.k !== k) league.styleCalls = { k, map: {} };
  const map = league.styleCalls.map;
  if (map[ti]) return map[ti];
  const t = league.teams[ti]; const rand = randOf(league);
  const lean = styleLean(league, t);
  let pick;
  const u = league.user; const userLog = u ? (league.teams[u.team].styleLog || []).slice(-3) : [];
  const facesUser = u && opponentOf(league, ti) === u.team;
  if (facesUser && userLog.length === 3 && userLog.every((x) => x === userLog[0]) && userLog[0] !== 'balanced' && rand() < 0.35) pick = counterOf(userLog[0]);
  else {
    const r = rand();
    pick = r < 0.55 ? lean : r < 0.7 ? 'balanced' : STYLE_IDS.filter((x) => x !== lean && x !== 'balanced')[r < 0.85 ? 0 : 1];
  }
  map[ti] = pick;
  return pick;
}
function opponentOf(league, ti) {
  if (league.phase === 'playoffs') {
    const po = league.playoffs || {}; const all = [...(po.playin || []), ...(po.quarters || []), ...(po.semis || []), ...(po.final ? [po.final] : [])];
    const g = all.find((x) => !x.result && (x.home === ti || x.away === ti));
    return g ? (g.home === ti ? g.away : g.home) : null;
  }
  const g = (league.schedule[league.week - 1] || []).find((x) => x.home === ti || x.away === ti);
  return g ? (g.home === ti ? g.away : g.home) : null;
}
export const styleOf = (league, ti) => (league.user && ti === league.user.team ? (league.user.style || 'balanced') : aiStyle(league, ti));
// The fight-card context for one side of a game: big-game flag, style, counter.
export function sideCtx(league, game, ti, big) {
  const mine = styleOf(league, ti); const other = styleOf(league, ti === game.home ? game.away : game.home);
  const edge = homeEdge(league, game);
  const home = ti === game.home;
  return { big, style: mine, counter: beatsStyle(mine, other), crowdMeter: home ? edge.meter : 0, roadPower: home ? 0 : edge.visitorsPower };
}

// ---------- v0.48.0: arena conditions (Dynasty fun tool 4) ----------
// The Toughest Places to Play: a top 10 for each season, ranked from how teams
// did at home (and in the playoffs) the season before. The crowd gives home
// cards a head start on their special meter; the top 3 also cost visitors 1 Power. One arena sits at
// altitude: visitors lose 1 Power there and leave with extra fatigue.
export const ALTITUDE_ARENA = 'Sovereign Peak';
export const TOUGH_TIERS = [{ upTo: 3, meter: 10, visitors: 1 }, { upTo: 6, meter: 10, visitors: 0 }, { upTo: 10, meter: 6, visitors: 0 }];
export const ALTITUDE_POWER = 1;
export const ALTITUDE_FATIGUE = 5;
export const atAltitude = (league, ti) => league.teams[ti]?.arena === ALTITUDE_ARENA;
export function toughRank(league, ti) {
  const tp = league.toughest;
  if (!tp || tp.season !== league.season) return null;
  const x = tp.list.find((y) => y.team === ti);
  return x ? x.rank : null;
}
export function homeEdge(league, game) {
  const rank = toughRank(league, game.home);
  const tier = rank ? TOUGH_TIERS.find((t) => rank <= t.upTo) : null;
  const alt = atAltitude(league, game.home);
  return { rank, meter: tier ? tier.meter : 0, visitorsPower: (tier ? tier.visitors : 0) + (alt ? ALTITUDE_POWER : 0), altitude: alt };
}
// A team's recent calls, for the scouting report.
export function styleBook(league, ti) {
  const log = league.teams[ti].styleLog || [];
  const counts = Object.fromEntries(STYLE_IDS.map((s) => [s, log.filter((x) => x === s).length]));
  return { log, counts, lean: styleLean(league, league.teams[ti]) };
}
// The OSM spotlight quote: +5 Aura or +2 Power for the user's roster for 3 weeks
// (saves from before v0.43.0 may still hold a +5 Chaos quote).
function boost(league, p, stat) {
  const b = league.user?.boost;
  if (!b || b.stat !== stat || b.season !== league.season || p.team !== league.user.team) return 0;
  const wk = league.phase === 'playoffs' ? WEEKS + 1 : league.week;
  return wk >= b.from && wk <= b.to ? (stat === 'power' ? 2 : 5) : 0;
}

// v0.18.0: the phone (team texts, a rival coach's reply, a good date) adds a
// little to the user's roster for the next game only. Capped at +5 a stat.
export const PHONE_BOOST_MAX = 5;
export const gameWeek = (league) => (league.phase === 'playoffs' ? WEEKS + 1 + Math.max(0, ROUNDS.findIndex(([k]) => k === roundOf(league.playoffs || {}))) : league.week);
export function phoneBoostNow(league) {
  const b = league.user?.phoneBoost;
  if (!b || b.season !== league.season || b.week !== gameWeek(league)) return null;
  return b;
}
function phoneBoost(league, p, stat) {
  if (!league.user || p.team !== league.user.team) return 0;
  const b = phoneBoostNow(league);
  return b ? Math.min(PHONE_BOOST_MAX, b[stat] || 0) : 0;
}

// v0.33.0: a card in the Time Chamber can't play either.
export const available = (p) => p.injury <= 0 && !(p.chamber && p.chamber.team === p.team);

// AI picks its five: one of each role if it can, skipping the worn down.
export function aiStarters(league, team) {
  const ps = team.roster.map((pid) => league.players[pid]).filter(available);
  // v0.42.0: a top-7 pick starts in his rookie season (the same rule My Career uses).
  const topRookie = (p) => p.career === 1 && p.draftPick != null && p.draftPick <= 7 && p.draftSeason === league.season - 1;
  // v0.58.0: a card on loan here was promised a start.
  const score = (p) => ovr(p, effPower(league, p)) - (p.fatigue > 60 ? 6 : 0) + (topRookie(p) ? 25 : 0) + (p.loan && p.loan.to === team.i ? 40 : 0);
  const chosen = [];
  for (const r of ROLES) {
    const best = ps.filter((p) => p.role === r && !chosen.includes(p)).sort((a, b) => score(b) - score(a))[0];
    if (best) chosen.push(best);
  }
  ps.filter((p) => !chosen.includes(p)).sort((a, b) => score(b) - score(a)).forEach((p) => { if (chosen.length < STARTERS) chosen.push(p); });
  // Swap a role filler for a much stronger card when the gap is big.
  const rest = ps.filter((p) => !chosen.includes(p)).sort((a, b) => score(b) - score(a));
  for (const extra of rest) {
    const weakest = chosen.slice().sort((a, b) => score(a) - score(b))[0];
    if (score(extra) > score(weakest) + 8) chosen[chosen.indexOf(weakest)] = extra;
  }
  return chosen.slice(0, STARTERS);
}

export function aiOrder(league, team, rand) {
  const cards = aiStarters(league, team);
  const asCards = cards.map((p) => ({ ...p, mainRole: p.role, powerLevel: effPower(league, p) }));
  return aiLineup(asCards, rand).map((c) => c.pid);
}

// The rival's final swap against the user's locked lineup.
export function rivalAnswer(league, theirPids, myPids, rand) {
  const toCard = (pid) => { const p = league.players[pid]; return { pid, mainRole: p.role, powerLevel: effPower(league, p), aura: p.aura, clutch: p.clutch, chaos: p.chaos }; };
  if (league.user?.quiz.style === 'mind' && rand() < 0.5) return { lineup: theirPids, swapped: null, mind: true };
  const r = rivalSwap(theirPids.map(toCard), myPids.map(toCard));
  return { lineup: r.lineup.map((c) => c.pid), swapped: r.swapped };
}

// ---------- Playing a game ----------
// lineups: { home: [pid×5], away: [pid×5] }. Returns the result object and
// applies stats, fatigue, Hype and injuries.
export function playGame(league, game, lineups, { seed, events: givenEvents, result: given } = {}) {
  const rand = randOf(league);
  const big = isBigRivalry(game.home, game.away, league) || league.phase === 'playoffs';
  const blazing = heatOf(league, game.home, game.away) >= BLAZING;
  const ctxH = sideCtx(league, game, game.home, big); const ctxA = sideCtx(league, game, game.away, big);
  const A = lineups.home.map((pid) => fightCard(league, league.players[pid], ctxH));
  const B = lineups.away.map((pid) => fightCard(league, league.players[pid], ctxA));
  // v0.46.0: remember each side's style call (scouting reports read this).
  for (const [ti, c] of [[game.home, ctxH], [game.away, ctxA]]) { const t = league.teams[ti]; t.styleLog = [...(t.styleLog || []), c.style].slice(-12); }
  game.styles = { home: ctxH.style, away: ctxA.style };
  const odds = winChance(league, game.home, game.away);
  const rk = [league.teams[game.home].rank || 33, league.teams[game.away].rank || 33];
  const res = given || runMatch(A, B, { seed: seed ?? Math.floor(rand() * 2 ** 31) });
  const events = givenEvents || res.events;
  // Damage dealt by each side per round, and who took each round.
  const rdmg = []; const rwin = [];
  for (const ev of events) {
    if (ev.t === 'round-start') rdmg.push([0, 0]);
    else if (ev.t === 'damage' && rdmg.length) rdmg[rdmg.length - 1][ev.side === 'B' ? 0 : 1] += ev.dmg || 0;
    else if (ev.t === 'round-end') rwin.push(ev.winner === 'A' ? 0 : 1);
  }
  const dmg = damageDealt(events, 5, 5);
  const ko = { A: [0, 0, 0, 0, 0], B: [0, 0, 0, 0, 0] };
  const sp = { A: [0, 0, 0, 0, 0], B: [0, 0, 0, 0, 0] };
  const active = { A: 0, B: 0 };
  for (const ev of events) {
    if (ev.t === 'round-start') { active.A = 0; active.B = 0; }
    else if (ev.t === 'enter') active[ev.side] = ev.idx;
    else if (ev.t === 'ko') { const by = ev.side === 'A' ? 'B' : 'A'; ko[by][active[by]] += 1; }
    else if (ev.t === 'attack' && ev.special) sp[ev.side][active[ev.side]] += 1;
  }
  const homeWon = res.winner === 'A';
  const sides = [['A', game.home, lineups.home, homeWon], ['B', game.away, lineups.away, !homeWon]];
  const u = league.user;
  for (const [s, ti, pids, won] of sides) {
    const team = league.teams[ti];
    pids.forEach((pid, i) => {
      const p = league.players[pid];
      p.stats.gp += 1; p.stats.dmg += Math.round(dmg[s][i]); p.stats.ko += ko[s][i]; p.stats.sp += sp[s][i];
      p.stats[won ? 'w' : 'l'] += 1;
      let wear = 16 * (p.role === 'Tank' ? 0.7 : p.role === 'Speedster' ? 1.3 : 1);
      if (u && ti === u.team && u.quiz.style === 'defense') wear *= 0.9;
      if (ti === game.away && atAltitude(league, game.home)) wear += ALTITUDE_FATIGUE; // v0.48.0: thin air
      p.fatigue = Math.min(100, p.fatigue + wear);
      p.mileage += 1;
      // Hype comes from combat.
      let dh = won ? 2 : -2;
      dh += Math.min(3, ko[s][i]);
      if (big) dh += won ? 2 : 0;
      if (blazing) dh += won ? 1 : -1; // v0.45.0: bad blood cuts both ways
      if (league.phase === 'playoffs') dh += won ? 2 : 0;
      p.hype = clamp(p.hype + dh, 0, 100);
      if (p.fatigue > 70 && rand() < 0.22) {
        p.injury = 1 + Math.floor(rand() * 3) - (u && ti === u.team && u.quiz.career === 'medic' ? 1 : 0);
        if (p.injury <= 0) p.injury = 1;
        p.hype = clamp(p.hype - 3, 0, 100);
        p.injuredNow = true;
      }
    });
    // Bench loses a little Hype.
    team.roster.filter((pid) => !pids.includes(pid)).forEach((pid) => { const p = league.players[pid]; p.hype = clamp(p.hype - 1, 0, 100); });
    if (league.phase === 'season') {
      if (won) { team.w += 1; team.streak = team.streak > 0 ? team.streak + 1 : 1; } else { team.l += 1; team.streak = team.streak < 0 ? team.streak - 1 : -1; }
      team.rw += s === 'A' ? res.score[0] : res.score[1];
      team.rl += s === 'A' ? res.score[1] : res.score[0];
      team.last.push(won ? 'W' : 'L');
    }
  }
  const mvpSide = homeWon ? 'A' : 'B';
  const mvpIdx = dmg[mvpSide].indexOf(Math.max(...dmg[mvpSide]));
  const lines = {};
  for (const [s, , pids] of sides) pids.forEach((pid, i) => { lines[pid] = [Math.round(dmg[s][i]), ko[s][i], sp[s][i]]; });
  game.result = {
    winner: homeWon ? game.home : game.away, score: res.score,
    home: lineups.home, away: lineups.away,
    mvp: (homeWon ? lineups.home : lineups.away)[mvpIdx],
    odds: Math.round(odds * 1000) / 1000, rk, rounds: rdmg.map((r) => r.map(Math.round)), rwin, lines,
  };
  // Head-to-head book (series record, last meeting, streak).
  const key = game.home < game.away ? `${game.home}-${game.away}` : `${game.away}-${game.home}`;
  league.h2h = league.h2h || {};
  const hh = league.h2h[key] || (league.h2h[key] = { w: {}, last: null, streak: null });
  const win = game.result.winner;
  hh.w[win] = (hh.w[win] || 0) + 1;
  hh.last = { season: league.season, week: league.week, winner: win, score: [Math.max(...res.score), Math.min(...res.score)] };
  hh.streak = hh.streak && hh.streak.team === win ? { team: win, n: hh.streak.n + 1 } : { team: win, n: 1 };
  return game.result;
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Simulate every game this week except the user's (if index given).
export function simWeek(league, skipUser = true) {
  const rand = randOf(league);
  const games = league.schedule[league.week - 1];
  for (const g of games) {
    if (g.result) continue;
    if (skipUser && league.user && (g.home === league.user.team || g.away === league.user.team)) continue;
    playGame(league, g, { home: aiOrder(league, league.teams[g.home], rand), away: aiOrder(league, league.teams[g.away], rand) });
  }
}

export const userGame = (league, week = league.week) => league.schedule[week - 1]?.find((g) => g.home === league.user.team || g.away === league.user.team);

// ---------- End of week ----------
export function endWeek(league) {
  const rand = randOf(league);
  const games = league.schedule[league.week - 1];
  league.lastWeekScores = games.map((g) => ({ home: g.home, away: g.away, winner: g.result.winner, score: g.result.score }));
  // Who got hurt this week (kept for the news and the weekly recap).
  league.hurtWeek = { season: league.season, week: league.week, pids: Object.values(league.players).filter((p) => p.injuredNow && p.team != null).map((p) => p.pid) };
  // Recovery, injuries, training focus.
  const focus = league.user?.focus || 'rest';
  for (const p of Object.values(league.players)) {
    if (p.team == null) continue;
    const played = games.some((g) => g.result.home.includes(p.pid) || g.result.away.includes(p.pid));
    let rec = played ? 8 : 25;
    if (league.user && p.team === league.user.team && focus === 'rest') rec += 8;
    p.fatigue = Math.max(0, p.fatigue - rec);
    if (p.injury > 0 && !p.injuredNow) { p.injury -= 1; if (p.injury === 0) p.fatigue = Math.min(p.fatigue, 30); }
    // v0.62.0: the medical room (Berry shop) heals your cards faster: an extra week off half the time.
    if (p.injury > 0 && !p.injuredNow && league.user?.facilities?.medical && p.team === league.user.team && rand() < 0.5) { p.injury -= 1; if (p.injury === 0) p.fatigue = Math.min(p.fatigue, 30); }
    p.injuredNow = false;
  }
  league.news = weekNews(league, games).concat(league.news).slice(0, 30);
  if (league.user) league.user.scoutPts = (league.user.scoutPts || 0) + SCOUT_WEEKLY;
  if (league.week <= TRADE_DEADLINE && hooks.aiTrade) hooks.aiTrade(league, rand);
  // Growth and Aura every 3 weeks.
  if (league.week % MAG_EVERY === 0) growthTick(league, rand);
  // v0.33.0: the Time Chamber trains (before waivers, so its injuries count).
  if (hooks.chamber) hooks.chamber(league, rand);
  // v0.31.0: waiver claims, then make sure the user can field 5.
  if (hooks.waivers) hooks.waivers(league, rand);
  if (hooks.afterWeekRivalry) hooks.afterWeekRivalry(league, games);
  if (hooks.afterWeek) hooks.afterWeek(league, games);
  if (hooks.afterWeekWeekly) hooks.afterWeekWeekly(league, games);
  rankPower(league);
  // v0.58.0: loans (dynasty-loans.js): returns, broken promises, AI loans.
  if (hooks.loansWeekly) { try { league.loanEvents = hooks.loansWeekly(league, games, rand); } catch (e) { console.error(e); } }
  // v0.57.0: the league feed (league-feed.js), before the issue so Feed Watch sees this week.
  if (hooks.afterWeekFeed) { try { hooks.afterWeekFeed(league, games); } catch (e) { console.error(e); } }
  if (league.week % MAG_EVERY === 0 && hooks.issue) hooks.issue(league);
  league.week += 1;
  if (league.week > WEEKS) startPlayoffs(league);
  if (hooks.afterWeekPhone) hooks.afterWeekPhone(league, games);
}

// v0.21.0 (Khalil): skill points. Growth turns into skill points every card
// banks. Points only go into Power up to the card's max (its potential, never
// past 99). Past the max they wait, unspent, until a Star or Superstar
// upgrade raises the max. On your team you spend them yourself (or turn on
// Auto); AI teams always spend.
export const manualPoints = (league, p) => !!league.user && p.team === league.user.team && !league.user.autoSpend;
export const maxOf = (p) => Math.min(99, Math.max(p.power, p.potential));
// v0.36.0: stars take longer. Each +1 Power above 90 costs 2 skill points.
export const STAR_LINE = 90;
export const pointCost = (power) => (power >= STAR_LINE ? 2 : 1);
// How many Power a card can gain right now, and the points that costs.
function affordable(p, limit = Infinity) {
  let pw = p.power; let left = p.sp || 0; let gain = 0; let cost = 0;
  while (gain < limit && pw < maxOf(p) && left >= pointCost(pw)) { left -= pointCost(pw); cost += pointCost(pw); pw += 1; gain += 1; }
  return { gain, cost };
}
// Skill points that can go in now (not the Power they buy).
export const usablePoints = (p) => affordable(p).cost;
export const powerGainNow = (p) => affordable(p).gain;
// Spend up to n Power worth of points. Returns the Power gained.
export function spendPoints(p, n = Infinity) {
  const { gain, cost } = affordable(p, n);
  p.power += gain; p.sp = (p.sp || 0) - cost;
  return gain;
}
export function teamPoints(league, team) {
  return team.roster.reduce((n, pid) => n + usablePoints(league.players[pid]), 0);
}
// v0.36.0: Train this week. Once a game week, the user's team trains: a
// stat (Power, Aura or Clutch) goes up +1 for 3 random healthy cards. Power
// stays under each card's max; a card already at its max gets +1 Aura instead.
export const TRAIN_STATS = ['power', 'aura', 'clutch'];
export const TRAIN_CARDS = 3;
export const trainCards = (league) => TRAIN_CARDS + (league.user?.facilities?.gym ? 1 : 0); // v0.62.0: the Berry shop gym adds a card
export const trainKey = (league) => `${league.season}:${gameWeek(league)}`;
export const canTrain = (league) => !!league.user && (league.phase === 'season' || league.phase === 'playoffs') && league.user.trained !== trainKey(league);
// v0.60.0: you can pick the stat and the cards ({ stat, pids }); anything
// left out is filled at random, as before.
export const trainPool = (league) => league.teams[league.user.team].roster.map((pid) => league.players[pid]).filter(available);
export function trainWeek(league, rand = Math.random, choice = {}) {
  if (!canTrain(league)) return null;
  const pool = trainPool(league);
  const stat = TRAIN_STATS.includes(choice.stat) ? choice.stat : TRAIN_STATS[Math.floor(rand() * TRAIN_STATS.length)];
  const picked = [];
  for (const pid of choice.pids || []) { const k = pool.findIndex((p) => p.pid === pid); if (k >= 0 && picked.length < trainCards(league)) picked.push(pool.splice(k, 1)[0]); }
  while (picked.length < trainCards(league) && pool.length) picked.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
  const out = picked.map((p) => {
    let st = stat;
    if (st === 'power' && p.power >= maxOf(p)) st = 'aura';
    if (st === 'power') p.power += 1; else p[st] = Math.min(100, (p[st] || 0) + 1);
    return { pid: p.pid, name: p.name, stat: st };
  });
  league.user.trained = trainKey(league);
  league.user.lastTrain = { key: league.user.trained, stat, out };
  return { stat, out };
}
export function spendAll(league, team) {
  let n = 0; for (const pid of team.roster) n += spendPoints(league.players[pid]);
  return n;
}

function growthTick(league, rand) {
  const ps = Object.values(league.players).filter((p) => p.team != null);
  // Performance since the last tick.
  const perf = (p) => {
    const prev = p.lastStats || blankStats();
    return (p.stats.dmg - prev.dmg) / 1000 + (p.stats.ko - prev.ko) * 4 + (p.stats.w - prev.w) * 3;
  };
  const scored = ps.map((p) => ({ p, s: perf(p) })).sort((a, b) => b.s - a.s);
  const top = new Set(scored.slice(0, 40).map((x) => x.p.pid));
  const focus = league.user?.focus;
  for (const { p } of scored) {
    // v0.55.0: a created My Career fighter (p.pace) keeps climbing through
    // season 7 and his growth is scaled by his background's pace.
    const curve = p.pace ? (p.career <= 2 ? 1 : p.career <= 7 ? 0.5 : -0.55) : p.career <= 2 ? 1 : p.career <= 5 ? 0.35 : -0.55;
    let g = curve > 0 ? curve * DEV[p.dev] * (0.5 + rand()) : curve * (p.iron ? 0.4 : 1) * (0.6 + rand() * 0.8) * (1 + p.mileage / 200);
    if (top.has(p.pid) && g > -0.5) g += 1;
    if (p.pace && g > 0) g *= p.pace;
    if (league.user && p.team === league.user.team && focus === 'power') g += 0.5;
    p.growth += g;
    // Growth always banks points, even past the max; they wait for an upgrade.
    while (p.growth >= 1) { p.sp = Math.min(60, (p.sp || 0) + 1); p.growth -= 1; }
    if (!manualPoints(league, p)) spendPoints(p);
    if (p.growth >= 1) p.growth = 0.99;
    while (p.growth <= -1) { p.power = Math.max(30, p.power - 1); p.growth += 1; }
    if (league.user && p.team === league.user.team && focus === 'clutch' && rand() < 0.5) p.clutch = Math.min(100, p.clutch + 1);
    p.lastStats = { ...p.stats };
  }
  // Aura comes from being seen: OSM picks five Players of the Month (one per role).
  const potm = [];
  for (const r of ROLES) {
    const best = scored.find((x) => x.p.role === r);
    if (best) { best.p.aura = Math.min(100, best.p.aura + 4); potm.push(best.p.pid); }
  }
  // The award race top 4 also gain Aura.
  awardRace(league).slice(0, 4).forEach(({ p }) => { p.aura = Math.min(100, p.aura + 2); });
  league.potm = { week: league.week, pids: potm };
  league.news.unshift({ week: league.week, kind: 'OSM', trophy: null, team: league.players[potm[0]]?.team ?? 0, title: 'OSM names its Players of the Month',
    text: potm.map((pid) => league.players[pid].name).join(', ') + '.' });
}

// The Generational Player Trophy race: damage, KOs and wins, weighted.
export function awardRace(league) {
  return Object.values(league.players).filter((p) => p.team != null && p.stats.gp > 0)
    .map((p) => {
      const t = league.teams[p.team];
      const s = p.stats.dmg / 1000 + p.stats.ko * 3 + p.stats.w * 2 + (t.w - t.l) * 1.5 + p.hype / 10;
      return { p, s };
    }).sort((a, b) => b.s - a.s);
}
export function oddsFor(i, s, top) {
  const gap = Math.max(0, top - s);
  return '+' + Math.round((250 + i * 120 + gap * 40) / 10) * 10;
}

export function standings(league) {
  return league.teams.slice().sort((a, b) => (b.w - a.w) || ((b.rw - b.rl) - (a.rw - a.rl)) || (strength(league, b) - strength(league, a)));
}
export function divisionTable(league, d) {
  return standings(league).filter((t) => t.div === d);
}

export function rankPower(league) {
  const score = (t) => (t.w - t.l) * 6 + (t.rw - t.rl) * 1.5 + strength(league, t) * 0.8 + t.streak * 0.8;
  const ranked = league.teams.slice().sort((a, b) => score(b) - score(a));
  ranked.forEach((t, i) => { t.prevRank = t.rank; t.rank = i + 1; });
}

function weekNews(league, games) {
  const out = [];
  const wk = league.week;
  for (const g of games) {
    const r = g.result; const win = league.teams[r.winner]; const lose = league.teams[r.winner === g.home ? g.away : g.home];
    const riv = isRivalry(g.home, g.away, league);
    if (riv) out.push({ week: wk, kind: 'RIVALRY', team: win.i, trophy: riv[2], title: `${win.name} take ${riv[2]}`, text: `${win.name} beat ${lose.name} ${Math.max(...r.score)}–${Math.min(...r.score)}. ${league.players[r.mvp].name} led the way.` });
    else if (lose.rank && win.rank && win.rank - lose.rank >= 10) out.push({ week: wk, kind: 'UPSET', team: win.i, title: `${win.name} stun No. ${lose.rank} ${lose.name}`, text: `${league.players[r.mvp].name} carried the night as ${win.name} won ${Math.max(...r.score)}–${Math.min(...r.score)}.` });
  }
  const streaker = league.teams.slice().sort((a, b) => b.streak - a.streak)[0];
  if (streaker.streak >= 4) out.push({ week: wk, kind: 'STREAK', team: streaker.i, title: `${streaker.name} win ${streaker.streak} straight`, text: 'The longest run in the AFL right now.' });
  for (const p of Object.values(league.players)) {
    if (league.hurtWeek?.pids.includes(p.pid) && p.team != null && p.injury > 0) out.push({ week: wk, kind: 'INJURY', team: p.team, title: `${p.name} hurt`, text: `${league.teams[p.team].name} will be without their ${p.role} for ${Math.max(1, p.injury)} week${Math.max(1, p.injury) > 1 ? 's' : ''}.` });
  }
  return out.slice(0, 6);
}

// ---------- Playoffs (v0.23.0: 10 teams, NFL/NBA mix) ----------
// Seeds 1-4: the division winners. Seeds 5-6: the two best other records.
// Play-in (one game, loser goes home): 7 vs 10 and 8 vs 9; the winners are
// seeds 7 and 8. Then quarterfinals (1v8, 2v7, 3v6, 4v5), semifinals and the
// Zenith Clash. A magazine comes out for the play-in and before the Clash.
export const PLAYOFF_TEAMS = 10;
export const ROUNDS = [['playin', 'PLAY-IN'], ['quarters', 'QUARTERFINAL'], ['semis', 'SEMIFINAL'], ['final', 'THE ZENITH CLASH']];
const game = (home, away) => ({ home, away, result: null });
const winnerOf = (g) => g.result.winner;
const loserOf = (g) => (g.result.winner === g.home ? g.away : g.home);
// v0.36.0: the seeding on its own, so the hub can show "if the season ended
// today" before the playoffs start.
export function seedsNow(league) {
  const byRecord = (a, b) => (b.w - a.w) || ((b.rw - b.rl) - (a.rw - a.rl)) || (strength(league, b) - strength(league, a));
  const winners = [0, 1, 2, 3].map((d) => divisionTable(league, d)[0]).sort(byRecord);
  const rest = standings(league).filter((t) => !winners.includes(t)).slice(0, PLAYOFF_TEAMS - 4);
  return [...winners, ...rest].map((t) => t.i);
}
export const seedTag = (k) => (k < 4 ? 'Division winner · bye' : k < 6 ? 'Bye' : 'Play-in');
export function startPlayoffs(league) {
  league.phase = 'playoffs';
  const seeds = seedsNow(league);
  league.playoffs = {
    seeds, round: 'playin',
    playin: [game(seeds[6], seeds[9]), game(seeds[7], seeds[8])],
    quarters: null, semis: null, final: null, champion: null,
  };
  if (hooks.playoffIssue) hooks.playoffIssue(league, 'playin');
}
// Older saves (4-team playoffs) carry on with semis and the final only.
export const roundOf = (po) => po.round || (po.final ? 'final' : 'semis');
export const roundLabel = (po, g) => {
  for (const [k, label] of ROUNDS) { const list = k === 'final' ? [po.final] : po[k]; if (list && list.includes(g)) return label; }
  return 'PLAYOFFS';
};
export const roundGames = (po, k = roundOf(po)) => (k === 'final' ? (po.final ? [po.final] : []) : po[k] || []);
export function playoffGameForUser(league, u = league.user?.team) {
  const po = league.playoffs;
  if (!po || po.champion != null) return null;
  return roundGames(po).find((g) => !g.result && (g.home === u || g.away === u)) || null;
}
// Is the user still alive in the playoffs?
export function userAlive(league, u = league.user?.team) {
  const po = league.playoffs;
  if (!po || po.champion != null || u == null) return false;
  if (!po.seeds.includes(u)) return false;
  for (const [k] of ROUNDS) for (const g of roundGames(po, k)) if (g.result && loserOf(g) === u) return false;
  return true;
}
function advance(league) {
  const po = league.playoffs; const k = roundOf(po);
  const games = roundGames(po, k);
  if (!games.length || games.some((g) => !g.result)) return false;
  if (k === 'playin') {
    const b = [...po.seeds.slice(0, 6), winnerOf(po.playin[0]), winnerOf(po.playin[1])];
    po.bracket = b;
    po.quarters = [game(b[0], b[7]), game(b[1], b[6]), game(b[2], b[5]), game(b[3], b[4])];
    po.round = 'quarters';
  } else if (k === 'quarters') {
    const q = po.quarters.map(winnerOf);
    const seedOf = (t) => po.bracket.indexOf(t);
    const pair = (a, c) => (seedOf(a) <= seedOf(c) ? game(a, c) : game(c, a));
    po.semis = [pair(q[0], q[3]), pair(q[1], q[2])];
    po.round = 'semis';
  } else if (k === 'semis') {
    po.final = game(winnerOf(po.semis[0]), winnerOf(po.semis[1]));
    po.round = 'final';
    if (hooks.playoffIssue) hooks.playoffIssue(league, 'clash');
  } else if (k === 'final') {
    po.champion = winnerOf(po.final);
    po.round = 'done';
  }
  return true;
}
export function simPlayoffs(league, untilUser = true, u = league.user?.team) {
  const rand = randOf(league); const po = league.playoffs;
  for (let guard = 0; guard < 10 && po.champion == null; guard++) {
    for (const g of roundGames(po)) {
      if (g.result) continue;
      if (untilUser && (g.home === u || g.away === u)) return;
      playGame(league, g, { home: aiOrder(league, league.teams[g.home], rand), away: aiOrder(league, league.teams[g.away], rand) });
    }
    if (!advance(league)) break;
  }
}
// Teams knocked out, round by round (for the draft order): [playin, quarters, semis].
export function playoffLosers(po) {
  return { playin: (po.playin || []).filter((g) => g.result).map(loserOf), quarters: (po.quarters || []).filter((g) => g.result).map(loserOf), semis: (po.semis || []).filter((g) => g.result).map(loserOf) };
}

// ---------- End of season ----------
export function endSeason(league) {
  const po = league.playoffs;
  const champ = league.teams[po.champion];
  champ.titles += 1;
  const race = awardRace(league);
  const roleAward = {}; const roleAwardTeams = {};
  for (const r of ROLES) {
    const best = race.find((x) => x.p.role === r);
    if (best) { roleAward[r] = best.p.pid; roleAwardTeams[r] = best.p.team; best.p.aura = Math.min(100, best.p.aura + 5); }
  }
  race[0].p.aura = Math.min(100, race[0].p.aura + 8);
  const final = po.final.result;
  const row = {
    season: league.season, champion: champ.i, coach: champ.coachName,
    runnerUp: po.final.home === champ.i ? po.final.away : po.final.home,
    score: [Math.max(...final.score), Math.min(...final.score)],
    record: `${champ.w}-${champ.l}`,
    prodigy: race[0].p.pid, prodigyName: race[0].p.name, prodigyTeam: race[0].p.team,
    divisions: po.seeds.slice(0, 4).sort((a, b) => league.teams[a].div - league.teams[b].div),
    field: po.seeds.slice(),
    roleAwards: roleAward, roleAwardTeams,
    allAfl: race.slice(0, 5).map((x) => x.p.pid), // v0.39.0: the season's top five
    standings: standings(league).map((t) => ({ i: t.i, w: t.w, l: t.l })),
  };
  // Specialty awards (when we know where the season started).
  const active = Object.values(league.players).filter((p) => p.team != null && p.stats.gp > 0);
  const wake = active.filter((p) => p.startPower != null && p.career <= 3).sort((a, b) => (b.power - b.startPower) - (a.power - a.startPower))[0];
  if (wake && wake.power > wake.startPower) { row.awakening = wake.pid; wake.aura = Math.min(100, wake.aura + 3); }
  const phoenix = active.filter((p) => p.startHype != null && p.startHype < 45).sort((a, b) => (b.hype - b.startHype) - (a.hype - a.startHype))[0];
  if (phoenix && phoenix.hype > phoenix.startHype + 5) { row.phoenix = phoenix.pid; phoenix.aura = Math.min(100, phoenix.aura + 3); }
  // v0.36.0: Rookie of the Year (first-season cards who played at least half
  // the games). The winner moves up a dev trait (Normal → Star → Superstar);
  // a Superstar rookie gets +2 Power instead.
  const half = (t) => Math.max(1, Math.ceil((t.w + t.l) / 2));
  // v0.42.0: Rookie of the Year is about the rookie's own production (damage,
  // knockouts, specials), with team wins counting only a little: the best
  // rookies usually go to the worst teams.
  const rookieScore = (p) => ((p.stats.dmg / 1000 + p.stats.ko * 3 + p.stats.sp * 1.5) / Math.max(1, p.stats.gp)) * WEEKS + p.stats.w * 1.5;
  const roy = race.filter((x) => x.p.career === 1 && (x.p.draftSeason != null || x.p.undrafted) && x.p.stats.gp >= half(league.teams[x.p.team]))
    .sort((a, b) => rookieScore(b.p) - rookieScore(a.p))[0];
  if (roy) {
    const p = roy.p; row.roy = p.pid; row.royTeam = p.team;
    if (p.dev < 2) { p.dev += 1; row.royGift = 'dev'; } else { p.potential = Math.min(99, Math.max(p.potential, p.power) + 2); p.power = Math.min(99, p.power + 2); row.royGift = 'power'; }
    p.aura = Math.min(100, p.aura + 3);
  }
  // v0.36.0: breakout jumps. A card in seasons 1–3 who played 75% of their
  // team's games and had a big year (top 35% of the GPT race, or a top-3
  // finish in the Breakout season race) breaks through: +3 Power and +5 to their
  // max. One per team a season.
  const cutoff = race[Math.floor(race.length * 0.35)]?.s ?? Infinity;
  const wakeTop = new Set(active.filter((p) => p.startPower != null && p.career <= 3 && p.power > p.startPower).sort((a, b) => (b.power - b.startPower) - (a.power - a.startPower)).slice(0, 3).map((p) => p.pid));
  const jumps = {};
  // v0.55.0: a Raw talent My Career fighter (p.boom) can break out in any of his
  // first 7 seasons, from the top 60% of the race, for +BOOM_JUMP Power.
  const boomCut = race[Math.floor(race.length * 0.6)]?.s ?? Infinity;
  for (const { p, s: sc } of race) {
    if (Object.keys(jumps).length >= 8) break; // at most 8 a season, league-wide
    if (p.career > (p.boom ? 7 : 3) || jumps[p.team] != null || (!p.boom && (p.startPower ?? p.power) >= 90) || p.power >= 99) continue; // stars don't 'break out'
    const t = league.teams[p.team];
    if (p.stats.gp < Math.ceil((t.w + t.l) * 0.75)) continue;
    if (sc < (p.boom ? boomCut : cutoff) && !wakeTop.has(p.pid)) continue;
    jumps[p.team] = p.pid;
    p.potential = Math.min(99, Math.max(p.potential, p.power) + 5);
    p.power = Math.min(p.potential, p.power + (p.boom ? BOOM_JUMP : 3));
  }
  row.breakouts = Object.values(jumps);
  // Coach of the year: most wins above expectation.
  const coy = league.teams.slice().sort((a, b) => (b.w - expectedWins(b)) - (a.w - expectedWins(a)))[0];
  row.coachOfYear = coy.i;
  if (hooks.seasonRowRivalry) hooks.seasonRowRivalry(league, row);
  if (hooks.seasonRowHonors) hooks.seasonRowHonors(league, row);
  if (hooks.seasonRowIdentity) hooks.seasonRowIdentity(league, row);
  if (hooks.seasonRowCards) { try { hooks.seasonRowCards(league, row); } catch (e) { console.error(e); } } // v0.52.0
  if (hooks.seasonRowArena) hooks.seasonRowArena(league, row);
  if (hooks.seasonRow) hooks.seasonRow(league, row);
  if (hooks.seasonRowLegacy) hooks.seasonRowLegacy(league, row);
  if (hooks.seasonRowPhone) { try { hooks.seasonRowPhone(league, row); } catch { /* the phone never breaks the season */ } }
  league.history.unshift(row);
  if (league.user) judgeCoach(league);
  league.phase = 'done';
  if (hooks.seasonEnd && league.user) hooks.seasonEnd(league, row);
  return row;
}
const expectedWins = (t) => (t.stage === 'contender' ? 8 : t.stage === 'few' ? 6 : 4);

export function playoffTeams(league) {
  const po = league.playoffs;
  return po ? po.seeds : [];
}

function judgeCoach(league) {
  const u = league.user; const t = league.teams[u.team];
  const made = league.playoffs.seeds.includes(u.team);
  let met;
  if (u.expect === 'contender') met = made;
  else if (u.expect === 'few') met = t.w >= 7 || made;
  else met = t.w > (u.lastWins ?? 0) || made;
  u.missStreak = met ? 0 : (u.missStreak || 0) + 1;
  const grace = (u.rep && u.rep.titles >= 2 ? 1 : 0) || (starTierOf(u)?.grace || 0); // a proven winner (or a Hall of Fame player) gets one extra season
  u.security = u.missStreak >= 3 + grace ? 'Fired' : u.missStreak >= 2 + grace ? 'Hot seat' : u.missStreak >= 1 ? 'Watched closely' : 'Safe for now';
  u.career.push({ season: league.season, team: t.i, w: t.w, l: t.l, playoffs: made, champion: league.playoffs.champion === t.i, met });
  return met;
}

// ---------- A new save: last season, then pick a team ----------
export function simulateFullSeason(league) {
  league.phase = 'season';
  while (league.phase === 'season') { simWeek(league, false); endWeek(league); }
  simPlayoffs(league, false);
  return endSeason(league);
}

export function resetForSeason(league) {
  league.season += 1; league.week = 1; league.phase = 'season'; league.playoffs = null;
  const rand = randOf(league);
  if (league.user) league.user.lastWins = league.teams[league.user.team].w;
  league.teams.forEach((t) => {
    t.lastW = t.w; t.lastL = t.l;
    t.w = 0; t.l = 0; t.rw = 0; t.rl = 0; t.streak = 0; t.last = [];
    t.stage = stageOf(league, t); t.expect = t.stage;
  });
  for (const p of Object.values(league.players)) { p.stats = blankStats(); p.lastStats = null; p.fatigue = 0; p.injury = 0; p.startPower = p.power; p.startHype = p.hype; p.startAura = p.aura; }
  league.schedule = makeSchedule(rand, league.teams);
  league.news = (league.news || []).filter((n) => n.off).slice(0, 10);
  league.off = null;
  if (league.user) league.user.expect = league.teams[league.user.team].stage;
  if (hooks.buildDraftClass) hooks.buildDraftClass(league);
  league.lastWeekScores = [];
  rankPower(league);
  league.teams.forEach((t) => { t.prevRank = null; });
}

// Teams the player may take over: the ones that missed last season's playoffs.
export function openJobs(league) {
  const last = league.history[0];
  const out = last.standings.map((s) => s.i).filter((i) => !last.divisions.includes(i));
  return out;
}

// v0.56.0: a retired My Career fighter who becomes the coach (quiz.career
// 'aflstar', quiz.star.tier). The perk grows with the career (career-coach.js).
export const STAR_TIERS = {
  legend: { label: 'Hall of Famer', hype: 8, fa: 8, grace: 1 },
  star: { label: 'Star', hype: 5, fa: 5, grace: 0 },
  vet: { label: 'Veteran', hype: 3, fa: 3, grace: 0 },
};
export const starTierOf = (u) => (u?.quiz?.career === 'aflstar' ? STAR_TIERS[u.quiz.star?.tier] || STAR_TIERS.vet : null);
export function hire(league, ti, coachName, quiz, rep = null) {
  const last = league.history[0];
  const t = league.teams[ti];
  const rank = last.standings.findIndex((s) => s.i === ti) + 1;
  const prior = 2 + (ti * 7 + league.seed) % 5;
  league.user = {
    team: ti, coach: coachName, quiz, focus: 'rest', expect: t.stage, lastWins: t.lastW ?? t.w,
    missStreak: 0, security: 'Safe for now', career: [], hiredSeason: league.season + 1, priorCoaches: prior, lastRank: rank,
    rep: rep && rep.dynasties ? rep : null, coached: {},
  };
  t.coachName = coachName;
  if (quiz.career === 'champion') t.roster.forEach((pid) => { league.players[pid].hype = Math.min(100, league.players[pid].hype + 8); });
  const star = starTierOf(league.user);
  if (star) t.roster.forEach((pid) => { league.players[pid].hype = Math.min(100, league.players[pid].hype + star.hype); });
  return hireArticle(league, ti, rank, prior);
}

export function hireArticle(league, ti, rank, prior) {
  const t = league.teams[ti]; const last = league.history[0]; const s = last.standings.find((x) => x.i === ti);
  const coach = league.user.coach;
  const nonPlayoff = openJobs(league);
  const best = nonPlayoff[0] === ti; const worst = nonPlayoff[nonPlayoff.length - 1] === ti;
  if (best) {
    return { kind: 'YOUR HIRE', title: `${t.name} were one win away. What were they thinking?`,
      text: `${t.name} went ${s.w}-${s.l} and just missed the playoffs, then fired their coach anyway. Now ${coach} gets a roster that is supposed to win right away. The league will be watching.` };
  }
  if (worst) {
    return { kind: 'YOUR HIRE', title: `The ${ordinal(prior + 1)} coach in ${prior + 2} seasons. Is ${coach.split(' ').slice(-1)[0]} the one?`,
      text: `${t.name} finished last in the AFL at ${s.w}-${s.l}. ${coach} inherits a long rebuild, a quiet locker room and a fan base that has heard every promise before.` };
  }
  return { kind: 'YOUR HIRE', title: `${t.name} turn to ${coach}`,
    text: `After a ${s.w}-${s.l} season and a No. ${rank} finish, ${t.name} hand the job to ${coach}. The front office calls it "${STAGE_LABEL[t.stage].toLowerCase()}". The fans just want the playoffs.` };
}
const ordinal = (n) => { const s = ['th', 'st', 'nd', 'rd']; const v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };

// ---------- Game plan helpers ----------
export function seasonTotals(league, team) {
  const ps = team.roster.map((pid) => league.players[pid]);
  const gp = Math.max(1, team.w + team.l);
  return {
    dmg: Math.round(ps.reduce((n, p) => n + p.stats.dmg, 0) / gp),
    ko: Math.round((ps.reduce((n, p) => n + p.stats.ko, 0) / gp) * 10) / 10,
    sp: ps.reduce((n, p) => n + p.stats.sp, 0),
    fatigue: Math.round(ps.reduce((n, p) => n + p.fatigue, 0) / ps.length),
    power: Math.round((ps.reduce((n, p) => n + p.power, 0) / ps.length) * 10) / 10,
    ovr: Math.round((ps.reduce((n, p) => n + ovr(p), 0) / ps.length) * 10) / 10,
    rounds: team.rw + team.rl ? Math.round((team.rw / (team.rw + team.rl)) * 100) : 0,
  };
}

export { matchup, beats, ROLES };
