// Dynasty fun tool 6 (v0.50.0): the season Calendar.
//
// One look at the whole league year for one team: every game (home or away,
// result, Rivalry Week, a tough building, altitude), magazine drops, the
// trade deadline, the playoff rounds and every off-season step. Shared by
// Dynasty (Schedule tab and the phone) and My Career (Calendar tab and the
// phone). Data only; each mode draws it.

import * as R from './dynasty-rules.js';

const OFF = [
  ['retire', 'Retirements', '👋'], ['awards', 'Awards night', '🏆'], ['moves', 'Team moves', '🚚'],
  ['resign', 'Re-sign', '✍️'], ['upgrade', 'Upgrades', '⬆️'], ['draft', 'The draft', '🎓'],
  ['fa', 'Free agency', '🤝'], ['ready', 'New season', '🌅'],
];

// Magazine issues come out after these weeks.
export const magWeeks = () => Array.from({ length: R.WEEKS }, (_, k) => k + 1).filter((w) => w % R.MAG_EVERY === 0);

function gameCell(L, ti, w, opts = {}) {
  const g = (L.schedule[w - 1] || []).find((x) => x.home === ti || x.away === ti);
  const cell = { key: `w${w}`, group: 'season', label: `WEEK ${w}`, short: `WK ${w}`, week: w, events: [] };
  const now = L.phase === 'season' && L.week === w;
  cell.state = L.phase !== 'season' || w < L.week ? 'done' : now ? 'now' : 'next';
  if (g) {
    const home = g.home === ti; const opp = home ? g.away : g.home;
    cell.game = { home, opp, result: g.result ? { won: g.result.winner === ti, score: home ? g.result.score : [g.result.score[1], g.result.score[0]] } : null };
    const rv = R.isRivalry(g.home, g.away, L);
    if (rv) cell.events.push({ icon: '🏆', kind: 'rival', text: rv[2] });
    else if (R.isBigRivalry(g.home, g.away, L)) cell.events.push({ icon: '🔥', kind: 'rival', text: 'Rivalry Week' });
    const edge = R.homeEdge(L, g);
    if (edge.rank) cell.events.push({ icon: '📣', kind: home ? 'edge' : 'tough', text: home ? `Your crowd: No. ${edge.rank} toughest` : `No. ${edge.rank} toughest place to play` });
    if (edge.altitude && !home) cell.events.push({ icon: '⛰️', kind: 'tough', text: 'Altitude' });
  }
  if (w === R.TRADE_DEADLINE) cell.events.push({ icon: '⏰', kind: 'deal', text: 'Trade deadline' });
  if (opts.career && w % R.MAG_EVERY === 0) cell.events.push({ icon: '🎤', kind: 'deal', text: 'Press conference' }); // v0.51.0
  if (w % R.MAG_EVERY === 0) cell.events.push({ icon: '📰', kind: 'mag', text: 'Magazine drops' });
  return cell;
}

function playoffCells(L, ti) {
  const po = L.playoffs;
  const inSeason = L.phase === 'season';
  const seeds = po ? po.seeds : (inSeason && L.week >= 6 ? R.seedsNow(L) : null);
  const seed = seeds ? seeds.indexOf(ti) : -1;
  return R.ROUNDS.map(([k, label], idx) => {
    const cell = { key: `po-${k}`, group: 'playoffs', label, short: label.replace('THE ', '').replace('QUARTERFINAL', 'QUARTERS').replace('SEMIFINAL', 'SEMIS'), events: [] };
    const games = po ? R.roundGames(po, k) : [];
    const g = games.find((x) => x.home === ti || x.away === ti);
    const played = games.length && games.every((x) => x.result);
    const cur = po && po.champion == null && R.roundOf(po) === k;
    cell.state = !po ? 'next' : played || po.champion != null ? 'done' : cur ? 'now' : 'next';
    if (g) {
      const home = g.home === ti;
      cell.game = { home, opp: home ? g.away : g.home, result: g.result ? { won: g.result.winner === ti, score: home ? g.result.score : [g.result.score[1], g.result.score[0]] } : null };
    } else if (po && seed >= 0 && seed < 6 && k === 'playin') cell.note = 'Bye: top-6 seed';
    else if (po && seed < 0) cell.note = idx === 0 ? 'Missed the playoffs' : '';
    else if (po && played) cell.note = 'Out';
    else if (!po && idx === 0) cell.note = seeds ? (seed >= 0 ? `In as the No. ${seed + 1} seed today` : 'Outside the top 10 today') : `${R.PLAYOFF_TEAMS} teams make it`;
    if (k === 'playin') cell.events.push({ icon: '📰', kind: 'mag', text: 'Play-in issue' });
    if (k === 'final') { cell.events.push({ icon: '📰', kind: 'mag', text: 'Zenith Clash issue' }); cell.events.push({ icon: '🏆', kind: 'gold', text: 'The Celestial Grail' }); }
    if (k === 'final' && po && po.champion != null) cell.note = po.champion === ti ? 'CHAMPIONS' : `Won by ${L.teams[po.champion].abbr}`;
    return cell;
  });
}

function offCells(L, ti, career) {
  const o = L.off; const at = o ? OFF.findIndex(([k]) => k === o.step) : -1;
  const steps = career ? OFF.filter(([k]) => ['retire', 'awards', 'moves', 'resign', 'draft', 'fa', 'ready'].includes(k)) : OFF;
  return steps.map(([k, label, icon]) => {
    const i = OFF.findIndex(([x]) => x === k);
    const cell = { key: `off-${k}`, group: 'off', label: label.toUpperCase(), short: label.toUpperCase(), icon, events: [] };
    cell.state = L.phase !== 'offseason' ? 'next' : i < at ? 'done' : i === at ? 'now' : 'next';
    if (k === 'moves') {
      if (L.settings?.realign && (L.phase === 'offseason' ? L.season : L.season) % 3 === 0) cell.events.push({ icon: '🧭', kind: 'deal', text: 'Realignment year' });
      if (L.settings?.aiMoves) cell.events.push({ icon: '🚚', kind: 'muted', text: 'AI teams may move' });
    }
    if (k === 'resign') {
      const n = (L.teams[ti]?.roster || []).filter((pid) => (L.players[pid]?.contract?.left ?? 9) <= (L.phase === 'offseason' ? 0 : 1)).length;
      if (n) cell.events.push({ icon: '✍️', kind: 'deal', text: career ? 'Your deal may be up' : `${n} contract${n > 1 ? 's' : ''} up` });
    }
    if (k === 'draft') cell.events.push({ icon: '🔁', kind: 'muted', text: 'Trades close' });
    if (k === 'ready') cell.events.push({ icon: '📰', kind: 'mag', text: 'Preseason magazine' });
    return cell;
  });
}

// The whole year for team ti.
export function seasonCalendar(L, ti, { career = false } = {}) {
  const weeks = Array.from({ length: R.WEEKS }, (_, k) => gameCell(L, ti, k + 1, { career }));
  return { season: L.season, groups: [
    { id: 'season', label: 'REGULAR SEASON', cells: weeks },
    { id: 'playoffs', label: 'PLAYOFFS', cells: playoffCells(L, ti) },
    { id: 'off', label: 'OFF-SEASON', cells: offCells(L, ti, career) },
  ] };
}

// The next few dates worth knowing, in plain words ("Trade deadline in 2 weeks").
export function comingUp(L, ti, n = 4) {
  if (L.phase !== 'season') {
    if (L.phase === 'playoffs') return [{ icon: '🏆', text: 'The playoffs are on: one and done.' }];
    const cal = seasonCalendar(L, ti); const next = cal.groups[2].cells.find((c) => c.state === 'now');
    return next ? [{ icon: next.icon, text: `Off-season: ${next.label.toLowerCase()} now.` }] : [];
  }
  const out = []; const w = L.week;
  const away = (x) => (x === w ? 'this week' : x === w + 1 ? 'next week' : `in ${x - w} weeks (Week ${x})`);
  if (w <= R.TRADE_DEADLINE) out.push({ icon: '⏰', text: `Trade deadline ${away(R.TRADE_DEADLINE)}` });
  const mw = magWeeks().find((x) => x >= w);
  if (mw) out.push({ icon: '📰', text: `Next magazine ${mw === w ? 'after this week' : `after Week ${mw}`}` });
  for (let x = w; x <= R.WEEKS && out.length < n; x++) {
    const c = gameCell(L, ti, x);
    const big = c.events.find((e) => e.kind === 'rival');
    if (big && c.game) { out.push({ icon: big.icon, text: `${big.text === 'Rivalry Week' ? 'Rivalry Week' : big.text}: ${c.game.home ? 'vs' : 'at'} ${L.teams[c.game.opp].name}, ${away(x)}` }); break; }
  }
  for (let x = w; x <= R.WEEKS && out.length < n; x++) {
    const c = gameCell(L, ti, x);
    if (c.game && !c.game.home && c.events.some((e) => e.kind === 'tough')) { out.push({ icon: c.events.find((e) => e.kind === 'tough').icon, text: `Tough road trip: at ${L.teams[c.game.opp].arena}, ${away(x)}` }); break; }
  }
  if (out.length < n) out.push({ icon: '🏆', text: `Playoffs after Week ${R.WEEKS}` });
  return out.slice(0, n);
}

// Flat rows for the phone's Calendar app.
export function phoneRows(L, ti, opts = {}) {
  const cal = seasonCalendar(L, ti, opts); const out = [];
  for (const gr of cal.groups) for (const c of gr.cells) {
    if (c.state === 'done') continue;
    const g = c.game;
    const title = g ? `${g.home ? 'vs' : 'at'} ${L.teams[g.opp].name}` : `${c.icon ? `${c.icon} ` : ''}${c.label[0]}${c.label.slice(1).toLowerCase()}`;
    const text = [c.note, ...c.events.map((e) => `${e.icon} ${e.text}`)].filter(Boolean).join(' · ');
    out.push({ when: c.short, title, text, tag: c.state === 'now' ? 'callout' : c.events.some((e) => e.kind === 'deal') ? 'deal' : gr.id === 'playoffs' ? 'boss' : '' });
    if (out.length >= 14) return out;
  }
  return out;
}
