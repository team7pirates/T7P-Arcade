// DYNASTY: the phone (v0.18.0). The story engine, no screen code; the screen
// is core/phone-ui.js.
//
// After every week:
//   - GM calls (as texts): other GMs offer trades before the deadline (after
//     Week 8). Some offers move a draft pick: a contender may give you its
//     pick to get your better card, and a rebuild may want your pick for a
//     veteran. Accept, or pass. An offer is good for one week.
//   - Shop your pick: text the League Office and next week a GM calls about it.
//   - Team chat: text your squad before the next game. HYPE (+3 Aura),
//     FOCUS (+3 Clutch) or LET LOOSE (+2 Power), for the next game only.
//   - After a win, the losing coach texts you. GLOAT (+2 Chaos next game) or
//     show RESPECT (+2 Aura next game).
//   - Matchup (core/phone-dating.js): a date is +2 Aura next game.
// Phone boosts only count for the next game and stack to +5 a stat.
//   - v0.25.0: fans post about your games on Chirp (the bird app). When one
//     @s your team you can answer: HYPE THE FANS (+1 Aura next game) or CLAP
//     BACK (+1 Chaos). Wins go up on Lenz, and your fighters send Boo snaps.
//     Texts stay in Messages.

import * as CT from './coach-types.js';
import * as R from './dynasty-rules.js';
import * as O from './dynasty-off.js';
import { basePhone, pick, fresh, fillIn, say, mine, back, sys, note, trim, chirp, lenzPost, snap, answerPost } from '../core/phone-core.js';
import * as D from '../core/phone-dating.js';
import * as T from './dynasty-tamper.js';
import { pickPhoto, captionFor } from '../core/phone-scenes.js';
import { streakOf } from '../core/phone-core.js';

export const CHAT_BOOST = 3;
export const POWER_BOOST = 2; // v0.36.0: LET LOOSE is now +2 Power (Power counts for more).
export const COACH_BOOST = 2;
export const DATE_BOOST = 2;
export const OFFER_CHANCE = 0.3;

const GM_FIRST = ['Darnell', 'Keiko', 'Marco', 'Priya', 'Hank', 'Sofia', 'Tariq', 'Mei', 'Owen', 'Lucia', 'Rashad', 'Yuki', 'Gus', 'Imani', 'Viktor', 'Noor', 'Cal', 'Hana', 'Reggie', 'Ines'];
const GM_LAST = ['Cole', 'Fujita', 'Russo', 'Shah', 'Briggs', 'Alves', 'Haddad', 'Lin', 'Pratt', 'Moreno', 'Grant', 'Mori', 'Kent', 'Okoye', 'Petrov', 'Aziz', 'Boone', 'Ito', 'Hayes', 'Duarte'];
export const gmName = (t) => `${GM_FIRST[t.i % GM_FIRST.length]} ${GM_LAST[(t.i * 7 + 3) % GM_LAST.length]}`;

const SQUAD_OPENERS = ['Coach, the whole squad is in the chat. Talk to us.', 'Film session done. Anything before {opp}?', '{opp} said we\'re soft. Your move, coach.', 'Last practice before {opp}. Words?', 'Coach, big one this week. Say something.', 'Group chat is quiet. Hype us up, coach.', 'We\'re locked in. What\'s the message for {opp}?', 'Coach. {opp} are talking. Your call.'];
const HYPE = ['This is our league. Fight like it.', 'Every camera in the arena is on us. Smile, then win.', 'Make them regret showing up.', 'Nobody in this league wants to see us. Let\'s go!', 'We are the main event. Act like it.', 'They came to watch us. Give them a show.'];
const FOCUS = ['Win the first round and the rest follows.', 'Trust the matchups. Trust each other.', 'One fight at a time. No highlights, just wins.', 'Stick to the game plan. Win your matchup.', 'Heads down. Every round counts.', 'Discipline wins this one. Stay sharp.'];
const LOOSE = ['Hit them hard and early. Make them feel it.', 'Full power from the first bell. No holding back.', 'Bully them tonight. Every exchange.', 'Swing heavy. They can\'t take what we bring.', 'Power game tonight. Run right through them.', 'Turn it all the way up. Nobody walks out of there standing.'];
const SQUAD_BACK = ['Heard 🗣️', 'We got you coach', 'Running through walls rn', '💯', '🔥🔥🔥', 'LET\'S GOOO', 'Say less coach 💪', 'Locked in.', '🫡'];
const LOSER = ['Your fighters showed up today. Mine didn\'t.', 'Well coached. I\'ll be studying that tape.', 'We\'ll get you in the rematch.', 'Good win. We\'ll see you again.', 'You got us this time.', 'Enjoy it. Next time is different.', 'Respect. Your squad came ready.'];
const GLOAT = ['Maybe take notes next time.', 'Tell your owner I said hi.', 'Rough day at the office, huh?', 'Tell your fighters to get used to it.', 'Same time next season?', 'We didn\'t even need the swap.'];
const RESPECT = ['Your team made it close. Good luck the rest of the way.', 'Thanks for a clean fight.', 'Respect. See you down the road.', 'Good game, coach. Your squad made us earn it.', 'Respect. That was a real fight.', 'GG. Tough team you have.'];

function phoneOf(L) {
  if (!L.phone) L.phone = basePhone({ offers: [] });
  if (!L.phone.offers) L.phone.offers = [];
  if (L.phone.followers == null) L.phone.followers = 4000 + Math.floor(Math.random() * 3000);
  return L.phone;
}
const mineTeam = (L) => L.teams[L.user.team];
// A number that goes up every week, for the no-repeat rule (a line won't come back for 2 weeks).
export const nowOf = (L) => L.season * 20 + R.gameWeek(L);
const line = (L, arr) => fresh(phoneOf(L), arr, Math.random, nowOf(L));
const roster = (L, t) => t.roster.map((pid) => L.players[pid]);

// Set up the phone the first time it opens in a save.
export function ensure(L) {
  const ph = phoneOf(L);
  if (!ph.welcomed) {
    ph.welcomed = true;
    officeEvent(L, true);
    squadEvent(L);
  }
  return ph;
}

// ---------- Boosts for the next game ----------
export function addBoost(L, stat, n) {
  const wk = R.gameWeek(L);
  let b = L.user.phoneBoost;
  if (!b || b.season !== L.season || b.week !== wk) b = L.user.phoneBoost = { season: L.season, week: wk, power: 0, aura: 0, clutch: 0, chaos: 0 };
  b[stat] = Math.min(stat === 'power' ? POWER_BOOST : R.PHONE_BOOST_MAX, (b[stat] || 0) + n);
}
export function boostText(L) {
  const b = R.phoneBoostNow(L);
  if (!b) return null;
  const parts = ['power', 'aura', 'clutch', 'chaos'].filter((k) => b[k]).map((k) => `+${b[k]} ${k.toUpperCase()}`);
  return parts.length ? parts.join(' · ') : null;
}

// ---------- Draft picks ----------
// How much a team's pick is worth, by where that team sits right now (worst
// team picks first) and who's buying (rebuilds love picks).
export const projectedSlot = (L, ti) => O.projectedSlot(L, ti);
export const pickValue = (L, ti, forTeam) => O.pickValue(L, ti, forTeam);
export const pickLabel = (L, ti) => `${L.teams[ti].abbr} draft pick (projected No. ${projectedSlot(L, ti)})`;

// ---------- Trade offers ----------
const tv = (L, p, t) => O.tradeValue(L, p, t);
function legal(L, ti, give, get) {
  const ev = O.evaluateTrade(L, ti, give, get);
  return ev.margin != null; // blocked trades (series, injury, cap, deadline) have no margin
}
function buildOffer(L, rand, wantPick) {
  const me = mineTeam(L);
  const others = L.teams.filter((t) => t.i !== me.i);
  const myPicks = O.picksOwnedBy(L, me.i);
  const mineP = roster(L, me).filter((p) => p.injury <= 0);
  for (let tries = 0; tries < 12; tries++) {
    const t = pick(others, rand);
    const theirs = roster(L, t).filter((p) => p.injury <= 0);
    const theirPick = O.pickOwner(L, t.i) === t.i ? t.i : null;
    // Which kind of call: a rebuild shopping for your pick, a contender
    // buying your card with its pick, or a straight swap.
    let kind = 'swap';
    if ((wantPick || t.stage === 'rebuild') && myPicks.length && rand() < (wantPick ? 1 : 0.5)) kind = 'sell';
    else if (t.stage === 'contender' && theirPick != null && rand() < 0.5) kind = 'buy';
    const cands = [];
    for (const y of mineP) {
      for (const x of theirs) {
        if (!legal(L, t.i, [y.pid], [x.pid])) continue;
        const their = tv(L, y, t) - tv(L, x, t);
        const myGain = tv(L, x, me) - tv(L, y, me);
        if (kind === 'swap' && their >= 2 && myGain >= 0 && x.power >= y.power - 3) cands.push({ give: [y.pid], get: [x.pid], score: myGain + rand() * 3 });
        if (kind === 'buy') {
          const pv = pickValue(L, theirPick, t); const pvMe = pickValue(L, theirPick, me);
          if (their - pv >= 1 && myGain + pvMe >= -3 && y.power > x.power) cands.push({ give: [y.pid], get: [x.pid], pickTi: theirPick, pickTo: me.i, score: myGain + pvMe + rand() * 3 });
        }
        if (kind === 'sell') {
          const pt = myPicks.includes(me.i) ? me.i : myPicks[0];
          const pv = pickValue(L, pt, t); const pvMe = pickValue(L, pt, me);
          if (their + pv >= 1 && myGain - pvMe >= -4 && x.power > y.power) cands.push({ give: [y.pid], get: [x.pid], pickTi: pt, pickTo: t.i, score: myGain - pvMe + rand() * 3 });
        }
      }
    }
    if (!cands.length) continue;
    cands.sort((a, b) => b.score - a.score);
    const c = cands[Math.floor(rand() * Math.min(3, cands.length))];
    return { id: 0, ti: t.i, kind, ...c, season: L.season, week: L.week, phase: L.phase };
  }
  return null;
}
function offerText(L, o) {
  const t = L.teams[o.ti];
  const y = L.players[o.give[0]]; const x = L.players[o.get[0]];
  const hi = `It's ${gmName(t)}, GM of the ${t.name}.`;
  if (o.kind === 'buy') return `${hi} We're making a run. ${y.name} for ${x.name} AND our draft pick (projected No. ${projectedSlot(L, o.pickTi)}). Deal?`;
  if (o.kind === 'sell') return `${hi} I hear your pick is available. ${x.name} is yours for ${y.name} plus your ${o.pickTi === L.user.team ? '' : `${L.teams[o.pickTi].abbr} `}pick (projected No. ${projectedSlot(L, o.pickTi)}).`;
  return `${hi} I like ${y.name}. Straight up for ${x.name}? Both cards ready to go.`;
}
function offerHint(L, o) {
  const y = L.players[o.give[0]]; const x = L.players[o.get[0]];
  const pk = o.pickTi != null ? ` ${o.pickTo === L.user.team ? '+ you get' : '+ you send'} the ${L.teams[o.pickTi].abbr} pick` : '';
  return `Send ${y.name} (${y.role}, ${y.power}) · get ${x.name} (${x.role}, ${x.power})${pk}`;
}
function offerEvent(L, rand, wantPick = false) {
  const ph = phoneOf(L);
  const o = buildOffer(L, rand, wantPick);
  if (!o) return false;
  o.id = ph.seq++;
  ph.offers.unshift(o); ph.offers = ph.offers.slice(0, 12);
  const t = L.teams[o.ti];
  const th = say(ph, { key: `gm-${t.i}`, name: `${gmName(t)} (${t.abbr} GM)`, kind: 'gm', icon: '📞' }, offerText(L, o));
  th.pending = { type: 'trade', offer: o.id, options: [
    { id: 'accept', tone: 'accept', text: 'Done. Send the paperwork.', hint: offerHint(L, o) },
    { id: 'decline', tone: 'decline', text: 'I\'ll pass for now.', hint: 'Nothing changes' },
  ] };
  note(ph, 'Trade call', `${t.name} want to make a deal`, 'msg', th.key);
  return true;
}
// Offers last one week.
function expireOffers(L) {
  const ph = phoneOf(L);
  for (const th of ph.threads) {
    if (th.pending?.type !== 'trade') continue;
    const o = ph.offers.find((x) => x.id === th.pending.offer);
    if (!o || o.phase !== L.phase || (L.phase === 'season' && (o.season !== L.season || o.week < L.week - 1)) || !O.tradeOpen(L)) { th.pending = null; sys(th, 'Offer expired.'); }
  }
}

// ---------- League office: shop your pick ----------
function officeEvent(L, first = false) {
  const ph = phoneOf(L);
  if (!O.tradeOpen(L) || !O.picksOwnedBy(L, L.user.team).length) return;
  const th = say(ph, { key: 'office', name: 'AFL League Office', kind: 'office', icon: '🏛️' }, first
    ? `Welcome to the AFL. GMs will call you here with trades until the deadline (after Week ${R.TRADE_DEADLINE}). Want us to let them know your draft pick is available?`
    : 'Still want your draft pick on the market?');
  th.pending = { type: 'shop', options: [
    { id: 'shop', tone: 'accept', text: 'Yes. Shop my pick.', hint: 'A GM calls about your pick next week' },
    { id: 'quiet', tone: 'decline', text: 'Keep it quiet.', hint: 'No pick calls unless a GM asks' },
  ] };
}

// ---------- Team chat ----------
function squadEvent(L) {
  const ph = phoneOf(L);
  const me = mineTeam(L);
  const ps = roster(L, me).filter((p) => p.injury <= 0);
  if (!ps.length) return;
  const g = L.phase === 'playoffs' ? R.playoffGameForUser(L) : R.userGame(L);
  if (!g) return;
  const opp = L.teams[g.home === me.i ? g.away : g.home];
  const p = pick(ps, Math.random);
  const th = say(ph, { key: 'squad', name: `${me.name} squad`, kind: 'team', icon: '👥' }, `${p.name}: ${fillIn(line(L, SQUAD_OPENERS), { opp: opp.name })}`);
  th.pending = { type: 'squad', week: R.gameWeek(L), season: L.season, options: [
    { id: 'hype', tone: 'hype', text: line(L, HYPE), hint: `+${CHAT_BOOST} Aura for your fighters next game` },
    { id: 'focus', tone: 'focus', text: line(L, FOCUS), hint: `+${CHAT_BOOST} Clutch next game` },
    { id: 'loose', tone: 'power', text: line(L, LOOSE), hint: `+${POWER_BOOST} Power next game` },
  ] };
}

// ---------- After a win: the other coach ----------
function coachEvent(L, g) {
  const ph = phoneOf(L);
  const u = L.user.team;
  if (!g?.result || g.result.winner !== u) return;
  const ti = g.home === u ? g.away : g.home; const t = L.teams[ti];
  const th = say(ph, { key: `coach-${ti}`, name: `${t.coachName || 'Coach'} (${t.abbr} coach)`, kind: 'coach', icon: '🧢', persona: CT.typeOf(t).persona }, line(L, LOSER));
  th.pending = { type: 'coach', options: [
    { id: 'gloat', tone: 'gloat', text: line(L, GLOAT), hint: `+${COACH_BOOST} Chaos next game (your squad saw that)` },
    { id: 'respect', tone: 'respect', text: line(L, RESPECT), hint: `+${COACH_BOOST} Aura next game` },
  ] };
}

// ---------- v0.25.0: Chirp, Lenz and Boo ----------
const FAN_HANDLES = ['@CouchCoachAFL', '@ArenaRatTV', '@RealityCheckAFL', '@BracketBrain', '@SeasonTicketSam', '@AFLBarbershop', '@HotTakeHana', '@FilmRoomFrank', '@TopRopeTalk', '@NoCapStats'];
const WIN_POSTS = ['{tag} looked unstoppable today. {score} over {opp}.', 'Somebody check on {opp}. {tag} did not play nice.', '{tag} are the real deal and I\'m tired of pretending they aren\'t.', 'That {score} win was a statement. {tag} 🔥', 'Coach of the year talk starts NOW. {tag}', 'Every week {tag} find a new way to win.'];
const LOSS_POSTS = ['{tag} lost to {opp}?? Fire somebody.', '{score}. I need a minute. {tag}', '{tag} fans, we don\'t talk about this one.', 'Overrated. {tag} folded against {opp}.', 'That lineup was a choice, {tag}.', 'Rough night for {tag}. Bounce back or bust.'];
const NEUTRAL = ['Power rankings are a joke this week. Fight me.', 'This league is so much fun right now.', 'Who\'s winning the Grail? Wrong answers only.', 'Trade deadline brain is taking over.', 'Best fight of the week was not even close.', 'Somebody tell me why the refs keep calling it early.'];
const FAN_LOVE = ['Been rocking with {tag} since day one 💜', '{tag} got the best squad in the league no debate', 'I\'d run through a wall for this team. {tag}', 'Front row next home game. {tag} let\'s gooo'];
const FAN_HATE = ['{tag} are a one-season wonder.', 'Can\'t wait for {tag} to fall off.', '{tag} fans are the loudest and the wrongest.', 'Lucky. Every. Week. {tag}'];
const HYPE_FANS = ['Love you all. See you at the next one. 💜', 'This team plays for you. Keep showing up.', 'Best fans in the AFL. Simple as that.'];
const CLAP_BACK = ['Check the standings and get back to me.', 'Save this post. You\'ll want to delete it later.', 'Keep watching. I know you will.'];
// v0.60.0: a hater gets hater answers; a fan gets fan answers (thanking a
// hater read wrong).
const LAUGH_HATER = ['😂 Appreciate the views.', 'One-season wonder? Count again.', 'Noted. See you after the next win. 😂'];
const PUMP_FANS = ['Get loud next game. We feed off it. 🔊', 'Bring a friend next home game. Let\'s fill it up. 🔊', 'Run it back with us. 🔊'];
const REPLY_FX = {
  hype: { stat: 'aura', fol: 120, back: ['!!! 😭💜', 'COACH NOTICED ME 😭', 'framing this reply 💜'] },
  pump: { stat: 'chaos', fol: 90, back: ['LET\'S GOOO 🔊', 'say less 🔊🔊', 'I\'ll be the loudest one there'] },
  laugh: { stat: 'aura', fol: 100, back: ['whatever 🙄', 'we\'ll see 🙄', 'enjoy it while it lasts'] },
  clap: { stat: 'chaos', fol: 60, back: ['ok coach chill 💀', 'touched a nerve huh 😂', 'screenshot taken 📸'] },
  ignore: { stat: null, fol: 0, back: null },
};
// v0.35.0: posts only on big moments, at most one from your team a week.
const LENZ_BIG = { playoff: ['Playoff win. Survive and advance. 📸', 'One step closer to the Grail. 🏆', 'Playoff nights hit different.'],
  upset: ['Nobody picked us. We noticed. 🤫', 'Upset? Not to us. ✅', 'Tell the power rankings to update. 📈'],
  streak: ['{n} straight. Don\'t wake us up. 🔥', 'Win streak: {n}. Locker room was loud tonight.', '{n} in a row. Statement. 💯'] };
// v0.36.0: snaps come with a real photo; v0.60.0: the caption follows the photo (captionFor).
let lz; let sp; // v0.60.0: photo ids picked for posts (captions follow the photo)
export const SNAP_STREAK_AURA = 1; // v0.36.0: a 3+ snap streak: +1 Aura next game per snap back
const tagOf = (t) => `@${t.abbr}AFL`;
function socialAfterGame(L, g) {
  const ph = phoneOf(L); const me = mineTeam(L); const rand = Math.random;
  const when = L.phase === 'playoffs' ? 'Playoffs' : `Week ${R.gameWeek(L) - 1 || 1}`;
  if (g?.result) {
    const won = g.result.winner === me.i;
    const opp = L.teams[g.home === me.i ? g.away : g.home];
    const s = g.result.score; const sc = g.home === me.i ? s : [s[1], s[0]];
    const v = { tag: tagOf(me), opp: opp.name, score: `${sc[0]}-${sc[1]}` };
    chirp(ph, { who: pick(FAN_HANDLES, rand), text: fillIn(line(L, won ? WIN_POSTS : LOSS_POSTS), v), likes: 40 + Math.floor(rand() * 900), when });
    if (rand() < 0.6) chirp(ph, { who: pick(FAN_HANDLES, rand), text: fillIn(line(L, won ? LOSS_POSTS : WIN_POSTS), { ...v, tag: tagOf(opp), opp: me.name }), likes: 10 + Math.floor(rand() * 300), when });
    ph.followers = Math.max(0, ph.followers + (won ? 250 + Math.floor(rand() * 400) : -Math.floor(rand() * 150)));
    const wk = `${L.season}:${R.gameWeek(L)}`;
    if (L.phase !== 'playoffs') ph.winRun = won ? (ph.winRun || 0) + 1 : 0;
    const big = !won ? null : L.phase === 'playoffs' ? 'playoff' : opp.w > me.w + 1 ? 'upset' : [3, 5, 8].includes(ph.winRun) ? 'streak' : null;
    if (big && (big === 'playoff' || ph.lenzWeek !== wk)) {
      const best = roster(L, me).filter((p) => p.portrait).sort((a, b) => (b.ovr || b.power || 0) - (a.ovr || a.power || 0));
      const star = best.length ? pick(best.slice(0, 4), rand) : null;
      if (star) {
        ph.lenzWeek = wk;
        lenzPost(ph, { who: me.name, cid: star.cid, photo: pickPhoto(ph, big === 'upset' ? 'fight' : 'win', rand), caption: `${pick(LENZ_BIG[big], rand).replace('{n}', ph.winRun)} ${star.name} vs ${opp.name}.`, likes: Math.round(ph.followers * (0.06 + rand() * 0.05)), when, mine: true, verified: true,
          comments: [{ who: pick(FAN_HANDLES, rand), text: fillIn(pick(FAN_LOVE, rand), v) }] });
      }
    }
    // Now and then a teammate posts about their week (training, food, a day off).
    if (ph.lenzWeek !== wk && L.phase !== 'playoffs' && rand() < 0.25) {
      const ps = roster(L, me).filter((p) => p.portrait);
      const p = ps.length ? pick(ps, rand) : null;
      if (p) {
        ph.lenzWeek = wk;
        const type = pick(['train', 'train', 'eat', 'off', 'fight'], rand);
        lenzPost(ph, { who: p.name, cid: p.cid, photo: (lz = pickPhoto(ph, type, rand)), caption: captionFor(lz, 'lenz', rand), likes: Math.round(ph.followers * (0.02 + rand() * 0.03)) + 30, when, verified: (p.ovr || p.power || 0) >= 85 });
      }
    }
    // One fan @s you directly.
    if (rand() < 0.7) {
      const hater = !won ? rand() < 0.7 : rand() < 0.35;
      const p = chirp(ph, { who: pick(FAN_HANDLES, rand), text: fillIn(line(L, hater ? FAN_HATE : FAN_LOVE), v), likes: 5 + Math.floor(rand() * 200), when, mention: true, hater });
      p.pending = { type: hater ? 'hater' : 'fan', season: L.season, week: R.gameWeek(L), options: hater ? [
        { id: 'laugh', tone: 'funny', text: line(L, LAUGH_HATER), hint: '+1 Aura for your fighters next game' },
        { id: 'clap', tone: 'hostile', text: line(L, CLAP_BACK), hint: '+1 Chaos next game' },
        { id: 'ignore', tone: 'decline', text: 'Ignore it.', hint: 'Nothing happens' },
      ] : [
        { id: 'hype', tone: 'hype', text: line(L, HYPE_FANS), hint: '+1 Aura for your fighters next game' },
        { id: 'pump', tone: 'hype', text: line(L, PUMP_FANS), hint: '+1 Chaos next game' },
      ] };
    }
  } else if (rand() < 0.5) chirp(ph, { who: pick(FAN_HANDLES, rand), text: line(L, NEUTRAL), likes: 20 + Math.floor(rand() * 400), when });
  const top = (L.news || [])[0];
  if (top && top.title && top.title !== ph.lastNewsChirp) { ph.lastNewsChirp = top.title; chirp(ph, { who: '@AFL', text: top.title, likes: 800 + Math.floor(rand() * 4000), when, verified: true }); }
  // A fighter sends a snap.
  if (rand() < 0.45) {
    const ps = roster(L, me).filter((p) => p.portrait && p.injury <= 0);
    // Half the time it's someone you already have a streak with.
    const streaky = ps.filter((p) => streakOf(ph, `snap-${p.pid}`));
    const p = streaky.length && rand() < 0.5 ? pick(streaky, rand) : ps.length ? pick(ps, rand) : null;
    const type = pick(['off', 'train', 'fight', 'eat'], rand);
    if (p) snap(ph, { from: p.name, cid: p.cid, key: `snap-${p.pid}`, photo: (sp = pickPhoto(ph, type, rand)), caption: captionFor(sp, 'snap', rand), when });
  }
  // Old mentions you didn't answer close after a week.
  for (const x of ph.feed || []) if (x.pending && (x.pending.season !== L.season || x.pending.week < R.gameWeek(L))) x.pending = null;
}
export function replyPost(L, id, optionId) {
  const ph = phoneOf(L);
  const p = (ph.feed || []).find((x) => x.id === id);
  if (!p || !p.pending) return null;
  const o = p.pending.options.find((x) => x.id === optionId);
  if (!o) return null;
  const fx = REPLY_FX[o.id] || REPLY_FX.clap;
  if (!fx.stat) { p.pending = null; return null; }
  addBoost(L, fx.stat, 1);
  ph.followers += fx.fol;
  answerPost(ph, id, o.text, fx.back[Math.floor(Math.random() * fx.back.length)], p.who);
  return `+1 ${fx.stat[0].toUpperCase()}${fx.stat.slice(1)} next game.`;
}

// ---------- After each week (hooked into endWeek) ----------
export function afterWeek(L, games) {
  if (!L.user) return;
  const ph = phoneOf(L);
  if (!ph.welcomed) { ensure(L); return; }
  const rand = Math.random;
  expireOffers(L);
  // v0.35.0: fewer texts. At most 2 new ones a week from the optional events.
  const u0 = ph.unread || 0; const room = () => (ph.unread || 0) - u0 < 2;
  const g = games?.find((x) => x.home === L.user.team || x.away === L.user.team);
  if (rand() < 0.3) coachEvent(L, g);
  socialAfterGame(L, g);
  if (O.tradeOpen(L)) {
    if (ph.shop) { if (offerEvent(L, rand, true)) ph.shop = false; }
    else if (room() && rand() < OFFER_CHANCE) offerEvent(L, rand);
    if (L.week === 4 && !ph.shop) officeEvent(L);
  }
  if (room() && rand() < 0.35) squadEvent(L);
  if (D.dating(ph).matches.length) D.refreshPrompts(ph, dateCtx(L));
  trim(ph);
}
// The off-season, until draft day: a GM may call at each step.
export function offseasonOffer(L) {
  if (!L.user || !O.tradeOpen(L)) return false;
  phoneOf(L); expireOffers(L);
  return Math.random() < 0.55 ? offerEvent(L, Math.random) : false;
}
// After a playoff game the user is still alive in.
export function afterPlayoffGame(L, g) {
  if (!L.user || !L.phone) return;
  if (Math.random() < 0.4) coachEvent(L, g);
  socialAfterGame(L, g);
  if (L.playoffs && L.playoffs.champion == null && Math.random() < 0.5) squadEvent(L);
}

// v0.36.0: a 3+ snap streak with a teammate: +1 Aura for your team next game.
export function onSnapStreak(L, n) {
  if (!L.user || (L.phase !== 'season' && L.phase !== 'playoffs')) return null;
  addBoost(L, 'aura', SNAP_STREAK_AURA);
  return `+${SNAP_STREAK_AURA} Aura for your team next game.`;
}
export const dateCtx = (L) => ({ mode: 'dynasty', rand: Math.random, now: nowOf(L), turn: `s${L.season}w${R.gameWeek(L)}`, turnLabel: 'week', where: 'the AFL broadcast', when: 'game', perk: `+${DATE_BOOST} Aura for your team next game` });
export function onDate(L) { addBoost(L, 'aura', DATE_BOOST); }

// ---------- Replies ----------
export function reply(L, key, optionId) {
  const ph = phoneOf(L);
  const th = ph.threads.find((x) => x.key === key);
  if (!th || !th.pending) return null;
  const p = th.pending; const o = p.options.find((x) => x.id === optionId);
  if (!o) return null;
  mine(th, o.text); th.pending = null;
  // v0.29.0: off-season tampering.
  if (p.type === 'tamper') return T.reply(L, th, L.players[p.pid], o);
  if (p.type === 'tampered') return T.replyTampered(L, th, p, o);
  if (p.type === 'squad') {
    if (p.season !== L.season || p.week !== R.gameWeek(L)) { sys(th, 'That game already happened.'); return 'Too late for that game.'; }
    const stat = { hype: 'aura', focus: 'clutch', loose: 'power' }[o.id];
    const n = stat === 'power' ? POWER_BOOST : CHAT_BOOST;
    addBoost(L, stat, n);
    back(th, line(L, SQUAD_BACK));
    sys(th, `+${n} ${stat.toUpperCase()} for your fighters next game.`);
    return `+${n} ${stat[0].toUpperCase()}${stat.slice(1)} next game.`;
  }
  if (p.type === 'coach') {
    const stat = o.id === 'gloat' ? 'chaos' : 'aura';
    addBoost(L, stat, COACH_BOOST);
    back(th, o.id === 'gloat' ? '...We\'ll remember that.' : 'Appreciate that, coach.');
    return `+${COACH_BOOST} ${stat[0].toUpperCase()}${stat.slice(1)} next game.`;
  }
  if (p.type === 'shop') {
    ph.shop = o.id === 'shop';
    back(th, ph.shop ? 'Done. Expect a call next week.' : 'Understood.');
    return ph.shop ? 'Your pick is on the market.' : null;
  }
  if (p.type === 'trade') {
    const off = ph.offers.find((x) => x.id === p.offer);
    if (o.id !== 'accept') { back(th, 'Your call. Phone\'s always on.'); if (off) off.status = 'declined'; return 'Offer declined.'; }
    const res = accept(L, off);
    if (!res.ok) { back(th, `Hold on, that doesn't work anymore: ${res.why}`); return res.why; }
    back(th, 'Pleasure doing business. 🤝');
    sys(th, res.text);
    return res.text;
  }
  return null;
}

export function accept(L, off) {
  if (!off) return { ok: false, why: 'The offer is gone.' };
  const me = L.user.team;
  if (!O.tradeOpen(L)) return { ok: false, why: 'trades are closed right now.' };
  if (off.give.some((pid) => L.players[pid]?.team !== me) || off.get.some((pid) => L.players[pid]?.team !== off.ti)) return { ok: false, why: 'one of those cards has moved.' };
  if (!legal(L, off.ti, off.give, off.get)) return { ok: false, why: 'the league won\'t approve it (series limit, injury or cap).' };
  if (off.pickTi != null) {
    const from = off.pickTo === me ? off.ti : me;
    if (O.pickOwner(L, off.pickTi) !== from) return { ok: false, why: 'that pick isn\'t theirs to trade anymore.' };
  }
  if ((off.phase || 'season') !== L.phase) return { ok: false, why: 'that offer is from before the season ended.' };
  O.doTrade(L, me, off.ti, off.give, off.get);
  let text = `Trade done: ${off.get.map((pid) => L.players[pid].name).join(' + ')} join the ${L.teams[me].name}.`;
  if (off.pickTi != null) {
    L.pickOwner = L.pickOwner || {};
    L.pickOwner[off.pickTi] = off.pickTo;
    const to = L.teams[off.pickTo];
    L.news.unshift({ week: L.week, kind: 'TRADE', team: off.pickTo, title: `${to.name} get the ${L.teams[off.pickTi].abbr} draft pick`, text: 'Part of a deal made over the phone.' });
    text += off.pickTo === me ? ` You also get the ${L.teams[off.pickTi].abbr} draft pick.` : ` The ${L.teams[off.pickTi].abbr} pick goes to the ${L.teams[off.ti].name}.`;
  }
  off.status = 'done';
  return { ok: true, text };
}

R.hooks.afterWeekPhone = afterWeek;
// v0.35.0: the season's big posts. A Grail photo when you win it all, and a
// GPT trophy photo when one of your fighters is the GPT.
R.hooks.seasonRowPhone = (L, row) => {
  if (!L.user || !L.phone) return;
  const ph = phoneOf(L); const me = L.teams[L.user.team]; const rand = Math.random;
  const when = `Season ${row.season}`;
  if (row.champion === me.i) {
    const best = roster(L, me).filter((p) => p.portrait).sort((a, b) => (b.ovr || b.power || 0) - (a.ovr || a.power || 0));
    lenzPost(ph, { who: me.name, cid: best[0]?.cid ?? null, photo: 'grail-trophy', caption: `CHAMPIONS. The Celestial Grail is ours. 🏆 ${row.score[0]}–${row.score[1]}.`, likes: Math.round(ph.followers * 0.25) + 500, when, mine: true, verified: true,
      comments: [{ who: pick(FAN_HANDLES, rand), text: 'WE DID IT 😭🏆' }, { who: pick(FAN_HANDLES, rand), text: 'Dynasty. Say it with me.' }] });
  }
  const gpt = L.players[row.prodigy];
  if (gpt && gpt.team === me.i) {
    lenzPost(ph, { who: gpt.name, cid: gpt.cid ?? null, photo: 'gpt-trophy', caption: `GPT. Thank you ${me.name}, thank you coach. 🙏`, likes: Math.round(ph.followers * 0.15) + 300, when, mine: true, verified: true,
      comments: [{ who: pick(FAN_HANDLES, rand), text: 'Deserved. Best in the league.' }] });
  }
};
R.hooks.tamperWindow = (L) => { phoneOf(L); T.openWindow(L); };

// ---------- v0.61.0: ask questions without AI ----------
const ASK_GM = [
  { id: 'need', ask: true, tone: 'ask', text: 'What are you looking for?' },
  { id: 'want', ask: true, tone: 'ask', text: 'Who on my team do you like?' },
];
const ASK_PLAYER = [
  { id: 'feel', ask: true, tone: 'ask', text: 'How you feeling?' },
  { id: 'deal', ask: true, tone: 'ask', text: 'You happy with your contract?' },
  { tone: 'hype', text: 'Caught your last game. You\'ve been playing great 🔥' },
];
export function asks(L, t) {
  if (!L?.user) return null;
  if (String(t.key).startsWith('gm-')) return ASK_GM;
  if (String(t.key).startsWith('p-')) { const p = L.players[Number(t.key.slice(2))]; return p && p.team === L.user.team ? ASK_PLAYER : null; }
  return null;
}
export function answer(L, t, q) {
  if (String(t.key).startsWith('gm-')) {
    const them = L.teams[Number(t.key.slice(3))]; if (!them) return null;
    if (!O.tradeOpen(L)) return `Nothing until trades open again. ${O.tradeClosedWhy(L)}`;
    if (q.id === 'need') {
      const five = R.aiStarters(L, them);
      const thin = R.ROLES.map((r) => [r, five.filter((p) => p.role === r).reduce((n, p) => Math.max(n, p.power), 0)]).sort((a, b) => a[1] - b[1])[0][0];
      const want = them.stage === 'rebuild' ? 'young cards with upside, cap space and draft picks' : them.stage === 'contender' ? 'Power right now, someone who wins us fights this season' : `a real ${thin}`;
      return `We're ${R.STAGE_LABEL[them.stage].toLowerCase()}. I want ${want}. Our weakest spot is ${thin}. Bring me something.`;
    }
    if (q.id === 'want') {
      const mine = L.teams[L.user.team].roster.map((pid) => L.players[pid]).filter((p) => p.injury <= 0 && !p.loan);
      const top = mine.sort((a, b) => O.tradeValue(L, b, them) - O.tradeValue(L, a, them))[0];
      return top ? `Honestly? ${top.name}. Make it worth my while and we can talk.` : 'Nobody right now.';
    }
  }
  if (String(t.key).startsWith('p-')) {
    const p = L.players[Number(t.key.slice(2))]; if (!p) return null;
    if (q.id === 'feel') {
      if (p.injury > 0) return `Still hurt. ${p.injury} more week${p.injury === 1 ? '' : 's'}, then I'm back.`;
      const tired = (p.fatigue || 0) >= 40;
      return tired ? 'Legs are heavy, coach. A week off wouldn\'t hurt.' : p.power >= 85 ? 'Never better. Put me in.' : 'Good. Working every day.';
    }
    if (q.id === 'deal') {
      const left = p.contract?.left ?? 0;
      if (left <= 1) return `It's up after this season. I'd love to stay${p.power >= 85 ? ', but I know what I\'m worth' : ''}.`;
      return `${left} more seasons. I'm good, coach. Just want to win.`;
    }
  }
  return null;
}
