// More in the magazine (v0.62.0), Khalil's picks: Cover Story, Player
// Profile (any player in the league), Rookie Watch, Stat Leaders, The Wire
// (trades, loans, injuries), Coach Hot Seat, Rumor Mill and Fan Mailbag.
// buildExtra() runs when a regular issue is made (both modes) and keeps a
// small snapshot on the issue; osm-reader.js draws the pages. Older issues
// have no `extra` and simply skip these pages. Pure rules, no DOM.

import * as R from './dynasty-rules.js';
import * as CT from './coach-types.js';
import { ovr } from '../core/overall.js';

const pickOf = (L) => (xs) => xs[Math.floor(R.nextRand(L) * xs.length)];
const live = (L) => Object.values(L.players).filter((p) => p.team != null && !p.retired && !p.prospect);
const st = (p) => p.stats || { dmg: 0, ko: 0, w: 0, l: 0, gp: 0 };
const yourTeam = (L) => (L.user ? L.user.team : L.career ? L.players[L.career.pid]?.team ?? null : null);
const heat = (p) => st(p).dmg + st(p).ko * 2000 + ovr(p) * 40;

const ANGLES = [
  'Nobody in the AFL is fighting with more confidence right now.',
  'The league has a new problem, and it has a name.',
  'Every film room in the league has this tape on a loop.',
  'Opponents game-plan for one fighter first. This is the one.',
];
const STYLE = {
  Striker: 'Hit first, hit hard, ask questions later.',
  Tank: 'Let them punch themselves out. Then I go.',
  Speedster: 'You can\'t hit what you can\'t catch.',
  Mystic: 'Patience. The special comes when it\'s ready.',
  Tactician: 'Every fight is a chess game. I like chess.',
};
const OFFDAY = {
  chaos: ['Karaoke. Loud karaoke.', 'Racing go-karts with the squad. I always win.', 'Starting arguments in group chats.'],
  aura: ['Meditating, then a long walk.', 'Reading. People think I\'m joking.', 'Cooking for the whole team.'],
  plain: ['Sleep. Film. Ramen.', 'Video games with my little cousin. He\'s better than me.', 'Couch, blanket, no phone.'],
};
const GOAL = { contender: 'The Grail. Nothing else counts.', few: 'Playoffs first. Then anything can happen.', rebuild: 'Get better every week and prove people wrong.' };
const MAIL = [
  ['Dear OSM, my cat sits on the remote every time {team} play. Is this a sign?', 'It\'s a sign your cat has taste. Keep the remote under the cat.'],
  ['Dear OSM, is it normal to name your kid after {p}?', 'Normal? No. Legendary? Absolutely.'],
  ['Dear OSM, {team} broke my heart again. Do I switch teams?', 'Never. Suffering builds character. Ask any {team} fan.'],
  ['Dear OSM, I tried {p}\'s training routine and now I can\'t feel my legs.', 'That\'s the routine working. Please see a doctor.'],
  ['Dear OSM, who would win: {p} or a bear?', 'We asked {p}. The answer was "which bear?" We are scared.'],
  ['Dear OSM, my grandma says {team} are frauds. How do I tell her she\'s wrong?', 'You don\'t. Grandma is always right. Wait for the standings.'],
  ['Dear OSM, I painted my car in {team} colors. My wife is not speaking to me.', 'Your wife will come around when they win the Grail. Probably.'],
];

export function buildExtra(L, week, cover) {
  const pick = pickOf(L);
  const ps = live(L);
  const out = {};
  // Cover story.
  if (cover) {
    const t = cover.team != null ? L.teams[cover.team] : null;
    out.story = { pid: cover.pid, team: cover.team, ...pickStats(cover), rec: t ? `${t.w}-${t.l}` : '', angle: pick(ANGLES), streak: t?.streak || 0 };
  }
  // Player profile: a different kind of player each issue.
  const yt = yourTeam(L); const next = (L.schedule[week] || []).find((g) => g.home === yt || g.away === yt);
  const kinds = ['hot', 'rookie', 'opponent', 'yours', 'veteran'];
  const want = kinds[((L.season * 4) + Math.round(week / R.MAG_EVERY)) % kinds.length];
  const notCover = ps.filter((p) => p.pid !== cover?.pid && !p.me);
  const byHeat = (xs) => xs.slice().sort((a, b) => heat(b) - heat(a))[0];
  const cands = {
    hot: () => byHeat(notCover),
    rookie: () => byHeat(notCover.filter((p) => p.career === 1)),
    opponent: () => next ? byHeat(notCover.filter((p) => p.team === (next.home === yt ? next.away : next.home))) : null,
    yours: () => byHeat(notCover.filter((p) => p.team === yt)),
    veteran: () => notCover.filter((p) => p.careerLen && p.career >= p.careerLen - 1).sort((a, b) => ovr(b) - ovr(a))[0],
  };
  let subj = null; let kind = want;
  for (const k of [want, ...kinds]) { subj = cands[k](); if (subj) { kind = k; break; } }
  if (subj) {
    const t = L.teams[subj.team];
    const rival = byHeat(notCover.filter((p) => p.team !== subj.team && p.role === subj.role)) || byHeat(notCover.filter((p) => p.team !== subj.team));
    const mood = (subj.chaos || 50) >= 65 ? 'chaos' : (subj.aura || 50) >= 70 ? 'aura' : 'plain';
    out.profile = { pid: subj.pid, team: subj.team, kind, ...pickStats(subj), seasons: subj.career,
      qa: [
        ['How would you describe your style?', STYLE[subj.role] || 'I just fight.'],
        ['Toughest fighter you\'ve faced?', rival ? `${rival.name}. ${rival.role === subj.role ? 'Same role, different level. I respect it.' : 'Still thinking about it.'}` : 'Haven\'t met them yet.'],
        ['What do you do on an off day?', pick(OFFDAY[mood])],
        ['What\'s the goal this season?', subj.careerLen && subj.career >= subj.careerLen ? 'One more run. Then we\'ll see.' : GOAL[t?.stage] || GOAL.few],
      ] };
  }
  // Rookie watch: this year's best rookies and three names from the next class.
  out.rookies = ps.filter((p) => p.career === 1).sort((a, b) => heat(b) - heat(a)).slice(0, 4).map((p) => ({ pid: p.pid, team: p.team, ...pickStats(p) }));
  out.prospects = (L.draftClass || []).map((pid) => L.players[pid]).filter((p) => p && p.prospect).sort((a, b) => (b.stars || 0) - (a.stars || 0) || b.power - a.power).slice(0, 3)
    .map((p) => ({ pid: p.pid, stars: p.stars || 0, role: p.role, series: p.series }));
  // Stat leaders.
  const top = (f) => ps.slice().sort((a, b) => f(b) - f(a)).slice(0, 3).map((p) => ({ pid: p.pid, team: p.team, v: Math.round(f(p)) }));
  out.leaders = { dmg: top((p) => st(p).dmg), ko: top((p) => st(p).ko), w: top((p) => st(p).w) };
  // The wire: trades and new loans since the last issue, who's hurt now.
  const since = week - R.MAG_EVERY;
  out.trades = (L.trades || []).filter((x) => x.season === L.season && x.week > since && x.week <= week).slice(-3)
    .map((x) => ({ a: x.a, b: x.b, aGot: (x.aGot || []).map((pid) => L.players[pid]?.name).filter(Boolean), bGot: (x.bGot || []).map((pid) => L.players[pid]?.name).filter(Boolean), picks: (x.aPicks || []).length + (x.bPicks || []).length }));
  out.loans = ps.filter((p) => p.loan && p.loan.season === L.season && p.loan.start > since && p.loan.start <= week + 1).slice(0, 3).map((p) => ({ pid: p.pid, from: p.loan.from, to: p.loan.to, until: p.loan.until }));
  out.hurt = ps.filter((p) => p.injury > 0).sort((a, b) => ovr(b) - ovr(a)).slice(0, 5).map((p) => ({ pid: p.pid, team: p.team, weeks: p.injury }));
  // Coach hot seat: AI coaches furthest behind what their front office wants.
  const pace = (t) => Math.round(week * (t.stage === 'contender' ? 0.66 : t.stage === 'few' ? 0.55 : 0.4));
  const seat = L.teams.filter((t) => !L.user || t.i !== L.user.team).map((t) => ({ team: t.i, behind: pace(t) - t.w, w: t.w, l: t.l, stage: t.stage, coach: t.coachName, type: CT.label(t) }))
    .filter((x) => x.behind >= 2).sort((a, b) => b.behind - a.behind).slice(0, 3)
    .map((x) => ({ ...x, level: x.behind >= 4 ? 'HOT SEAT' : 'WATCH LIST' }));
  if (L.user && ['Hot seat', 'Watch list'].includes(L.user.security)) { const t = L.teams[L.user.team]; seat.unshift({ team: t.i, w: t.w, l: t.l, stage: t.stage, coach: L.user.coach, type: 'You', level: L.user.security.toUpperCase(), you: true }); }
  out.hotseat = seat;
  // Rumor mill: some true, some not.
  const rumors = [];
  const contenders = L.teams.filter((t) => t.stage === 'contender'); const rebuilds = L.teams.filter((t) => t.stage === 'rebuild');
  if (contenders.length && rebuilds.length && week <= R.TRADE_DEADLINE) {
    const c = pick(contenders); const r = pick(rebuilds);
    const s = r.roster.map((pid) => L.players[pid]).filter((p) => p && !p.me).sort((a, b) => ovr(b) - ovr(a))[0];
    if (s) rumors.push(`Sources say the ${c.name} have called the ${r.name} about ${s.name}. Nothing close yet.`);
  }
  const expiring = ps.filter((p) => !p.me && ovr(p) >= 85 && p.contract?.left === 1).sort((a, b) => ovr(b) - ovr(a))[0];
  if (expiring) rumors.push(`${expiring.name} isn't talking extension with the ${L.teams[expiring.team].name}. Free agency could get loud.`);
  const wild = pick(notCover.length ? notCover : ps);
  if (wild) rumors.push(`${wild.name} was spotted ${pick(['house hunting in another city', 'buying 40 pairs of the same sneakers', 'taking secret dance lessons', 'at a ramen shop at 3 a.m. for the third night in a row'])}. Make of that what you will.`);
  out.rumors = rumors.slice(0, 3);
  // Fan mailbag.
  const used = new Set(); out.mail = [];
  while (out.mail.length < 3 && used.size < MAIL.length) {
    const k = Math.floor(R.nextRand(L) * MAIL.length); if (used.has(k)) continue; used.add(k);
    const t = pick(L.teams); const p = pick(notCover.length ? notCover : ps);
    const fill = (x) => x.replace(/\{team\}/g, t.name).replace(/\{p\}/g, p?.name || 'your favorite fighter');
    out.mail.push({ q: fill(MAIL[k][0]), a: fill(MAIL[k][1]), from: pick(['Tanya, Season ticket holder', 'Dre, Couch coach', 'Mika, Age 9', 'Big Lou, Barbershop', 'Anonymous', 'Priya, Film-room nerd', 'Coach K (not that one)']) });
  }
  return out;
}
function pickStats(p) { const s = st(p); return { power: p.power, ovr: ovr(p), role: p.role, dmg: Math.round(s.dmg || 0), ko: s.ko || 0, w: s.w || 0, l: s.l || 0, gp: s.gp || 0 }; }
