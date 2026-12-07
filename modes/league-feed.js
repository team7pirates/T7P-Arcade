// The league feed (v0.57.0): the AFL's social media, shared by Dynasty and
// My Career. Every week, players from every team (and their coaches) post on
// Chirp and Lenz: flexing after wins, owning losses, training, subtweets, and
// calling each other out before rivalry games. The target answers by who
// they are: high Chaos claps back, high Aura laughs it off, everyone else
// stays quiet. Fans pile into the replies. After the fight the feed checks
// who backed it up and who went quiet.
//
// L.feed keeps the last FEED_CAP posts (for OSM's Feed Watch page). Each week
// the posts that matter most to you also land on your phone (deliver).
// Pure rules apart from the phone-core helpers; no DOM.

import * as R from './dynasty-rules.js';
import { chirp, lenzPost, fillIn } from '../core/phone-core.js';

export const FEED_CAP = 60;
export const TO_PHONE = 4;          // league posts that reach your phone a week
export const CLAP_CHAOS = 62;       // Chaos at or above: claps back
export const LAUGH_AURA = 70;       // Aura at or above (and not a clap-back): laughs it off

const FANS = ['@CouchCoachAFL', '@ArenaRatTV', '@RealityCheckAFL', '@BracketBrain', '@SeasonTicketSam', '@AFLBarbershop', '@HotTakeHana', '@FilmRoomFrank', '@TopRopeTalk', '@ko_counter', '@aflwatcher', '@tank_tuesdays'];
// Lenz photo ids (art/lenz, see core/phone-scenes.js LENZ_PHOTOS).
const PHOTOS = { train: ['gloves', 'dumbbells', 'jumprope', 'shoes', 'dojo'], win: ['confetti', 'trophy', 'medal', 'pressroom', 'towertop'], fight: ['arenafloor', 'tunnel', 'locker', 'neoncity'], off: ['couch', 'beach', 'coffee', 'rooftop', 'hotspring'] };

const T = {
  callout: [
    '{t} has been real quiet this week. Week {wk} I make it permanent. 🤫',
    'Heard {t} thinks they run {tteam}. Week {wk} we find out.',
    '{tteam} fans, enjoy {t} while you can. 👋',
    'No disrespect to {t}. Actually, a little disrespect.',
    'Put {t} in front of me. That\'s all I ask. Week {wk}.',
    '{t} is a highlight reel. Mine. Week {wk}. 🎬',
  ],
  clap: ['Big talk. Save it for the ring. 🥊', 'Screenshot this. I\'ll remind you after.', 'You\'ll get your wish. Bring a mouthpiece.', 'Last guy who tweeted at me is still looking for his teeth.', 'Typing ain\'t fighting. See you Week {wk}.'],
  laugh: ['Love the energy 😂 see you Week {wk}.', 'Appreciate the free promo 🙏', 'I\'ll sign something for you after the fight.', 'Cute. Stay hydrated. 💧'],
  fans: ['OH it\'s personal now 👀', 'Somebody get the popcorn 🍿', 'This is gonna be a movie', 'Week {wk} is gonna be crazy', 'Both of y\'all talk too much, just fight', 'Ratio incoming 📉', 'Clip this. Remember it.'],
  quiet: ['{t} left them on read 💀', 'No reply from {t}? Interesting.', '{t} said nothing. Scary.'],
  backed: ['Told you. 🤷', 'Said what I said. Did what I said.', 'Receipts. 🧾'],
  wentQuiet: ['{c} real quiet now 🤐', 'Where\'s {c} at? Asking for a friend.', 'Deleted? 👀', '{c} talked all week for that?'],
  flex: ['Another one. 🔥', '{opp} had no answers.', '{ko} KO{s} tonight. Light work.', 'Locked in all week. This is why.', 'They\'re gonna remember that one.'],
  loss: ['On me. Back to work.', 'We\'ll see {opp} again.', 'Not the night we wanted. Next week.', 'Tough one. Proud of how we fought.'],
  vibes: ['Film. Gym. Repeat.', 'Early session, nobody watching. 💪', 'Hate it or love it, I\'m still here.', 'Some of y\'all should worry about your own team.', 'Not naming names. They know who they are.', 'Quiet week. Loud results.', 'Grateful. Hungry. Both.'],
  vibesPhoto: { train: ['Early session. No days off. 💪', 'Film, then the gym. Repeat.'], off: ['Day off. Recharging. 🔋', 'Peace before the storm.'] },
  coachPre: ['We know what {opp} brings. We\'ll be ready.', 'Big one coming with {opp}. My guys are locked in.', 'Respect {opp}. Fear nobody.'],
  coachWin: ['Proud of the fight tonight. On to the next.', 'That\'s how we drew it up.'],
  coachLoss: ['That one\'s on me. We\'ll be better.', 'We\'ll learn from it. Back to work Monday.'],
  rivalLenz: ['Week {wk}. {opp}. 🔒', 'Rivalry week hits different.', 'They know what time it is. {opp}, Week {wk}.', 'Bad blood. Good lighting. 📸'],
  revenge: ['Week {wk}. {opp}. They sent me away to get better. 👀', 'Funny how the schedule works. See you Week {wk}, {opp}.', 'Loan or not, I remember who benched me.'],
  revengeFans: ['{opp} fans are NOT ready', 'Revenge game. Clear your schedule. 🍿', 'Should\'ve played him 💀'],
  press: ['Read the quote. Cute. 🥱', 'Talk is cheap. See you in the ring.', 'Somebody\'s confident. We\'ll see.'],
};

const handleOf = (name) => `@${String(name).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 18) || 'fighter'}`;
const roster = (L, ti) => L.teams[ti].roster.map((pid) => L.players[pid]).filter(Boolean);
// Your My Career fighter never posts on his own here (you choose what he says).
const loudest = (L, ti) => roster(L, ti).filter((p) => !p.me).sort((a, b) => (b.chaos + b.hype) - (a.chaos + a.hype))[0];
const yourTeam = (L) => (L.user ? L.user.team : L.career ? L.players[L.career.pid]?.team ?? null : null);
const yourFighter = (L) => (L.career ? L.players[L.career.pid] || null : null);
const starOf = (L, ti) => roster(L, ti).slice().sort((a, b) => b.power - a.power)[0];
const likesFor = (p, rnd, mult = 1) => Math.round((150 + (p?.hype || 50) * 30 + (p?.aura || 50) * 18 + rnd() * 900) * mult);

export function migrate(L) { if (!L.feed) L.feed = []; if (!L.feedSeq) L.feedSeq = 1; return L; }

function add(L, post) {
  migrate(L);
  const p = { id: L.feedSeq++, season: L.season, week: L.week, answers: [], ...post };
  L.feed.unshift(p);
  L.feed = L.feed.slice(0, FEED_CAP);
  return p;
}
function by(p, team) { return { pid: p.pid, who: p.name, handle: handleOf(p.name), cid: p.cid ?? null, team }; }
function coachBy(L, ti) { const t = L.teams[ti]; return { pid: null, who: `Coach ${t.coachName || t.abbr}`, handle: handleOf(`coach${t.coachName || t.abbr}`), cid: null, icon: '📋', team: ti, coach: true }; }

// How the target answers a call-out: 'clap', 'laugh' or 'quiet'.
export function answerStyle(p, rnd = Math.random) {
  if ((p.chaos || 50) >= CLAP_CHAOS && rnd() < 0.85) return 'clap';
  if ((p.aura || 50) >= LAUGH_AURA && rnd() < 0.8) return 'laugh';
  return rnd() < 0.2 ? 'clap' : 'quiet';
}

// Next week's games (schedule[w] is week w + 1).
const nextGames = (L) => (L.week < R.WEEKS ? L.schedule[L.week] || [] : []);

// The week's posts. Call at the end of a week (before the week number moves on).
export function weekly(L, games = []) {
  if (L.phase !== 'season') return [];
  migrate(L);
  const rnd = () => R.nextRand(L);
  const made = [];
  const wk = L.week + 1;

  // 1. Last week's call-outs: did the caller back it up?
  for (const c of L.feed.filter((x) => x.kind === 'callout' && x.season === L.season && x.gameWeek === L.week && !x.settled)) {
    c.settled = true;
    const g = games.find((x) => (x.home === c.team && x.away === c.targetTeam) || (x.away === c.team && x.home === c.targetTeam));
    if (!g?.result) continue;
    const caller = L.players[c.pid];
    if (c.yourClap && g.result.winner === c.team) { const me = yourFighter(L); if (me) me.hype = Math.max(0, me.hype - 3); } // you clapped back and lost
    if (c.style === 'waiting') c.style = 'quiet'; // you never answered
    if (g.result.winner === c.team) {
      c.backed = true;
      c.answers.push({ who: c.who, text: T.backed[Math.floor(rnd() * T.backed.length)] });
    } else {
      c.wentQuiet = true;
      c.answers.push({ who: FANS[Math.floor(rnd() * FANS.length)], text: fillIn(T.wentQuiet[Math.floor(rnd() * T.wentQuiet.length)], { c: caller?.name || c.who }) });
      if (caller) caller.hype = Math.max(0, caller.hype - 2); // talked and lost
    }
  }

  // 2. Flex and loss posts from this week's games (a few, not every game).
  const done = games.filter((g) => g.result).slice().sort((a, b) => Math.abs(b.result.score[0] - b.result.score[1]) - Math.abs(a.result.score[0] - a.result.score[1]));
  for (const g of done.slice(0, 2)) {
    const winT = g.result.winner; const loseT = winT === g.home ? g.away : g.home;
    const mvp = L.players[g.result.mvp];
    if (mvp && !mvp.me && rnd() < 0.8) {
      const ko = g.result.lines?.[mvp.pid]?.[1] || 0;
      const lenz = rnd() < 0.45;
      const text = fillIn(T.flex[Math.floor(rnd() * T.flex.length)], { opp: L.teams[loseT].name, ko, s: ko === 1 ? '' : 's' });
      made.push(add(L, { app: lenz ? 'lenz' : 'chirp', kind: 'flex', ...by(mvp, winT), text, photo: lenz ? PHOTOS.win[Math.floor(rnd() * PHOTOS.win.length)] : null, likes: likesFor(mvp, rnd, 1.2),
        answers: rnd() < 0.6 ? [{ who: FANS[Math.floor(rnd() * FANS.length)], text: rnd() < 0.75 ? `${mvp.name} different 🔥` : `${L.teams[loseT].abbr} in shambles` }] : [] }));
    }
    if (rnd() < 0.35) {
      const st = loudest(L, loseT);
      if (st) made.push(add(L, { app: 'chirp', kind: 'loss', ...by(st, loseT), text: fillIn(T.loss[Math.floor(rnd() * T.loss.length)], { opp: L.teams[winT].name }), likes: likesFor(st, rnd, 0.6) }));
    }
  }

  // 3. Call-outs before next week's biggest games (rivalries first).
  // Your next game draws talk more than most (that's what makes the feed
  // feel like it's about you): it goes first and is picked 65% of the time (v0.59.0: was 55%).
  const yt = yourTeam(L); const yf = yourFighter(L);
  const upcoming = nextGames(L).slice().sort((a, b) => R.heatOf(L, b.home, b.away) - R.heatOf(L, a.home, a.away));
  const mineG = upcoming.findIndex((g) => g.home === yt || g.away === yt);
  if (mineG > 0) upcoming.unshift(upcoming.splice(mineG, 1)[0]);
  let callouts = 0;
  for (const g of upcoming) {
    if (callouts >= 2) break;
    const big = R.isBigRivalry(g.home, g.away, L);
    const yours = g.home === yt || g.away === yt;
    if (!big && !(yours && rnd() < 0.65) && rnd() > 0.3) continue;
    let [a, b] = rnd() < 0.5 ? [g.home, g.away] : [g.away, g.home];
    // My Career: the other side calls you out (most of the time you're the target).
    const youCalled = yours && yf && yf.team != null && rnd() < 0.75;
    if (youCalled && a === yf.team) [a, b] = [b, a];
    const caller = loudest(L, a); const target = youCalled ? yf : starOf(L, b);
    if (!caller || !target) continue;
    const v = { t: target.name, tteam: L.teams[b].name, wk };
    const post = add(L, { app: 'chirp', kind: 'callout', ...by(caller, a), targetPid: target.pid, targetTeam: b, gameWeek: wk, rivalry: big,
      text: fillIn(T.callout[Math.floor(rnd() * T.callout.length)], v), likes: likesFor(caller, rnd, big ? 1.5 : 1) });
    const style = target.me ? 'waiting' : answerStyle(target, rnd); // your fighter answers when you do (replyCallout)
    post.style = style;
    if (style === 'waiting') { /* your call: see replyCallout */ }
    else if (style === 'quiet') post.answers.push({ who: FANS[Math.floor(rnd() * FANS.length)], text: fillIn(T.quiet[Math.floor(rnd() * T.quiet.length)], v) });
    else post.answers.push({ who: target.name, pid: target.pid, text: fillIn((style === 'clap' ? T.clap : T.laugh)[Math.floor(rnd() * (style === 'clap' ? T.clap : T.laugh).length)], v) });
    const nFans = 1 + Math.floor(rnd() * 2);
    for (let k = 0; k < nFans; k++) post.answers.push({ who: FANS[Math.floor(rnd() * FANS.length)], text: fillIn(T.fans[Math.floor(rnd() * T.fans.length)], v) });
    if (style === 'clap') { post.likes = Math.round(post.likes * 1.3); if (big) target.hype = Math.min(100, target.hype + 1); }
    made.push(post); callouts += 1;
    // Rivalry week on Lenz too: the other side posts a fight-night photo.
    if (big && rnd() < 0.6) {
      const ph = loudest(L, b);
      if (ph) made.push(add(L, { app: 'lenz', kind: 'rivalry', ...by(ph, b), targetTeam: a, gameWeek: wk, photo: PHOTOS.fight[Math.floor(rnd() * PHOTOS.fight.length)],
        text: fillIn(T.rivalLenz[Math.floor(rnd() * T.rivalLenz.length)], { opp: L.teams[a].name, wk }), likes: likesFor(ph, rnd, 1.3),
        answers: [{ who: FANS[Math.floor(rnd() * FANS.length)], text: fillIn(T.fans[Math.floor(rnd() * T.fans.length)], v) }] }));
    }
    // A coach weighs in before the big ones.
    if (big && rnd() < 0.5) {
      const ct = rnd() < 0.5 ? a : b; const opp = ct === a ? b : a;
      made.push(add(L, { app: 'chirp', kind: 'coach', ...coachBy(L, ct), text: fillIn(T.coachPre[Math.floor(rnd() * T.coachPre.length)], { opp: L.teams[opp].name }), likes: Math.round(300 + rnd() * 1500) }));
    }
  }

  // 3b. v0.58.0: a loaned card about to face the team that loaned him out.
  for (const g of nextGames(L)) {
    for (const [ti, opp] of [[g.home, g.away], [g.away, g.home]]) {
      for (const p of roster(L, ti)) {
        if (!p.loan || p.loan.from !== opp || p.me) continue;
        made.push(add(L, { app: 'chirp', kind: 'revenge', ...by(p, ti), targetTeam: opp, gameWeek: wk, text: fillIn(T.revenge[Math.floor(rnd() * T.revenge.length)], { opp: L.teams[opp].name, wk }), likes: likesFor(p, rnd, 1.4),
          answers: [{ who: FANS[Math.floor(rnd() * FANS.length)], text: fillIn(T.revengeFans[Math.floor(rnd() * T.revengeFans.length)], { opp: L.teams[opp].abbr }) }] }));
      }
    }
  }

  // 4. Posts aimed at nobody: training, days off, subtweets.
  const pool = Object.values(L.players).filter((p) => p.team != null && !p.retired && !p.me);
  for (let k = 0; k < 2; k++) {
    const p = pool[Math.floor(rnd() * pool.length)]; if (!p) break;
    const lenz = rnd() < 0.5;
    const kind = rnd() < 0.6 ? 'train' : 'off';
    made.push(add(L, lenz
      ? { app: 'lenz', kind: 'vibes', ...by(p, p.team), text: T.vibesPhoto[kind][Math.floor(rnd() * T.vibesPhoto[kind].length)], photo: PHOTOS[kind][Math.floor(rnd() * PHOTOS[kind].length)], likes: likesFor(p, rnd, 0.7) }
      : { app: 'chirp', kind: 'vibes', ...by(p, p.team), text: T.vibes[Math.floor(rnd() * T.vibes.length)], likes: likesFor(p, rnd, 0.5) }));
  }

  // 5. A coach after a big result.
  if (done[0] && rnd() < 0.5) {
    const g = done[0]; const win = rnd() < 0.5; const ti = win ? g.result.winner : (g.result.winner === g.home ? g.away : g.home);
    made.push(add(L, { app: 'chirp', kind: 'coach', ...coachBy(L, ti), text: (win ? T.coachWin : T.coachLoss)[Math.floor(rnd() * 2)], likes: Math.round(200 + rnd() * 900) }));
  }

  // 6. Your press conference: a fiery answer gets a response from the rival.
  const pr = L.user ? L.user.press : L.career?.press;
  const myTeam = L.user ? L.user.team : L.career ? L.players[L.career.pid]?.team : null;
  if (pr && !pr.skipped && pr.season === L.season && pr.week === L.week && !pr.answered && myTeam != null && pr.answers?.some((a) => a.tone === 'fiery' || a.tone === 'confident')) {
    pr.answered = true;
    const rv = (pr.ctx?.rival ?? nextGames(L).map((g) => (g.home === myTeam ? g.away : g.away === myTeam ? g.home : null)).find((x) => x != null));
    const p = rv != null ? loudest(L, rv) : null;
    if (p) made.push(add(L, { app: 'chirp', kind: 'press', ...by(p, rv), targetTeam: myTeam, text: T.press[Math.floor(rnd() * T.press.length)], likes: likesFor(p, rnd, 1.2),
      answers: [{ who: FANS[Math.floor(rnd() * FANS.length)], text: 'The press conference started a war 😭' }] }));
  }
  return made;
}

// Is a post about you? (your Dynasty team, or your My Career fighter)
export function aboutYou(L, p) {
  if (L.user) return p.team === L.user.team || p.targetTeam === L.user.team;
  const me = L.career ? L.players[L.career.pid] : null;
  return !!me && (p.pid === me.pid || p.targetPid === me.pid || (p.targetTeam === me.team && p.kind === 'press'));
}
export function mentionsYou(L, p) {
  if (L.user) return p.targetTeam === L.user.team && p.team !== L.user.team;
  const me = L.career ? L.players[L.career.pid] : null;
  return !!me && (p.targetPid === me.pid || (p.kind === 'press' && p.targetTeam === me.team));
}

// Put this week's best posts on a phone: anything about you first, then
// call-outs, then the most liked.
export function deliver(L, ph, posts) {
  if (!ph || !posts.length) return [];
  const rank = (p) => (aboutYou(L, p) ? 1000 : 0) + (p.kind === 'callout' ? 500 : p.kind === 'press' ? 600 : 0) + (p.likes || 0) / 100;
  const pickd = posts.slice().sort((a, b) => rank(b) - rank(a)).slice(0, TO_PHONE);
  const when = `Week ${L.week}`;
  for (const p of pickd) {
    if (p.app === 'lenz') lenzPost(ph, { who: p.who, cid: p.cid, photo: p.photo, caption: p.text, likes: p.likes, when, league: p.id, comments: p.answers.map((a) => ({ who: a.who, text: a.text })) });
    else chirp(ph, { who: p.who, handle: p.handle, cid: p.cid, icon: p.icon || null, text: p.text, likes: p.likes, when, league: p.id, mention: mentionsYou(L, p), verified: !!p.pid || !!p.coach, answers: p.answers.map((a) => ({ who: a.who, text: a.text })), replies: p.answers.length,
      pending: p.style === 'waiting' ? { type: 'callout', options: CALLOUT_REPLIES.map((o) => ({ id: o.id, tone: o.tone, text: o.text, hint: o.hint })) } : null });
  }
  return pickd;
}
// Settled call-outs update the copies already on the phone (the "told you"
// and "real quiet now" replies show up on the original post).
export function syncPhone(L, ph) {
  if (!ph) return;
  for (const x of [...(ph.feed || []), ...(ph.lenz || [])]) {
    if (!x.league) continue;
    const p = L.feed.find((y) => y.id === x.league);
    if (!p) { if (x.pending?.type === 'callout') x.pending = null; continue; }
    if (x.pending?.type === 'callout' && p.style !== 'waiting') x.pending = null; // the fight came and went
    const ans = p.answers.map((a) => ({ who: a.who, text: a.text }));
    if (x.answers && ans.length > x.answers.length) { x.answers = [...x.answers, ...ans.slice(x.answers.length)]; x.replies = Math.max(x.replies || 0, x.answers.length); }
    if (x.comments && ans.length > x.comments.length) x.comments = [...x.comments, ...ans.slice(x.comments.length)];
  }
}

// v0.57.0: My Career call-outs aimed at you. You answer on Chirp.
export const CALLOUT_REPLIES = [
  { id: 'clap', tone: 'hostile', text: 'Keep my name out your mouth. See you in the ring. 🥊', hint: '+3 Hype, +1 Clutch. Lose that fight and it costs you 3 Hype' },
  { id: 'laugh', tone: 'funny', text: 'Appreciate the free promo 😂', hint: '+2 Aura' },
  { id: 'ignore', tone: 'decline', text: '(Leave it on read)', hint: 'Coach likes the focus: trust +2' },
];
export function replyCallout(L, ph, phonePostId, optionId) {
  const x = (ph?.feed || []).find((y) => y.id === phonePostId);
  const post = x && L.feed.find((y) => y.id === x.league);
  const me = yourFighter(L); const o = CALLOUT_REPLIES.find((r) => r.id === optionId);
  if (!x || !post || !me || !o || post.style !== 'waiting') return null;
  const rnd = () => R.nextRand(L);
  post.style = optionId === 'ignore' ? 'quiet' : optionId === 'clap' ? 'clap' : 'laugh';
  const fan = { who: FANS[Math.floor(rnd() * FANS.length)], text: optionId === 'ignore' ? fillIn(T.quiet[Math.floor(rnd() * T.quiet.length)], { t: me.name }) : fillIn(T.fans[Math.floor(rnd() * T.fans.length)], { wk: post.gameWeek }) };
  if (optionId === 'ignore') { post.answers.unshift(fan); L.career.trust = Math.min(100, (L.career.trust ?? 50) + 2); }
  else {
    post.answers.unshift({ who: me.name, pid: me.pid, text: o.text }, fan);
    if (optionId === 'clap') { me.hype = Math.min(100, me.hype + 3); me.clutch = Math.min(100, (me.clutch || 50) + 1); post.yourClap = true; }
    else me.aura = Math.min(100, me.aura + 2);
  }
  x.pending = null;
  x.answers = [...(optionId === 'ignore' ? [] : [{ who: 'me', text: o.text }]), fan, ...(x.answers || [])];
  x.replies = (x.replies || 0) + x.answers.length;
  return optionId === 'clap' ? 'You clapped back. +3 Hype, +1 Clutch. Now back it up.' : optionId === 'laugh' ? 'Laughed it off. +2 Aura.' : 'Left it on read. The coach likes the focus: trust +2.';
}

// The magazine's Feed Watch: the last 3 weeks of the feed, read at issue time.
export function feedWatch(L, week) {
  migrate(L);
  const recent = L.feed.filter((p) => p.season === L.season && p.week > week - R.MAG_EVERY && p.week <= week);
  if (!recent.length) return null;
  const beefs = recent.filter((p) => p.kind === 'callout');
  const beef = beefs.slice().sort((a, b) => (b.answers.length * 400 + b.likes + (b.style === 'clap' ? 2000 : 0)) - (a.answers.length * 400 + a.likes + (a.style === 'clap' ? 2000 : 0)))[0] || null;
  const top = recent.slice().sort((a, b) => b.likes - a.likes)[0];
  const quiet = L.feed.filter((p) => p.kind === 'callout' && p.wentQuiet && p.season === L.season && p.gameWeek > week - R.MAG_EVERY && p.gameWeek <= week);
  const backed = L.feed.filter((p) => p.kind === 'callout' && p.backed && p.season === L.season && p.gameWeek > week - R.MAG_EVERY && p.gameWeek <= week);
  const pack = (p) => p && { who: p.who, cid: p.cid, team: p.team, text: p.text, likes: p.likes, reply: p.answers[0] ? { who: p.answers[0].who, text: p.answers[0].text } : null, style: p.style || null, targetTeam: p.targetTeam ?? null };
  return { posts: recent.length, callouts: beefs.length, beef: pack(beef), top: pack(top), quiet: quiet.map((p) => ({ who: p.who, team: p.team, targetTeam: p.targetTeam })), backed: backed.map((p) => ({ who: p.who, team: p.team, targetTeam: p.targetTeam })) };
}

// The phone that's in play: Dynasty's (L.phone) or your fighter's (L.career.phone).
export const phoneIn = (L) => (L.user ? L.phone : L.career?.phone) || null;
R.hooks.afterWeekFeed = (L, games) => {
  const posts = weekly(L, games);
  const ph = phoneIn(L);
  if (ph) { syncPhone(L, ph); deliver(L, ph, posts); }
  return posts;
};
R.hooks.feedWatch = (L, week) => feedWatch(L, week);
