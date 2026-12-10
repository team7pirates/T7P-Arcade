// The Berry shop (v0.62.0): what Berries buy in My Career and Dynasty, and
// what each mode pays out. The wallet itself is core/berries.js (one balance
// for the whole arcade). Rules only, no DOM: buy() changes the league and
// says what happened; the screen spends the Berries first.

import * as R from './dynasty-rules.js';
import * as C from './career-rules.js';
import { ovr } from '../core/overall.js';

const wk = (L) => `${L.season}:${R.gameWeek(L)}`;
const inSeason = (L) => L.phase === 'season' || L.phase === 'playoffs';

// ---------- What you earn ----------
// My Career, after each of your games (entry from C.finishGame).
export function careerPay(L, e) {
  let n = !e.played ? 4 : e.won ? 20 : 8;
  if (e.played && e.grade === 'A+') n += 15; else if (e.played && e.grade === 'A') n += 8;
  if (e.mvp) n += 15;
  if (e.round && e.won) n += 30; // a playoff win
  return n;
}
// Dynasty, after each of your games.
export function dynastyPay(L, won, playoff) {
  return playoff ? (won ? 45 : 10) : won ? 18 : 5;
}
export const TITLE_PAY = 300; // a championship, either mode

// ---------- My Career ----------
export const CAREER_ITEMS = [
  { id: 'trainer', icon: '🏋️', label: 'Personal trainer', price: 60, hint: 'This week\'s gym session counts double.',
    can: (L) => (!C.canTrain(L) ? 'Book him before you train this week.' : L.career.trainer === wk(L) ? 'He\'s already booked this week.' : null),
    buy: (L) => { L.career.trainer = wk(L); return 'Your trainer is booked. This week\'s session counts double.'; } },
  { id: 'film', icon: '🎞️', label: 'Film study', price: 100, hint: 'Your special meter starts half full in this week\'s fight, plus a scouting note.',
    can: (L) => (!C.myGame(L) ? 'No fight this week.' : L.career.film?.k === wk(L) ? 'You already studied this week.' : null),
    buy: (L) => { L.career.film = { k: wk(L) }; return `Film session done. ${scoutNote(L)}`; } },
  { id: 'fans', icon: '🤳', label: 'Fan meet-up', price: 100, hint: '+4 Hype and a wave of new followers.',
    can: (L) => (!inSeason(L) ? 'Meet-ups happen during the season.' : L.career.fanMeet === wk(L) ? 'One meet-up a week.' : null),
    buy: (L) => { const p = C.me(L); p.hype = Math.min(100, p.hype + 4); const ph = L.career.phone; if (ph) ph.followers = (ph.followers || 0) + 800; L.career.fanMeet = wk(L); return 'Signed autographs for two hours. +4 Hype, +800 followers.'; } },
  { id: 'charity', icon: '💝', label: 'Charity event', price: 120, hint: 'Coach trust +4, +1 Aura, and the magazine writes about it.',
    can: (L) => (!inSeason(L) ? 'Charity events happen during the season.' : L.career.charity?.season === L.season && R.gameWeek(L) - L.career.charity.week < 3 ? 'One every 3 weeks.' : null),
    buy: (L) => { const p = C.me(L); L.career.trust = Math.min(100, C.trustOf(L) + 4); p.aura = Math.min(100, p.aura + 1); L.career.charity = { season: L.season, week: R.gameWeek(L) }; return 'You ran a youth clinic. Trust +4, +1 Aura. OSM will hear about it.'; } },
];
// The film study note: what the other side brings.
export function scoutNote(L) {
  const g = C.myGame(L); const t = C.myTeam(L);
  if (!g || !t) return '';
  const opp = L.teams[g.home === t.i ? g.away : g.home];
  const five = R.aiStarters(L, opp);
  const best = five.slice().sort((a, b) => ovr(b) - ovr(a))[0];
  const tired = five.filter((p) => p.fatigue >= 50).map((p) => p.name.split(' ')[0]);
  return `${opp.name}: their best is ${best ? `${best.name} (${best.role}, ${ovr(best)} OVR)` : 'unknown'}.${tired.length ? ` Tired legs: ${tired.join(', ')}.` : ''}`;
}

// ---------- Dynasty ----------
const fac = (L) => (L.user.facilities = L.user.facilities || {});
export const DYNASTY_ITEMS = [
  { id: 'gym', icon: '🏋️', label: 'Facility: gym', price: 400, once: true, hint: 'Weekly training works on 4 cards instead of 3. Permanent.',
    can: (L) => (fac(L).gym ? 'Already built.' : null), buy: (L) => { fac(L).gym = true; return 'The new gym is open. Training now works on 4 cards.'; } },
  { id: 'medical', icon: '🩺', label: 'Facility: medical room', price: 500, once: true, hint: 'Injured cards heal faster. Permanent.',
    can: (L) => (fac(L).medical ? 'Already built.' : null), buy: (L) => { fac(L).medical = true; return 'The medical room is open. Injuries heal faster.'; } },
  { id: 'filmroom', icon: '🎞️', label: 'Facility: film room', price: 450, once: true, hint: '+2 Clutch for your fighters in every fight. Permanent.',
    can: (L) => (fac(L).film ? 'Already built.' : null), buy: (L) => { fac(L).film = true; return 'The film room is open. +2 Clutch in every fight.'; } },
  { id: 'scout', icon: '🔭', label: 'Scouting trip', price: 40, hint: '+3 scouting points for the draft class.',
    can: (L) => (!(L.draftClass || []).length ? 'No draft class to scout right now.' : null),
    buy: (L) => { L.user.scoutPts = (L.user.scoutPts || 0) + 3; return '+3 scouting points.'; } },
  { id: 'fanevent', icon: '🎉', label: 'Fan event', price: 150, hint: '+10 fans and +1 Aura for your fighters next game.',
    can: (L) => (!inSeason(L) ? 'Fan events happen during the season.' : L.user.fanEvent === wk(L) ? 'One fan event a week.' : null),
    buy: (L) => { const t = L.teams[L.user.team]; t.fans = (t.fans || 0) + 10; L.user.fanEvent = wk(L); return { line: 'Fan night at the arena. +10 fans, +1 Aura next game.', boost: 'aura' }; } },
  { id: 'assistant', icon: '🧑‍🏫', label: 'Assistant coach', price: 500, hint: '+1 Power for your fighters for the rest of the regular season. One hire a season.',
    can: (L) => (L.phase !== 'season' ? 'Hire one during the regular season.' : L.user.assistant?.season === L.season ? 'You already hired one this season.' : null),
    buy: (L) => { L.user.assistant = { season: L.season, week: L.week }; return 'Assistant coach hired. +1 Power for your fighters for the rest of the regular season.'; } },
];
