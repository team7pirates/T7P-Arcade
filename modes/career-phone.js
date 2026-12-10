// My Career (v0.41.0, part 4): your phone, sponsorships, retirement and the
// Hall of Fame. Uses the shared phone (core/phone-core.js) like Dynasty and
// Forbidden Fusion; the phone lives in L.career.phone.

import * as CT from './coach-types.js';
import * as R from './dynasty-rules.js';
import { basePhone, say, chirp, lenzPost, snap, fresh, fillIn, sys, back, mine, streakOf } from '../core/phone-core.js';
import { pickPhoto, captionFor } from '../core/phone-scenes.js';
import { addBond } from '../core/phone-bonds.js';
import { store } from '../core/store.js';
import * as C from './career-rules.js';

const pick = (arr, rand = Math.random) => arr[Math.floor(rand() * arr.length)];
const r1 = (x) => Math.round(x * 10) / 10;
export const AGENT = { key: 'agent', name: 'Nia Vance (agent)', kind: 'agent', icon: '💼' };
// ---------- Agents (v0.51.0) ----------
// Picked when a career starts; from v0.56.0 signed for 1–3 seasons at a time (see Agent contracts).
export const AGENTS = {
  sammy: { id: 'sammy', name: 'Sammy George', level: 'Easy', who: 'The loyal friend', icon: '🤙', dealPay: 0.8, barAdj: -8, maxTier: 2, arcs: 1,
    line: 'Small contracts and small brands, but no pressure. The team expects less and the coach trusts you sooner. Good for learning the mode.' },
  nia: { id: 'nia', name: 'Nia Vance', level: 'Medium', who: 'The pro', icon: '💼', dealPay: 1, barAdj: 0, maxTier: 3, arcs: 1.5,
    line: 'Normal contracts and sponsors, fair goals. Sometimes pushes you to post or perform.' },
  hale: { id: 'hale', name: 'Khalil Hale', level: 'Hard', who: 'The shark', icon: '🦈', dealPay: 1.35, barAdj: 5, maxTier: 4, arcs: 2,
    line: 'Big contracts and the biggest brands, but the coach thinks you\'re overpaid until you prove it. He sets a goal every season: miss it and the offers shrink. Miss two in a row and he drops you.' },
};
export const agentOf = (L) => AGENTS[L.career?.agent] || AGENTS.nia;
export const agentContact = (L) => { const a = agentOf(L); return { key: 'agent', name: `${a.name} (agent)`, kind: 'agent', icon: a.icon }; };
// Each agent's voice.
const VOICE = {
  sammy: { dealUp: 'Hey, our deal\'s up! No pressure, but I\'d love to keep going. Your call, friend.', stay: 'Yes! Team Sammy runs it back. 🤙', hi: 'Yo! Sammy here, your agent and your friend. No pressure from me, ever. Just fight, have fun, and I\'ll handle the boring stuff.', offer: 'Got a little something for you.', drop: 'Ah, man. {brands} pulled out. Your Hype dipped under their bar. No big deal, we\'ll find more.', press: { humble: 'Perfect. Keep it simple, that\'s how you stay out of trouble.', funny: 'Ha! The fans loved that one.', confident: 'Easy there, superstar. Let the fighting do the talking.', fiery: 'Whoa. Maybe dial it back a little next time?' } },
  nia: { dealUp: 'Our contract is up. I\'d like to keep working with you, but you can shop around. Let me know.', stay: 'Good. Same deal, same work ethic. Let\'s go.', hi: 'Welcome to the league. I\'m Nia, your agent. I handle the money and the brands; you handle the fighting. Text me if you need anything.', offer: '', drop: 'Bad news: {brands} dropped you. Your Hype fell under their bar.', press: { humble: 'Classy. Brands like classy.', funny: 'The clip is everywhere. Not bad.', confident: 'Bold. Now back it up.', fiery: 'Spicy. Let\'s hope it doesn\'t come back on us.' } },
  hale: { dealUp: 'Deal\'s up. I only re-sign winners. Decide fast.', stay: 'Smart choice. Now go earn me a bigger number.', hi: 'Khalil Hale. I don\'t take clients to lose money. I got you the big numbers; now earn them. I\'ll text you your goal every season. Hit it.', offer: 'Listen up, this one\'s real money.', drop: '{brands} walked. Your Hype fell under their bar. That\'s money on the floor. Fix it.', press: { humble: 'Humble doesn\'t sell sneakers. Next time, give them a headline.', funny: 'Cute. I need headlines, not jokes.', confident: 'THAT\'S what I\'m talking about. Keep the cameras on you.', fiery: 'Now we\'re talking. They\'ll be printing your name all week.' } },
};
export const voice = (L, k) => (VOICE[agentOf(L).id] || VOICE.nia)[k];

export function phoneOf(L) {
  const c = L.career;
  if (!c.phone) c.phone = basePhone({ followers: 1200 + Math.floor(Math.random() * 800) });
  if (!c.deals) c.deals = [];
  if (c.earnings == null) c.earnings = 0;
  return c.phone;
}
const nowOf = (L) => L.season * 20 + R.gameWeek(L);
const line = (L, arr) => fresh(phoneOf(L), arr, Math.random, nowOf(L));

// ---------- Sponsorships ----------
// Original brands only. A deal pays every season it runs, as long as you keep
// your Hype at or above its bar at season's end; drop below and the brand
// walks. Up to 3 at once. Bigger names come when your Hype, awards and fame grow.
export const BRANDS = [
  { id: 'volt', name: 'Volt Fizz', what: 'energy drink', tier: 1 },
  { id: 't7c', name: 'T7C – Team7Cuts', what: 'barbershop', tier: 1, family: true },
  { id: 'takoyaki', name: 'Takoyaki Tide', what: 'food truck', tier: 1 },
  { id: 'pirate', name: 'Pirate Cellular', what: 'phones', tier: 2, family: true },
  { id: 'ichiban', name: 'Ichiban Ramen', what: 'ramen chain', tier: 1 },
  { id: 'ironclad', name: 'Ironclad Gym', what: 'gym chain', tier: 1 },
  { id: 'ascend', name: 'Ascend', what: 'sneakers', tier: 2 },
  { id: 'nova', name: 'Nova Audio', what: 'headphones', tier: 2 },
  { id: 'shinobi', name: 'Shinobi Streetwear', what: 'clothing', tier: 2 },
  { id: 'lumen', name: 'Lumen', what: 'watches', tier: 3 },
  { id: 'apex', name: 'Apex Motors', what: 'cars', tier: 3 },
  // Level 4: global giants, Khalil Hale clients only.
  { id: 't7pprod', name: 'T7P Productions', what: 'game studio', tier: 4, family: true, pitch: 'They want you on the cover of their next game, with a movie cameo after that.' },
  { id: 'kurogane', name: 'Maison Kurogane', what: 'luxury fashion house', tier: 4, pitch: 'Runway shows, a signature line, the works.' },
];
// Special: signs after a big moment (Rookie of the Year or a title), any agent.
export const SPECIAL = { id: 'team7pirates', name: 'Team7Pirates', what: 'streetwear', tier: 5, family: true, pitch: 'Their own drop, with your name on it.' };
export const ALL_BRANDS = [...BRANDS, SPECIAL];
export const brandById = (id) => ALL_BRANDS.find((b) => b.id === id);
// ---------- The T7P Family (kept across careers) ----------
export const FAMILY = ['t7c', 'pirate', 't7pprod', 'team7pirates'];
export const FAMILY_KEY = 'career:t7pFamily';
export const familyGet = async () => (await store.get(FAMILY_KEY, null)) || {};
export async function familyMark(id, who) {
  if (!FAMILY.includes(id)) return null;
  const f = await familyGet();
  if (f[id]) return f;
  f[id] = { who, when: Date.now() };
  await store.set(FAMILY_KEY, f);
  return f;
}
export const familyDone = (f) => FAMILY.every((id) => f && f[id]);
export const MAX_DEALS = 3;
// Your star power: Hype, trophies, followers.
export function fame(L) {
  const p = C.me(L); const ph = phoneOf(L);
  return p.hype + (L.career.trophies || []).length * 4 + Math.min(30, (ph.followers || 0) / 2000);
}
export function makeOffer(L, rand = Math.random) {
  const c = L.career; const f = fame(L);
  const ag = agentOf(L);
  const tier = Math.min(ag.maxTier, f >= 110 ? 4 : f >= 95 ? 3 : f >= 70 ? 2 : 1);
  const taken = new Set(c.deals.map((d) => d.id));
  const pool = BRANDS.filter((b) => b.tier <= tier && !taken.has(b.id) && c.offerId !== b.id);
  if (!pool.length || c.deals.length >= MAX_DEALS) return null;
  const b = pick(pool.filter((x) => x.tier === Math.max(...pool.map((y) => y.tier))), rand);
  return dealFor(L, b, rand);
}
const TIER_PAY = { 1: 1.2, 2: 3, 3: 6, 4: 9, 5: 4 };
export function dealFor(L, b, rand = Math.random) {
  const ag = agentOf(L);
  const per = r1(TIER_PAY[b.tier] * ag.dealPay * R.capScale() * (0.85 + rand() * 0.3));
  const years = 1 + Math.floor(rand() * 3);
  const bar = Math.max(35, Math.min(85, Math.round(C.me(L).hype - 5 + Math.min(4, b.tier) * 2 + ag.barAdj)));
  return { id: b.id, name: b.name, what: b.what, tier: b.tier, per, years, bar, family: !!b.family, pitch: b.pitch || '' };
}
function offerText(o) { return `${o.name} (${o.what}) want you as the face of their next campaign${o.pitch ? `. ${o.pitch}` : ''}: ${o.per} a season for ${o.years} season${o.years > 1 ? 's' : ''}. They need your Hype at ${o.bar}+ at the end of each season.`; }
export function sendOffer(L, why = '', forced = null) {
  const o = forced || makeOffer(L); if (!o) return null;
  const ph = phoneOf(L);
  L.career.offerId = o.id;
  const intro = [why, voice(L, 'offer')].filter(Boolean).join(' ');
  const th = say(ph, agentContact(L), `${intro ? `${intro} ` : ''}${offerText(o)}`);
  th.pending = { type: 'deal', season: L.season, offer: o, options: [
    { id: 'yes', tone: 'friendly', text: 'Sign me up.', hint: `+${o.per} a season` },
    { id: 'no', tone: 'focus', text: 'Pass. I\'m focused on fighting.', hint: 'No deal' },
  ] };
  return o;
}
export function reply(L, key, optionId) {
  const ph = phoneOf(L);
  const th = ph.threads.find((x) => x.key === key);
  if (!th || !th.pending) return null;
  const pd = th.pending; const o = pd.options.find((x) => x.id === optionId);
  if (!o) return null;
  mine(th, o.text); th.pending = null;
  if (pd.type === 'teamchat') {
    if (pd.season !== L.season || pd.week !== R.gameWeek(L)) { sys(th, 'That moment passed.'); return 'Too late for that one.'; }
    if (o.id === 'hype') {
      const k = C.trainKey(L); const b = L.career.boost?.k === k ? L.career.boost : (L.career.boost = { k, aura: 0 });
      b.aura = Math.min(3, b.aura + 1);
      back(th, `${pd.from}: THAT'S what I'm talking about 🔥`); return '+1 Aura for your next fight.';
    }
    if (o.id === 'focus') { L.career.trust = Math.min(100, C.trustOf(L) + 1); back(th, `Coach ${C.myTeam(L).coachName}: Good. That's a leader talking.`); return 'Coach saw it. Trust +1.'; }
    if (pd.pid != null) addBond(ph, `p-${pd.pid}`, 'funny');
    back(th, `${pd.from}: 😂😂 I'm screenshotting that`); return `You and ${pd.from} got closer.`;
  }
  if (pd.type === 'deal') {
    L.career.offerId = null;
    if (o.id === 'no') { back(th, 'Your call. I\'ll keep the line open.'); return 'You passed.'; }
    if (L.career.deals.length >= MAX_DEALS) { back(th, 'You\'re already at three deals. Let one run out first.'); return 'Too many deals.'; }
    const d = { ...pd.offer, left: pd.offer.years, since: L.season };
    L.career.deals.push(d);
    L.career.signed = [...new Set([...(L.career.signed || []), d.id])]; // v0.44.0: gear unlocks remember every sponsor
    if (d.family) familyMark(d.id, C.me(L).name).catch(() => {}); // v0.51.0: the T7P Family tracker
    back(th, 'Done. Contracts are signed. Look good out there.');
    sys(th, `${d.name}: ${d.per} a season for ${d.years}. Keep Hype ${d.bar}+.`);
    lenzPost(ph, { who: C.me(L).name, cid: C.me(L).cid, photo: pickPhoto(ph, pick(['train', 'off', 'fight'])), caption: `Proud to join the ${d.name} family. 🤝 #ad`, likes: Math.round(ph.followers * 0.08) + 30, when: `Season ${L.season}`, mine: true, verified: fame(L) >= 70 });
    return `Signed with ${d.name}.`;
  }
  return null;
}
// End of season: pay deals, check Hype bars, add salary to career earnings.
export function seasonPayday(L) {
  const p = C.me(L); const c = L.career; const ph = phoneOf(L);
  const out = { salary: R.capHit(p), deals: 0, dropped: [] };
  for (const d of c.deals) {
    if (p.hype >= d.bar) { out.deals += d.per; d.left -= 1; }
    else { out.dropped.push(d.name); d.left = 0; d.dropped = true; }
  }
  c.deals = c.deals.filter((d) => d.left > 0 && !d.dropped);
  c.earnings = r1((c.earnings || 0) + out.salary + out.deals);
  c.dealEarnings = r1((c.dealEarnings || 0) + out.deals);
  if (out.dropped.length) say(ph, agentContact(L), voice(L, 'drop').replace('{brands}', out.dropped.join(' and ')));
  out.goal = checkGoal(L);
  // v0.56.0: one more season off the agent deal (not if Hale just walked: Nia's deal is new).
  // A deal signed at the wrap-up starts counting next season (payday has already run).
  const deal = agentDeal(L);
  if (!out.goal?.dropped) { deal.left = Math.max(0, deal.left - 1); if (deal.left === 0) { c.agentUp = true; say(ph, agentContact(L), voice(L, 'dealUp') || 'Our deal is up. Stay with me, or find someone new. Your call.'); } }
  out.agentUp = !!c.agentUp;
  // A big moment: Team7Pirates call (any agent).
  const s0 = (c.seasons || [])[0];
  if (s0 && (s0.roy || s0.champion) && !signedBrand(L, SPECIAL.id)) c.specialDue = true;
  return out;
}

// ---------- The weekly phone ----------
const COACH = (L) => ({ key: 'coach', name: `Coach ${C.myTeam(L).coachName}`, kind: 'coach', icon: '📋', persona: CT.typeOf(C.myTeam(L)).persona });
const FANS = ['{me} is HIM 🔥', 'Who taught {me} to fight like that??', '{me} cooking every week', 'Put {me} in the lineup every game coach', '{me} rookie card going up 📈', '{me} just different'];
const HATERS = ['{me} overrated, I said what I said', '{me} disappeared tonight 💀', 'Bench {me}. Next question.', '{me} fans real quiet now'];
const MY_POSTS = { big: ['Another one. 🔥', 'Locked in all week. This is why.', 'They\'re gonna remember that one.'], win: ['Team win. On to the next.', 'Good work by everybody. 💪'], potw: ['Player of the Week. God is good. 🙏', 'Week {week} belonged to us. 🏅'] };
let sp; // v0.60.0: photo id picked for a snap (its caption follows the photo)
export const SNAP_AURA = 1;

// After your team's game (C.finishGame entry).
export function afterGame(L, e) {
  const ph = phoneOf(L); const p = C.me(L); const rand = Math.random;
  const v = { me: p.name, week: e.week ?? '' };
  // Followers follow your play and your Hype.
  const grow = e.played ? ({ 'A+': 600, A: 350, B: 150, C: 60, D: 0, F: -80 }[e.grade] || 0) + (e.won ? 80 : 0) + (e.mvp ? 300 : 0) : 20;
  ph.followers = Math.max(500, Math.round((ph.followers || 1500) + grow * (0.7 + p.hype / 100)));
  // The coach, on your big nights and your bad ones.
  // v0.61.0: in his own voice (coach-types.js).
  const q = C.coachReact(L, e);
  if (q) say(ph, COACH(L), CT.line(C.myTeam(L), e.grade === 'F' ? 'toYouBad' : 'toYouGood', {}, rand));
  // Fans on Chirp.
  if (e.played && (e.grade === 'A+' || e.grade === 'A' || e.mvp || rand() < 0.3)) {
    chirp(ph, { who: pick(['animefan_22', 'aflwatcher', 'ko_counter', 'gridiron_gojo', 'tank_tuesdays', 'bracketbuster']), handle: '', text: fillIn(pick(e.grade === 'D' || e.grade === 'F' ? HATERS : FANS), v), likes: 40 + Math.floor(rand() * 400), mention: true, when: e.week ? `Week ${e.week}` : e.round });
  }
  // Your Lenz: only the big moments.
  const big = e.played && e.won && (e.grade === 'A+' || e.mvp || e.round);
  if (big) lenzPost(ph, { who: p.name, cid: p.cid, photo: pickPhoto(ph, 'win', rand), caption: fillIn(pick(MY_POSTS.big), v), likes: Math.round(ph.followers * (0.06 + rand() * 0.05)), when: e.week ? `Week ${e.week}` : e.round, mine: true, verified: fame(L) >= 70, comments: [{ who: 'aflwatcher', text: fillIn(pick(FANS), v) }] });
  if (e.potw?.me) lenzPost(ph, { who: p.name, cid: p.cid, photo: pickPhoto(ph, 'win', rand), caption: fillIn(pick(MY_POSTS.potw), v), likes: Math.round(ph.followers * 0.12), when: `Week ${e.week}`, mine: true, verified: fame(L) >= 70 });
  // A teammate snaps you now and then (snap back for a streak).
  if (rand() < 0.4 && L.phase === 'season') {
    const mates = C.myTeam(L).roster.map((pid) => L.players[pid]).filter((x) => !x.me && x.portrait);
    const streaky = mates.filter((x) => streakOf(ph, `snap-${x.pid}`));
    const m = streaky.length && rand() < 0.5 ? pick(streaky) : pick(mates);
    const type = pick(['train', 'eat', 'off', 'fight']);
    if (m) snap(ph, { from: m.name, cid: m.cid, key: `snap-${m.pid}`, photo: (sp = pickPhoto(ph, type, rand)), caption: captionFor(sp, 'snap', rand), when: e.week ? `Week ${e.week}` : '' });
  }
  // v0.61.0: the team group chat (last week's question expires).
  const tc = ph.threads.find((x) => x.key === 'team'); if (tc?.pending?.type === 'teamchat') tc.pending = null;
  if (L.phase === 'season' && rand() < 0.55) teamChat(L, e, rand);
  // Your agent: a sponsor calls after a breakout night, or now and then.
  const hasOffer = ph.threads.some((t) => t.key === 'agent' && t.pending);
  if (!hasOffer && L.career.deals.length < MAX_DEALS && ((e.mvp || e.grade === 'A+') ? rand() < 0.35 : rand() < 0.08)) sendOffer(L, e.mvp ? 'Phones are ringing after that one.' : '');
  if (e.potw?.me && !hasOffer) sendOffer(L, 'Player of the Week! Brands noticed.');
}
// Snap streak: +1 Aura for your next fight per snap back at 3+.
export function onSnapStreak(L) {
  const k = C.trainKey(L);
  const b = L.career.boost?.k === k ? L.career.boost : (L.career.boost = { k, aura: 0 });
  b.aura = Math.min(3, b.aura + SNAP_AURA);
  return `+${b.aura} Aura for your next fight.`;
}
export const auraBoost = (L) => (L.career.boost?.k === C.trainKey(L) ? L.career.boost.aura : 0);
// New season: the agent checks in.
export function seasonStart(L) {
  const ph = phoneOf(L);
  if (!ph.welcomed) { ph.welcomed = true; say(ph, agentContact(L), voice(L, 'hi')); }
  setGoal(L);
  const t = C.myTeam(L);
  say(ph, COACH(L), C.me(L).career <= 1 ? `Welcome to ${t.name}. Work hard and you'll play.` : `New season. Same expectations.`);
  if (L.career.specialDue && L.career.deals.length < MAX_DEALS && !signedBrand(L, SPECIAL.id)) { L.career.specialDue = false; sendOffer(L, 'Big moment, big call.', dealFor(L, SPECIAL)); return; }
  if (L.career.deals.length < MAX_DEALS && fame(L) >= 55) sendOffer(L, 'New season, new money.');
}
const signedBrand = (L, id) => (L.career.signed || []).includes(id) || (L.career.deals || []).some((d) => d.id === id);

// ---------- Khalil Hale's season goals (v0.51.0) ----------
const GOALS = {
  playoffs: { text: 'Make the playoffs.', met: (L, s) => !!s.playoffs },
  grades: { text: 'Get at least 4 A grades this season.', met: (L) => (L.career.games || []).filter((g) => g.season === L.season && (g.grade === 'A' || g.grade === 'A+')).length >= 4 },
  hype: { text: 'Finish the season with Hype {n} or more.', met: (L) => C.me(L).hype >= (L.career.goal?.n || 70) },
  ko: { text: 'Knock out 5 fighters this season.', met: (L, s) => (s.stats?.ko || 0) >= 5 },
  potw: { text: 'Win Player of the Week at least once.', met: (L, s) => (s.potw || 0) >= 1 },
};
export const goalText = (k, g = null) => (GOALS[k]?.text || '').replace('{n}', String(g?.n || 70));
function setGoal(L) {
  if (agentOf(L).id !== 'hale') return;
  const c = L.career;
  if (c.goal && c.goal.season === L.season) return;
  const p = C.me(L); const trust = C.trustOf(L);
  // Goals fit where you are: a rookie gets a Hype target, a trusted starter gets numbers.
  const pool = p.career <= 1 ? ['hype'] : trust >= 60 ? ['grades', 'ko', 'potw', 'playoffs'] : trust >= 40 ? ['playoffs', 'hype', 'grades'] : ['hype', 'playoffs'];
  const k = pool[Math.floor(Math.random() * pool.length)];
  c.goal = { season: L.season, kind: k, met: null, n: Math.max(55, Math.min(75, Math.round(p.hype + 8))) };
  say(phoneOf(L), agentContact(L), `Season ${p.career} goal: ${goalText(k, c.goal)} Hit it and the next offers go up. Miss it and they shrink.`);
}
function checkGoal(L) {
  const c = L.career; const g = c.goal;
  if (!g || g.season !== L.season || g.met != null || agentOf(L).id !== 'hale') return null;
  const s = (c.seasons || [])[0] || {};
  s.playoffs = s.playoffs ?? (L.history?.[0]?.field || []).includes(s.team);
  g.met = !!GOALS[g.kind].met(L, s);
  const ph = phoneOf(L);
  if (g.met) {
    c.haleMult = Math.min(1.3, r1((c.haleMult || 1) + 0.05)); c.haleMiss = 0;
    say(ph, agentContact(L), `Goal hit: ${goalText(g.kind, g).replace(/\.$/, '')}. That's how you get paid. Offers go up from here.`);
  } else {
    c.haleMult = Math.max(0.7, r1((c.haleMult || 1) - 0.1)); c.haleMiss = (c.haleMiss || 0) + 1;
    if (c.haleMiss >= 2) {
      c.agent = 'nia'; c.haleMult = 1; c.haleMiss = 0; c.droppedBy = L.season; g.dropped = true;
      c.agentDeal = { left: FIRST_DEAL, years: FIRST_DEAL, since: L.season }; c.agentUp = false;
      say(ph, { key: 'hale-out', name: 'Khalil Hale', kind: 'agent', icon: '🦈' }, 'Two misses in a row. I don\'t do charity. We\'re done. Good luck out there.');
      say(ph, agentContact(L), 'Heard Hale cut you loose. His loss. I\'m Nia Vance, and I\'ll take you on: normal money, fair goals, no screaming.');
    } else say(ph, agentContact(L), `You missed the goal: ${goalText(g.kind, g).replace(/\.$/, '')}. Offers go down. Miss another one and I walk.`);
  }
  return g;
}

// ---------- Agent contracts (v0.56.0) ----------
// You sign with an agent for 1–3 seasons (a new career starts with 2). When
// the deal ends you re-sign or pick someone new. Leaving early costs a
// buyout from your career earnings: 15% of your salary for each season left.
export const AGENT_YEARS = [1, 2, 3];
export const FIRST_DEAL = 2;
export const BUYOUT_SHARE = 0.15;
export function agentDeal(L) {
  const c = L.career;
  // Saves from before v0.56.0: the current agent's deal ends after this season.
  if (!c.agentDeal) c.agentDeal = { left: 1, years: 1, since: null };
  return c.agentDeal;
}
export const buyoutCost = (L) => r1(Math.max(1, R.capHit(C.me(L)) * BUYOUT_SHARE) * Math.max(1, agentDeal(L).left));
export const canFireAgent = (L) => !L.career.agentUp && agentDeal(L).left > 0 && !L.career.retired;
// Sign (or re-sign) with an agent. buyout: leaving the current deal early.
export function signAgent(L, id, years, { buyout = false } = {}) {
  const c = L.career; if (!AGENTS[id] || !AGENT_YEARS.includes(years)) return null;
  const old = agentOf(L); const ph = phoneOf(L);
  let paid = 0;
  if (buyout) { paid = buyoutCost(L); c.earnings = r1(Math.max(0, (c.earnings || 0) - paid)); c.buyouts = r1((c.buyouts || 0) + paid); }
  const same = old.id === id;
  if (!same) {
    say(ph, agentContact(L), buyout ? `You're buying out of our deal? Fine. ${paid} out of your pocket. Don't call me.` : 'So that\'s it. Good luck out there.');
    c.agent = id; c.haleMult = 1; c.haleMiss = 0; c.goal = null;
    ph.threads = (ph.threads || []).map((t) => (t.key === 'agent' ? { ...t, pending: null } : t)); // the old agent's offers go with him
    say(ph, agentContact(L), voice(L, 'hi'));
  } else say(ph, agentContact(L), voice(L, 'stay') || 'Good. Let\'s keep going.');
  c.agentDeal = { left: years, years, since: L.season };
  c.agentUp = false;
  c.log.unshift({ season: L.season, text: same ? `Re-signed with ${AGENTS[id].name} for ${years} season${years > 1 ? 's' : ''}.` : `Signed with agent ${AGENTS[id].name} for ${years} season${years > 1 ? 's' : ''}${paid ? ` (buyout: ${paid})` : ''}.` });
  return { id, years, paid };
}

// ---------- Retirement and the Hall of Fame ----------
export const RETIRE_FROM = 7;     // you can retire after season 7
export const RETIRE_FORCED = 14;  // after season 14 you have to
export const canRetire = (L) => C.me(L).career >= RETIRE_FROM;
export const mustRetire = (L) => C.me(L).career >= RETIRE_FORCED;
export const HALL_KEY = 'career:hall';
export const HOF_LINE = 45;
export function hofScore(L) {
  const tr = L.career.trophies || []; const tot = C.careerTotals(L);
  const n = (k) => tr.filter((x) => x.kind === k).length;
  const peak = Math.max(C.me(L).power, ...(L.career.seasons || []).map((s) => s.power || 0));
  return Math.round(n('title') * 10 + n('gpt') * 12 + n('roy') * 4 + n('role') * 5 + n('allafl') * 4 + n('potw') + n('awakening') * 2 + n('phoenix') * 2 + n('breakout') * 2
    + (L.career.seasons || []).length * 1.5 + tot.ko / 40 + (peak >= 95 ? 8 : peak >= 90 ? 4 : 0));
}
export async function retire(L) {
  const p = C.me(L);
  const score = hofScore(L);
  const peak = Math.max(p.power, ...(L.career.seasons || []).map((s) => s.power || 0));
  const hof = score >= HOF_LINE;
  const pantheon = hof && peak >= 95 && score >= 70;
  const tot = C.careerTotals(L);
  const teams = [...new Set((L.career.seasons || []).map((s) => s.team).reverse())].map((i) => L.teams[i].abbr);
  const entry = { name: p.name, cid: p.cid, seasons: (L.career.seasons || []).length, totals: tot, trophies: (L.career.trophies || []).length, titles: (L.career.trophies || []).filter((x) => x.kind === 'title').length,
    score, hof, pantheon, peak, teams, earnings: L.career.earnings || 0, drafted: p.draftPick || null, imported: !!L.career.imported, when: Date.now() };
  L.career.retired = entry;
  // Off the roster.
  const t = C.myTeam(L);
  if (t) t.roster = t.roster.filter((x) => x !== p.pid);
  p.retired = true; p.team = null;
  const hall = (await store.get(HALL_KEY, null)) || [];
  hall.unshift(entry);
  await store.set(HALL_KEY, hall.slice(0, 50));
  return entry;
}
export const hallList = async () => (await store.get(HALL_KEY, null)) || [];

// ---------- v0.61.0: ask questions without AI ----------
// Each thread gets its own questions; the answer comes from your real
// situation (and the coach answers in his own personality).
const ASK = {
  coach: [
    { id: 'expect', ask: true, tone: 'ask', text: 'What are my expectations, coach?' },
    { id: 'work', ask: true, tone: 'ask', text: 'What should I work on?' },
    { id: 'start', ask: true, tone: 'ask', text: 'Am I starting this week?' },
  ],
  agent: [
    { id: 'contract', ask: true, tone: 'ask', text: 'Where\'s my contract at?' },
    { id: 'brands', ask: true, tone: 'ask', text: 'Any sponsors interested?' },
    { id: 'goal', ask: true, tone: 'ask', text: 'What do you need from me this season?' },
  ],
};
export function asks(L, t) {
  if (!L?.career || !C.myTeam(L)) return null;
  if (t.key === 'coach') return ASK.coach;
  if (t.key === 'agent') return ASK.agent;
  return null;
}
const STAND = {
  'Franchise player': 'You\'re the guy here. We build the plan around you.',
  'Day-one starter': 'You start every week this season. We drafted you to play.',
  Starter: 'You\'re one of my five. Keep your grades at B or better and it stays that way.',
  Rotation: 'You\'re in the rotation. Stack a couple of good weeks and you\'ll start.',
  Bench: 'Right now you\'re behind on the depth chart. Train, stay ready, and earn it.',
  Prospect: 'Get drafted first. Then we talk.',
};
const STAT_TIP = { power: 'Power. You get pushed around in exchanges.', aura: 'Aura. Your specials come too late.', clutch: 'Clutch. You fade when the fight gets close.' };
export function answer(L, t, q) {
  const p = C.me(L); const team = C.myTeam(L);
  if (t.key === 'coach') {
    if (q.id === 'expect') return `${p.loan ? 'You\'re here on loan to play, so you play. ' : ''}${STAND[C.standing(L)] || ''} ${CT.typeOf(team).expect}`.trim();
    if (q.id === 'work') {
      const gap = { power: (R.maxOf(p) - p.power) / 2, aura: (70 - p.aura) / 4, clutch: (70 - p.clutch) / 4 };
      const stat = Object.entries(gap).sort((a, b) => b[1] - a[1])[0][0];
      return `${STAT_TIP[stat]} Ask me in a real talk and I'll make that training count double.`;
    }
    if (q.id === 'start') {
      if (L.phase !== 'season' && L.phase !== 'playoffs') return 'No fights right now. Rest up.';
      if (!R.available(p)) return 'You\'re hurt. Get healthy first.';
      return C.startsThisWeek(L) ? 'Yes. You\'re in the lineup this week. Be ready.' : 'Not this week. Stay sharp, you might get the call.';
    }
  }
  if (t.key === 'agent') {
    const deal = agentDeal(L);
    if (q.id === 'contract') return `${p.contract ? `Your team deal: ${C.contractLine(p)}.` : 'You don\'t have a team deal right now.'} Our deal has ${deal.left} season${deal.left === 1 ? '' : 's'} left.`;
    if (q.id === 'brands') {
      const n = L.career.deals.length; const f = Math.round(fame(L));
      if (n >= MAX_DEALS) return `You've got ${n} deals, that's the max. Let's keep them happy.`;
      return f >= 60 ? `Brands are circling. Big nights bring the calls. You've got ${n} of ${MAX_DEALS} deals.` : `Not yet. Get your Hype up and win some big nights. You've got ${n} of ${MAX_DEALS} deals.`;
    }
    if (q.id === 'goal') {
      const g = L.career.goal;
      if (g && g.season === L.season && g.met == null) return `Your goal: ${goalText(g.kind, g)}`;
      return 'Stay healthy, play well, keep your Hype up. That\'s what gets you paid.';
    }
  }
  return null;
}

// ---------- v0.61.0: the team group chat ----------
const CHAT_WIN = ['{m}: Locker room is LOUD right now 🔊', '{m}: That\'s how we do it. Who\'s buying dinner?', '{m}: {opp} didn\'t know what hit them 😤', '{m}: Big win fam. Film tomorrow, celebrate tonight.'];
const CHAT_LOSS = ['{m}: Rough one. We bounce back.', '{m}: Nobody hang their head. Next week we fix it.', '{m}: I\'m watching film tonight if anybody wants in.', '{m}: That one stings. Let\'s use it.'];
const CHAT_YOU = ['{m}: {me} you were cooking tonight 🔥', '{m}: Somebody give {me} the game ball', '{m}: {me} different. That\'s all.'];
function teamChat(L, e, rand) {
  const ph = phoneOf(L); const t = C.myTeam(L); const p = C.me(L);
  const mates = t.roster.map((pid) => L.players[pid]).filter((x) => x && !x.me);
  if (!mates.length) return;
  const m = pick(mates, rand);
  const g = (L.schedule[(e.week || L.week) - 1] || []).find((x) => x.home === t.i || x.away === t.i);
  const opp = g ? L.teams[g.home === t.i ? g.away : g.home].name : 'them';
  const pool = e.played && (e.grade === 'A+' || e.grade === 'A' || e.mvp) ? CHAT_YOU : e.won ? CHAT_WIN : CHAT_LOSS;
  const th = say(ph, { key: 'team', name: `${t.name} group chat`, kind: 'team', icon: '👥' }, fillIn(pick(pool, rand), { m: m.name, me: p.name, opp }));
  if (rand() < 0.35) back(th, `Coach ${t.coachName}: ${CT.line(t, e.won ? 'win' : 'loss', {}, rand)}`);
  th.pending = { type: 'teamchat', season: L.season, week: R.gameWeek(L), from: m.name, pid: m.pid, options: [
    { id: 'hype', tone: 'hype', text: e.won ? 'Let\'s run it back next week 🔥' : 'We good. Next week we eat. 🔥', hint: '+1 Aura for your next fight' },
    { id: 'focus', tone: 'focus', text: 'Film at 8. Let\'s get better.', hint: 'Coach trust +1' },
    { id: 'funny', tone: 'funny', text: e.won ? `${m.name.split(' ')[0]} owes everybody dinner 😂` : 'At least we looked good losing 😂', hint: `Closer with ${m.name.split(' ')[0]}` },
  ] };
}
