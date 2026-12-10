// Dynasty (v0.56.0): the coach's press conference. The week before each OSM
// issue you face the press: two questions, four tones (the same tones as My
// Career). Your answers replace the magazine's random spotlight quote: the
// boldest answer becomes the quote, and the tones decide what it does once
// the issue drops (a 3-week roster boost, Hype, fans, rivalry heat).
// Pure rules, no DOM.

import * as R from './dynasty-rules.js';
import * as RV from './dynasty-rivalry.js';
import { ovr } from '../core/overall.js';

export const TONES = { confident: 'Confident', humble: 'Humble', fiery: 'Fiery', funny: 'Funny' };
const pick = (L, xs) => xs[Math.floor(R.nextRand(L) * xs.length)];
const myT = (L) => L.teams[L.user.team];
const roster = (L, t) => t.roster.map((pid) => L.players[pid]);
const star = (L, t) => roster(L, t).slice().sort((a, b) => ovr(b) - ovr(a))[0];
const rookie = (L, t) => roster(L, t).filter((p) => p.career === 1).sort((a, b) => ovr(b) - ovr(a))[0];
// The next big rivalry game in the coming 3 weeks.
function nextRival(L) {
  const t = myT(L);
  for (let w = L.week; w <= Math.min(R.WEEKS, L.week + 3); w++) {
    const g = (L.schedule[w - 1] || []).find((x) => x.home === t.i || x.away === t.i);
    if (g && R.isBigRivalry(g.home, g.away, L)) return g.home === t.i ? g.away : g.home;
  }
  return null;
}
const capTight = (L, t) => R.payroll(L, t) >= R.capOf(t) * 0.97;

// Coach questions. q can use the league; a: one answer per tone.
// v0.61.0: your last game, for the opening question.
function lastGame(L) {
  const t = myT(L);
  for (let w = L.week - 1; w >= 1; w--) { const g = (L.schedule[w - 1] || []).find((x) => (x.home === t.i || x.away === t.i) && x.result); if (g) return g; }
  return null;
}
const QUESTIONS = [
  { id: 'last', when: (L) => !!lastGame(L), q: (L) => {
    const g = lastGame(L); const t = myT(L); const opp = L.teams[g.home === t.i ? g.away : g.home].name;
    const won = g.result.winner === t.i; const sc = won ? `${Math.max(...g.result.score)}-${Math.min(...g.result.score)}` : `${Math.min(...g.result.score)}-${Math.max(...g.result.score)}`;
    const mvp = L.players[g.result.mvp];
    return won ? `${sc} over ${opp} last week${mvp && mvp.team === t.i ? `, with ${mvp.name} the MVP` : ''}. What did you see?` : `${opp} beat you ${sc} last week. What went wrong?`;
  }, a: (L) => {
    const g = lastGame(L); const won = g.result.winner === myT(L).i;
    return won ? { confident: 'We were the better team. That\'s it.', humble: 'The fighters executed. All credit to them.', fiery: 'That\'s what happens when you talk about us all week.', funny: 'I saw a lot of punching. Mostly by us.' }
      : { confident: 'Bad night. Doesn\'t change who we are.', humble: 'They outcoached me. I\'ll be better.', fiery: 'Some of my guys didn\'t show up. They know who they are.', funny: 'We were testing a new strategy. It\'s called losing.' };
  } },
  { id: 'state', when: () => true, q: (L) => `Where are the ${myT(L).name} right now?`,
    a: { confident: 'We\'re a contender. Everybody else is playing for second.', humble: 'We\'re a work in progress. I like the direction.', fiery: 'Not where I want us. Some guys are about to find that out.', funny: 'Right here, at this podium. Next question.' } },
  { id: 'streak', when: (L) => myT(L).streak >= 2, q: 'You\'re on a run. What\'s changed?',
    a: { confident: 'Nothing changed. This is who we are.', humble: 'The players bought in. That\'s on them, not me.', fiery: 'We got tired of losing. Now everybody else can try it.', funny: 'I switched to decaf. Big difference.' } },
  { id: 'slump', when: (L) => myT(L).streak <= -2, q: 'That\'s a few losses in a row. What\'s going wrong?',
    a: { confident: 'Bad stretch. We\'ll be fine. Mark my words.', humble: 'That\'s on me. I have to put them in better spots.', fiery: 'Effort. Some of them stopped fighting. That ends this week.', funny: 'We\'re lulling the league into a false sense of security.' } },
  { id: 'rival', when: (L) => nextRival(L) != null, q: (L) => `${L.teams[nextRival(L)].name} are coming up. What\'s the message?`,
    a: { confident: 'They know what\'s coming. Same thing as last time.', humble: 'Good team, good coach. We\'ll have to be sharp.', fiery: 'We don\'t like them. They don\'t like us. Good.', funny: 'The message is: bring a helmet.' } },
  { id: 'star', when: (L) => !!star(L, myT(L)), q: (L) => `${star(L, myT(L)).name} is the face of this team. Is that a lot of pressure on one card?`,
    a: { confident: 'Not for that one. That\'s the best card in the league.', humble: 'It\'s a team. Nobody carries it alone.', fiery: 'If the others pulled their weight, nobody would ask that.', funny: 'I asked. They said they\'d prefer a bigger trophy shelf.' } },
  { id: 'rookie', when: (L) => !!rookie(L, myT(L)), q: (L) => `What have you seen from your rookie ${rookie(L, myT(L)).name}?`,
    a: { confident: 'Future star. Remember I said it first.', humble: 'Learning fast. We\'re bringing them along.', fiery: 'Rookie or not, they play or they sit like everybody else.', funny: 'They eat more than the rest of the roster combined.' } },
  { id: 'deadline', when: (L) => L.week <= R.TRADE_DEADLINE, q: 'The trade deadline is coming. Buying or selling?',
    a: { confident: 'We don\'t need help. Other teams should be calling us.', humble: 'We\'ll listen. We always do what\'s best for the team.', fiery: 'Anybody not pulling their weight can start packing.', funny: 'Buying. Snacks, mostly.' } },
  { id: 'cap', when: (L) => capTight(L, myT(L)), q: 'You\'re right up against the cap. Can you keep this group together?',
    a: { confident: 'We built this to win now. The money\'s worth it.', humble: 'We\'ll have hard choices. That\'s the job.', fiery: 'Whoever wants a raise can earn it in the ring.', funny: 'I\'m starting a lemonade stand to cover it.' } },
  { id: 'hotseat', when: (L) => ['Hot seat', 'Watch list'].includes(L.user.security), q: 'There\'s talk your job is on the line. Your response?',
    a: { confident: 'Talk all you want. I\'ll be here.', humble: 'The front office has every right to expect more. So do I.', fiery: 'Talk to me after we win this week.', funny: 'I already packed my office. Just in case. Kidding. Mostly.' } },
  { id: 'push', when: (L) => L.week >= 9, q: 'Playoffs are close. Is this team ready?',
    a: { confident: 'Ready since day one.', humble: 'We have to take care of our own business first.', fiery: 'Ask me after we knock somebody out of it.', funny: 'Ready? I already ironed my playoff suit.' } },
];
const LEAD = ['hotseat', 'rival', 'streak', 'slump', 'push', 'cap'];

const key = (L) => `${L.season}:${L.week}`;
// The week before each issue (the issue comes out after this week's games).
export const pressDue = (L) => !!L.user && L.phase === 'season' && L.week % R.MAG_EVERY === 0 && L.user.press?.key !== key(L);
export function pressScene(L) {
  const qs = QUESTIONS.filter((x) => x.when(L));
  const first = qs.find((x) => x.id === 'last') || qs.find((x) => LEAD.includes(x.id)) || qs[0]; // v0.61.0: last week's game leads
  const rest = qs.filter((x) => x !== first);
  const hot = rest.filter((x) => LEAD.includes(x.id));
  const second = hot.length ? pick(L, hot) : rest.length ? pick(L, rest) : qs[0];
  return [first, second].map((x) => ({ id: x.id, q: typeof x.q === 'function' ? x.q(L) : x.q, options: Object.keys(TONES).map((t) => ({ id: t, tone: TONES[t], label: (typeof x.a === 'function' ? x.a(L) : x.a)[t] })) }));
}
export function answer(L, questions, tones) {
  const t = myT(L);
  L.user.press = {
    key: key(L), season: L.season, week: L.week,
    answers: questions.map((q, k) => ({ q: q.q, tone: tones[k], text: q.options.find((o) => o.id === tones[k]).label })),
    ctx: { streak: t.streak, winning: t.w > t.l, rival: nextRival(L) },
  };
}
// Skipping the press is allowed: the magazine runs its own quote.
export function skip(L) { L.user.press = { key: key(L), season: L.season, week: L.week, skipped: true }; }

// When the issue is made: your words and what they did. Returns
// { quote, headline, stat (the 3-week boost: 'aura' | 'power' | null), effects }.
export function settle(L, week) {
  const pr = L.user?.press;
  if (!pr || pr.skipped || pr.season !== L.season || pr.week !== week || pr.settled) return null;
  pr.settled = true;
  const t = myT(L); const c = pr.ctx; const ps = roster(L, t);
  const hype = (n) => ps.forEach((p) => { p.hype = Math.max(0, Math.min(100, (p.hype || 50) + n)); });
  const effects = []; let stat = null; let headline = '';
  for (const a of pr.answers) {
    if (a.tone === 'confident') {
      if (c.winning || c.streak >= 2) { stat = stat || 'aura'; effects.push('Confident while winning: the roster believes it. +5 Aura for 3 weeks.'); headline ||= 'BELIEVE IT'; }
      else { hype(-3); effects.push('Confident while losing: "all talk." Roster Hype −3.'); headline ||= 'ALL TALK?'; }
    } else if (a.tone === 'humble') {
      if (c.streak < 0) { stat = stat || 'power'; effects.push('Humble after losses: the locker room responds. +2 Power for 3 weeks.'); headline ||= 'TAKING THE BLAME'; }
      else { hype(2); effects.push('Humble and classy. Roster Hype +2.'); headline ||= 'ALL CLASS'; }
    } else if (a.tone === 'fiery') {
      stat = 'power'; effects.push('Fiery: bulletin-board material. +2 Power for 3 weeks.'); headline ||= 'FIRED UP';
      if (c.rival != null) { RV.addHeat(L, t.i, c.rival, 8); effects.push(`Rivalry heat with ${L.teams[c.rival].name} +8.`); }
    } else if (a.tone === 'funny') {
      if (c.streak <= -2) { hype(-2); effects.push('Jokes during a losing streak: the fans aren\'t laughing. Roster Hype −2.'); headline ||= 'NOT FUNNY'; }
      else { hype(3); if (t.fans != null) t.fans = Math.min(1600, t.fans + 5); effects.push('The clip went viral. Roster Hype +3, and a few more fans.'); headline ||= 'GOING VIRAL'; }
    }
  }
  const best = pr.answers.find((a) => a.tone === 'fiery') || pr.answers.find((a) => a.tone === 'confident') || pr.answers[0];
  return { quote: best.text, headline, stat, effects: [...new Set(effects)] };
}
