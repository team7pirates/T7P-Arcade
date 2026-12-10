// My Career (v0.51.0): story scenes and press conferences.
//
// Story arcs are rare (one or two a season, more with a pushy agent): a short
// scene with a portrait, a couple of lines and 2-3 answers. Effects stay
// small (+1/+2 to a stat, some trust, a little cash) and no answer is the
// right one every time. Press conferences come the week before each OSM
// issue; what an answer does stays hidden until the magazine drops.

import * as R from './dynasty-rules.js';
import * as C from './career-rules.js';
import * as CP from './career-phone.js';
import { say, chirp, lenzPost } from '../core/phone-core.js';
import { rivalCard } from './cards-drop.js';
import { ovr } from '../core/overall.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const r1 = (x) => Math.round(x * 10) / 10;
const pick = (a, rand = Math.random) => a[Math.floor(rand() * a.length)];
const team = (L, i) => L.teams[i];

function story(L) {
  const c = L.career;
  if (!c.story || c.story.season !== L.season) c.story = { season: L.season, queue: [], done: [] };
  return c.story;
}
const log = (L, text) => L.career.log.unshift({ season: L.season, week: L.week, text });
const agentWho = (L) => { const a = CP.agentOf(L); return { name: a.name, icon: a.icon, role: 'Your agent' }; };
const recent = (L, n = 3) => (L.career.games || []).filter((g) => g.season === L.season).slice(0, n);

// ---------- The arcs ----------
// Each: eligible(L) → bool; setup(L) → data or null; scene(L, a); choose(L, a, opt) → result text.
const ARCS = {
  rival: {
    eligible: (L) => L.phase === 'season' && L.week <= R.WEEKS - 2,
    setup(L) {
      const t = C.myTeam(L); const p = C.me(L);
      for (let w = Math.min(R.WEEKS, L.week + 2 + Math.floor(Math.random() * 2)); w <= R.WEEKS; w++) { // a couple of weeks of build-up
        const g = (L.schedule[w - 1] || []).find((x) => x.home === t.i || x.away === t.i);
        if (!g) continue;
        const opp = g.home === t.i ? g.away : g.home;
        const ps = L.teams[opp].roster.map((pid) => L.players[pid]).filter(Boolean);
        const q = ps.filter((x) => x.role === p.role).sort((a, b) => ovr(b) - ovr(a))[0] || ps.sort((a, b) => ovr(b) - ovr(a))[0];
        if (q) return { opp, pid: q.pid, week: w };
      }
      return null;
    },
    scene(L, a) {
      const q = L.players[a.data.pid];
      return { who: agentWho(L), title: 'SOMEONE\'S TALKING', lines: [`${q.name} has been talking about you all week. On Lenz: "${C.me(L).name}? Never heard of them. Week ${a.data.week}, I'll introduce myself."`, `You play ${team(L, a.data.opp).name} in Week ${a.data.week}. The cameras will be on you.`],
        options: [{ id: 'clap', label: 'Answer him on Lenz' }, { id: 'settle', label: 'Let the game talk' }, { id: 'quiet', label: 'Laugh it off' }] };
    },
    choose(L, a, o) {
      const p = C.me(L); const q = L.players[a.data.pid]; const ph = CP.phoneOf(L);
      if (o === 'clap') {
        p.aura = Math.min(100, p.aura + 1); L.career.trust = clamp(C.trustOf(L) - 4, 0, 100);
        chirp(ph, { who: p.name, handle: '', text: `@${q.name.split(' ')[0].toLowerCase()} you'll know my name in Week ${a.data.week}. 🔒`, likes: 200 + Math.floor(Math.random() * 900), mine: true, when: `Week ${L.week}` });
        L.career.gameBoost = { season: L.season, opp: a.data.opp, aura: 4 };
        return 'You fired back. +1 Aura, and +4 Aura for the rival game. The coach didn\'t love it (trust −4).';
      }
      if (o === 'quiet') { L.career.trust = clamp(C.trustOf(L) + 2, 0, 100); return 'You laughed it off. The coach liked that (trust +2).'; }
      return `Noted. Week ${a.data.week} decides it.`;
    },
    // The rival game settles it.
    afterGame(L, a, e) {
      if (e.opp !== a.data.opp || e.season !== L.season || e.round) return null;
      const p = C.me(L); const q = L.players[a.data.pid]; const ph = CP.phoneOf(L);
      a.state = 'done'; L.career.gameBoost = null;
      if (!e.played) return `${q.name} got the last word: you didn't play.`;
      if (a.choice === 'quiet') return null;
      if (e.won) {
        L.career.rivalsBeaten = [...(L.career.rivalsBeaten || []), { season: L.season, name: q.name, cid: q.cid }];
        rivalCard(L, q, e.week ?? a.data.week); // v0.53.0: a Rival defeated card
        lenzPost(ph, { who: p.name, cid: p.cid, caption: `Nice to meet you, ${q.name.split(' ')[0]}. 🤝`, likes: Math.round((ph.followers || 1500) * 0.14), when: `Week ${e.week}`, mine: true, verified: CP.fame(L) >= 70 });
        if (a.choice === 'settle') { p.clutch = Math.min(100, (p.clutch || 50) + 2); return `You settled it with ${q.name} in the ring. +2 Clutch, and a Rival Defeated card for your binder.`; }
        p.hype = Math.min(100, p.hype + 3); return `You talked, then backed it up against ${q.name}. +3 Hype, and a Rival Defeated card for your binder.`;
      }
      if (a.choice === 'settle') { p.hype = Math.max(0, p.hype - 2); return `${q.name} won the head-to-head. −2 Hype.`; }
      p.hype = Math.max(0, p.hype - 4); return `You talked, then lost to ${q.name}. The internet doesn't forget: −4 Hype.`;
    },
    line: (L, a) => (a.choice && a.choice !== 'quiet' ? `⚔️ Rival: ${L.players[a.data.pid].name} (${team(L, a.data.opp).abbr}), Week ${a.data.week}` : null),
  },
  contract: {
    eligible: (L) => L.phase === 'season' && (C.me(L).contract?.left ?? 0) === 1 && !L.career.cy,
    setup: () => ({}),
    scene: (L) => ({ who: agentWho(L), title: 'CONTRACT YEAR', lines: ['This is the last year of your deal. Teams are watching every game.', 'Bet on yourself and every big night raises your next contract, but every bad one lowers it. Or I can get the team to extend you now: two more years, a little under market.'],
      options: [{ id: 'bet', label: 'Bet on myself' }, { id: 'extend', label: 'Sign the extension' }] }),
    choose(L, a, o) {
      const p = C.me(L);
      if (o === 'extend') {
        const per = R.capHit(p); p.contract.left += 2; p.contract.years += 2; p.contract.total = r1(p.contract.total + per * 2 * 0.95);
        L.career.trust = clamp(C.trustOf(L) + 3, 0, 100); a.state = 'done';
        return `Extended two more seasons at about ${r1(per * 0.95)} a season. The front office is happy (trust +3).`;
      }
      L.career.cy = { season: L.season, mult: 1 };
      return 'You\'re betting on yourself. Every game counts for your next deal now.';
    },
    afterGame(L, a, e) {
      if (a.choice !== 'bet' || !e.played || !L.career.cy) return null;
      const d = { 'A+': 0.05, A: 0.04, B: 0.01, C: 0, D: -0.03, F: -0.05 }[e.grade] || 0;
      L.career.cy.mult = clamp(r1((L.career.cy.mult + d) * 100) / 100, 0.75, 1.35);
      return null;
    },
    line: (L, a) => (a.choice === 'bet' && L.career.cy ? `💰 Contract year: next deal ×${L.career.cy.mult.toFixed(2)} so far` : null),
  },
  mentor: {
    eligible: (L) => L.phase === 'season' && !!mentorFor(L),
    setup: (L) => { const m = mentorFor(L); return m ? { pid: m.pid } : null; },
    scene(L, a) {
      const m = L.players[a.data.pid];
      return { who: { name: m.name, cid: m.cid, role: `Veteran, ${m.career} seasons` }, title: 'THE VETERAN', lines: [`I've watched your film. You've got it, but you're wasting half of it.`, 'Stay after practice with me this season. If I\'m still here at the end of the year, you\'ll feel the difference.'],
        options: [{ id: 'yes', label: 'Train with him' }, { id: 'no', label: 'I do it my way' }] };
    },
    choose(L, a, o) {
      if (o === 'yes') { L.career.mentor = { season: L.season, pid: a.data.pid }; return 'Extra sessions after practice. It pays off at season\'s end, if he\'s still your teammate.'; }
      const p = C.me(L); p.aura = Math.min(100, p.aura + 1); a.state = 'done'; return 'Your way. +1 Aura.';
    },
    line: (L, a) => (a.choice === 'yes' ? `🧓 Training with ${L.players[a.data.pid]?.name || 'a veteran'}` : null),
  },
  sponsor: {
    eligible: (L) => L.phase === 'season' && (L.career.deals || []).length > 0,
    setup: (L) => ({ id: pick(L.career.deals).id }),
    scene(L, a) {
      const d = L.career.deals.find((x) => x.id === a.data.id) || L.career.deals[0];
      return { who: agentWho(L), title: 'SPONSOR DRAMA', lines: [`${d.name} want a post: you, in their mascot costume, doing a dance. The script is... a lot.`, 'They\'ll pay a bonus for it. Or you can say no.'],
        options: [{ id: 'take', label: 'Take the money' }, { id: 'no', label: 'Turn it down' }] };
    },
    choose(L, a, o) {
      const d = L.career.deals.find((x) => x.id === a.data.id) || L.career.deals[0]; const p = C.me(L); const ph = CP.phoneOf(L);
      a.state = 'done';
      if (!d) return 'They changed their mind.';
      if (o === 'take') {
        const bonus = r1(d.per * 0.5); L.career.earnings = r1((L.career.earnings || 0) + bonus); p.hype = Math.max(0, p.hype - 3);
        lenzPost(ph, { who: p.name, cid: p.cid, caption: `Dancing for ${d.name} 🕺 #ad`, likes: Math.round((ph.followers || 1500) * 0.05), when: `Week ${L.week}`, mine: true, comments: [{ who: 'ko_counter', text: 'bro what is this 💀' }] });
        return `+${bonus} in your pocket. The comments were rough: −3 Hype.`;
      }
      p.hype = Math.min(100, p.hype + 3); L.career.trust = clamp(C.trustOf(L) + 2, 0, 100); d.bar = Math.min(90, d.bar + 4);
      return `Respect: +3 Hype and +2 trust. ${d.name} are annoyed, though: their Hype bar is up to ${d.bar}.`;
    },
  },
  scare: {
    // Before a playoff game; planned on the spot, not in the queue.
    scene: () => ({ who: { name: 'Team trainer', icon: '🩺', role: 'Medical staff' }, title: 'BANGED UP', lines: ['You tweaked something in practice. It isn\'t serious, but it isn\'t nothing.', 'Play through it and you\'ll fight at less than 100%. Sit out and you\'re safe, but the coach wanted you out there.'],
      options: [{ id: 'play', label: 'Play through it' }, { id: 'sit', label: 'Sit this one out' }] }),
    choose(L, a, o) {
      if (o === 'sit') { C.me(L).injury = 1; L.career.sitOut = true; L.career.trust = clamp(C.trustOf(L) - 4, 0, 100); a.state = 'done'; return 'You sit this one. Safe, but the coach is disappointed (trust −4).'; }
      L.career.gameBoost = { season: L.season, power: -3 }; return 'Taped up and ready. You fight at −3 Power this game.';
    },
    afterGame(L, a, e) {
      if (a.choice !== 'play' || !e.round) return null;
      a.state = 'done'; L.career.gameBoost = null; const p = C.me(L);
      if (!e.played) return null;
      if (e.won) { p.hype = Math.min(100, p.hype + 4); p.clutch = Math.min(100, (p.clutch || 50) + 1); L.career.trust = clamp(C.trustOf(L) + 3, 0, 100); return 'Played hurt and won. +4 Hype, +1 Clutch, trust +3.'; }
      p.power = Math.max(40, p.power - 1); return 'Played hurt and lost, and it got worse: −1 Power.';
    },
  },
};
function mentorFor(L) {
  const p = C.me(L); const t = C.myTeam(L); if (!t) return null;
  return t.roster.map((pid) => L.players[pid]).filter((x) => x && !x.me && x.career >= 6 && ovr(x) >= ovr(p) + 4).sort((a, b) => ovr(b) - ovr(a))[0] || null;
}

// ---------- Planning ----------
// One or two arcs a season (your agent decides how busy it gets).
export function planSeason(L) {
  const s = story(L);
  if (s.planned) return s;
  s.planned = true;
  const ag = CP.agentOf(L);
  const n = ag.arcs >= 2 ? 2 : ag.arcs <= 1 ? 1 : (Math.random() < 0.5 ? 2 : 1);
  const pool = ['rival', 'mentor', 'sponsor', 'contract'].filter((k) => k !== 'contract' || ARCS.contract.eligible(L));
  if (ag.id === 'hale') pool.push('rival'); // more rivals and media pressure
  if (ARCS.contract.eligible(L)) pool.push('contract', 'contract');
  const picks = [];
  while (picks.length < n && pool.length) { const k = pick(pool); if (!picks.includes(k)) picks.push(k); pool.splice(pool.indexOf(k), 1); }
  const weeks = [3 + Math.floor(Math.random() * 3), 7 + Math.floor(Math.random() * 2)];
  s.queue = picks.map((id, k) => ({ id, week: id === 'contract' ? 2 : weeks[k] || 5, state: 'waiting', data: null, choice: null }));
  return s;
}

// ---------- Press conferences (the week before each issue) ----------
const QUESTIONS = [
  // v0.61.0: the press room opens with last week's fight.
  { id: 'last', when: (L) => !!recent(L, 1)[0], q: (L) => {
    const g = recent(L, 1)[0]; const opp = team(L, g.opp).name;
    if (!g.played) return g.won ? `You sat out, and the team still beat ${opp}. How did that feel from the bench?` : `You sat out and ${opp} won. Would it have gone different with you in?`;
    return g.won ? `You beat ${opp} last week${g.grade ? ` with a ${g.grade} grade` : ''}. What worked?` : `${opp} got you last week${g.grade ? ` (a ${g.grade} grade)` : ''}. What happened?`;
  }, a: (L) => (recent(L, 1)[0].won
    ? { confident: 'We were better. Simple as that.', humble: 'The game plan worked. Credit to the coaches.', fiery: 'They talked all week. We answered.', funny: 'I wore my lucky socks. Not washing them now.' }
    : { confident: 'They caught us on an off night. Won\'t happen twice.', humble: 'They were better. We\'ll learn from it.', fiery: 'Run it back. Any time, any place.', funny: 'I blame the lighting. Very bright in there.' }) },
  { id: 'start', when: () => true, q: 'How do you feel about where the team is right now?',
    a: { confident: 'We\'re the best team in this league. Write it down.', humble: 'We\'ve got work to do. I\'m just trying to help any way I can.', fiery: 'Anybody who doubts us can come find out.', funny: 'I feel great. I had ramen for breakfast. Life is good.' } },
  { id: 'streak', when: (L) => recent(L).filter((g) => g.won).length >= 2, q: 'You\'ve been winning. Is this team for real?',
    a: { confident: 'For real? We\'re just getting started.', humble: 'Credit to the guys around me. We take it one week at a time.', fiery: 'Ask the teams we just beat.', funny: 'I don\'t know, I haven\'t checked. Is it?' } },
  { id: 'slump', when: (L) => recent(L).filter((g) => !g.won).length >= 2, q: 'Rough few weeks. What\'s going wrong?',
    a: { confident: 'Nothing a big night from me won\'t fix.', humble: 'That\'s on me. I have to be better.', fiery: 'Some people in this building need to wake up.', funny: 'Mercury is in retrograde. Look it up.' } },
  { id: 'rival', when: (L) => !!nextRival(L), q: (L) => `${team(L, nextRival(L)).name} are coming up. Anything to say to them?`,
    a: { confident: 'They know who\'s better. They\'ll see it again.', humble: 'Great team, great fighters. Should be fun.', fiery: 'Tell them to bring everybody. It won\'t matter.', funny: 'Tell them I said hi. And to bring snacks.' } },
  { id: 'role', when: () => true, q: (L) => (C.isStarter(L) ? 'Coach keeps putting you in the lineup. Do you feel like a leader now?' : 'You\'ve been on the bench a lot. Is that fair?'),
    a: { confident: 'I\'m the best fighter on this roster. Simple as that.', humble: 'Coach makes the calls. I just stay ready.', fiery: 'Put me in and find out. That\'s all I\'ll say.', funny: 'The bench is comfy. Great seats.' } },
  // v0.56.0: more questions that fit where you are.
  { id: 'mvp', when: (L) => !!recent(L, 1)[0]?.mvp, q: 'Game MVP last week. Where did that come from?',
    a: { confident: 'That\'s just who I am. Get used to it.', humble: 'The guys set me up. I just finished it.', fiery: 'I\'ve been saying it all year. Now you\'re listening.', funny: 'I had a really good nap before the fight.' } },
  { id: 'rough', when: (L) => ['D', 'F'].includes(recent(L, 1)[0]?.grade), q: 'Tough night last week. What happened out there?',
    a: { confident: 'One bad night. Watch what I do next.', humble: 'I wasn\'t good enough. Simple as that.', fiery: 'I\'m not talking about last week. I\'m talking about this one.', funny: 'My evil twin fought last week. I\'m back now.' } },
  { id: 'contract', when: (L) => C.me(L).contract?.left === 1, q: 'It\'s a contract year. Are you thinking about your next deal?',
    a: { confident: 'I\'m playing for a big number. And I\'ll get it.', humble: 'I just want to win here. The rest takes care of itself.', fiery: 'Whoever pays me better hope I don\'t come back to beat them.', funny: 'My agent thinks about money. I think about lunch.' } },
  { id: 'rumor', when: (L) => C.trustOf(L) < 45 || !C.isStarter(L), q: 'There are trade rumors with your name in them. Do you want out?',
    a: { confident: 'Any team would be lucky to have me. This one included.', humble: 'I\'m focused on this team. That\'s all I control.', fiery: 'If they don\'t want me, somebody else will.', funny: 'I haven\'t read them. I only read my own fan mail.' } },
  { id: 'rookie', when: (L) => C.me(L).career === 1, q: 'First season in the league. What\'s surprised you most?',
    a: { confident: 'Nothing. I knew I belonged.', humble: 'How good everybody is. I\'m learning every week.', fiery: 'How slow some of these vets are.', funny: 'The free snacks. Nobody told me about the free snacks.' } },
  { id: 'race', when: (L) => R.awardRace(L).slice(0, 5).some((x) => x.p.me), q: 'You\'re in the GPT race. Can you win it?',
    a: { confident: 'Can I? I will.', humble: 'Awards are nice. Wins are better.', fiery: 'Name somebody who\'s been better. I\'ll wait.', funny: 'I\'ll win it, then frame it next to my participation trophies.' } },
  { id: 'vet', when: (L) => C.me(L).career >= 7, q: 'You\'ve been around a long time. How much longer do you go?',
    a: { confident: 'As long as I\'m the best one out there.', humble: 'Every season is a gift. I\'ll know when it\'s time.', fiery: 'Until somebody takes my spot. Good luck with that.', funny: 'Until my knees file a complaint.' } },
  { id: 'push', when: (L) => L.week >= 9, q: 'Playoffs are close. Are you ready for the pressure?',
    a: { confident: 'Pressure is a privilege. I live for this.', humble: 'We just have to take care of our own business.', fiery: 'Pressure? Ask the other guys about pressure.', funny: 'I\'ve been ready since I was born. Ask my mom.' } },
];
function nextRival(L) {
  const t = C.myTeam(L); if (!t) return null;
  for (let w = L.week; w <= Math.min(R.WEEKS, L.week + 3); w++) {
    const g = (L.schedule[w - 1] || []).find((x) => x.home === t.i || x.away === t.i);
    if (g && R.isBigRivalry(g.home, g.away, L)) return g.home === t.i ? g.away : g.home;
  }
  return null;
}
export const TONES = { confident: 'Confident', humble: 'Humble', fiery: 'Fiery', funny: 'Funny' };
const pressKey = (L) => `${L.season}:${L.week}`;
export const pressDue = (L) => L.phase === 'season' && L.week % R.MAG_EVERY === 0 && !!C.myTeam(L) && L.career.press?.key !== pressKey(L);

function pressScene(L) {
  const qs = QUESTIONS.filter((x) => x.when(L));
  // The hottest topic leads; the second question is any other one that fits.
  const first = qs.find((x) => x.id === 'last') || qs.find((x) => ['mvp', 'rough', 'race', 'rival', 'contract', 'streak', 'slump', 'rumor', 'push'].includes(x.id)) || qs[0];
  const rest = qs.filter((x) => x !== first);
  const hot = rest.filter((x) => ['mvp', 'rough', 'race', 'rival', 'contract', 'streak', 'slump', 'rumor', 'push'].includes(x.id));
  const second = pick(hot.length ? hot : rest.length ? rest : qs);
  return { kind: 'press', title: 'PRESS CONFERENCE', who: { name: 'The AFL press room', icon: '🎤', role: `OSM issue drops after Week ${L.week}` },
    lines: ['Two questions. What you say ends up in the magazine. You\'ll see how it played when the issue drops.'],
    questions: [first, second].map((x) => ({ id: x.id, q: typeof x.q === 'function' ? x.q(L) : x.q, options: Object.keys(TONES).map((t) => ({ id: t, label: (typeof x.a === 'function' ? x.a(L) : x.a)[t], tone: TONES[t] })) })) };
}
export function answerPress(L, scene, tones) {
  const ctx = { wins: recent(L).filter((g) => g.won).length, losses: recent(L).filter((g) => !g.won).length, last: recent(L, 1)[0] || null, rival: nextRival(L) };
  L.career.press = { key: pressKey(L), season: L.season, week: L.week, answers: scene.questions.map((q, k) => ({ q: q.q, tone: tones[k], text: q.options.find((o) => o.id === tones[k]).label })), ctx, revealed: false };
}

// What each answer did, decided when the issue drops.
function pressEffects(L, pr) {
  const out = []; const p = C.me(L); const ph = CP.phoneOf(L); const c = pr.ctx;
  const boost = { season: L.season, until: pr.week + 3, aura: 0, clutch: 0, power: 0 };
  let headline = '';
  for (const a of pr.answers) {
    const twist = Math.random() < 0.15;
    if (a.tone === 'confident') {
      if (c.wins >= 2) { boost.aura += 3; out.push('Confident on a hot streak: you back it up. +3 Aura for 3 weeks.'); headline ||= 'BACKS IT UP'; }
      else { p.hype = Math.max(0, p.hype - 4); L.career.trust = clamp(C.trustOf(L) - 3, 0, 100); out.push('Confident in a slump: "talks big, plays small." −4 Hype, trust −3.'); headline ||= 'TALKS BIG'; }
    } else if (a.tone === 'humble') {
      if (c.last && (c.last.grade === 'A' || c.last.grade === 'A+' || c.last.mvp)) { p.hype = Math.min(100, p.hype + 3); ph.followers = Math.round((ph.followers || 1500) * 1.05); out.push('Humble after a big night: the fans love it. +3 Hype, more followers.'); headline ||= 'ALL CLASS'; }
      else { L.career.trust = clamp(C.trustOf(L) + 2, 0, 100); out.push('Humble and steady. The coach noticed: trust +2.'); headline ||= 'STEADY'; }
    } else if (a.tone === 'fiery') {
      boost.clutch += 3; L.career.trust = clamp(C.trustOf(L) - 2, 0, 100);
      out.push('Fiery: it lit a fire. +3 Clutch for 3 weeks, but the media pressure costs trust −2.'); headline ||= 'BULLETIN BOARD MATERIAL';
      const s = story(L);
      if (c.rival != null && !s.queue.some((x) => x.id === 'rival') && Math.random() < 0.5) s.queue.push({ id: 'rival', week: L.week, state: 'waiting', data: null, choice: null });
    } else if (a.tone === 'funny') {
      if (c.losses >= 2) { L.career.trust = clamp(C.trustOf(L) - 3, 0, 100); out.push('Jokes during a slump: not the time. Trust −3.'); headline ||= 'NOT LAUGHING'; }
      else { p.hype = Math.min(100, p.hype + 2); ph.followers = Math.round((ph.followers || 1500) * 1.08); out.push('Funny: the clip went everywhere. +2 Hype, more followers.'); headline ||= 'GOING VIRAL'; }
    }
    if (twist) {
      if (Math.random() < 0.5) { p.hype = Math.max(0, p.hype - 2); out.push('Twist: one quote got twisted out of context. −2 Hype.'); }
      else { p.hype = Math.min(100, p.hype + 2); out.push('Twist: one quote became a meme. +2 Hype.'); }
    }
  }
  // Same answer twice: one line, marked.
  const seen = {}; out.forEach((x) => { seen[x] = (seen[x] || 0) + 1; });
  const lines = [...new Set(out)].map((x) => (seen[x] > 1 ? `${x} (both answers)` : x));
  out.length = 0; out.push(...lines);
  boost.aura = Math.min(4, boost.aura); boost.clutch = Math.min(4, boost.clutch);
  if (boost.aura || boost.clutch) L.career.pressBoost = boost;
  return { headline, effects: out };
}
export const revealDue = (L) => { const pr = L.career.press; return !!pr && !pr.revealed && (L.season > pr.season || L.phase !== 'season' || L.week > pr.week); };
export function reveal(L) {
  const pr = L.career.press; if (!pr || pr.revealed) return null;
  pr.revealed = true;
  const { headline, effects } = pressEffects(L, pr);
  const best = pr.answers.find((a) => a.tone === 'fiery' || a.tone === 'confident') || pr.answers[0];
  const issue = (L.mags || []).filter((m) => m.season === pr.season && !m.preseason && !m.playoff).at(-1);
  if (issue) issue.careerQuote = { name: C.me(L).name, quote: best.text, headline }; // printed in the issue
  const ag = CP.voice(L, 'press')?.[best.tone] || '';
  if (ag) say(CP.phoneOf(L), CP.agentContact(L), ag);
  log(L, `OSM: "${best.text}" (${headline.toLowerCase()})`);
  return { headline, quote: best.text, name: C.me(L).name, effects, agent: ag, agentName: CP.agentOf(L).name, week: pr.week };
}

// ---------- What the screen asks for ----------
// The next scene to show, or null. Press first, then arcs, then a playoff scare.
export function dueScene(L) {
  if (!C.myTeam(L) || L.career.over) return null;
  if (pressDue(L)) return pressScene(L);
  const s = story(L);
  if (L.phase === 'season') {
    const a = s.queue.find((x) => x.state === 'asked' || (x.state === 'waiting' && L.week >= x.week));
    if (a) {
      const arc = ARCS[a.id];
      if (a.state === 'waiting') {
        if (!arc.eligible(L)) { a.state = 'skipped'; return dueScene(L); }
        a.data = arc.setup(L); if (!a.data) { a.state = 'skipped'; return dueScene(L); }
        a.state = 'asked';
      }
      return { kind: 'arc', id: a.id, ...arc.scene(L, a) };
    }
  }
  if (L.phase === 'playoffs' && C.myGame(L) && !L.career.sitOut) {
    if (s.scare == null) s.scare = Math.random() < 0.3 ? 'due' : 'no';
    if (s.scare === 'due') { s.queue.push({ id: 'scare', week: 0, state: 'asked', data: {}, choice: null }); s.scare = 'asked'; }
    const a = s.queue.find((x) => x.id === 'scare' && x.state === 'asked');
    if (a) return { kind: 'arc', id: 'scare', ...ARCS.scare.scene(L, a) };
  }
  return null;
}
export function chooseArc(L, id, opt) {
  const a = story(L).queue.find((x) => x.id === id && x.state === 'asked');
  if (!a) return null;
  a.choice = opt; a.state = 'active';
  const res = ARCS[id].choose(L, a, opt);
  if (a.state === 'active' && !ARCS[id].afterGame && id !== 'mentor') a.state = 'done';
  log(L, res);
  return res;
}
// After each of your games: arcs that resolve on a result.
export function afterGame(L, e) {
  if (L.career.sitOut) { C.me(L).injury = 0; L.career.sitOut = false; }
  const out = [];
  for (const a of story(L).queue) {
    if (a.state !== 'active' || !ARCS[a.id].afterGame) continue;
    const msg = ARCS[a.id].afterGame(L, a, e);
    if (msg) { out.push(msg); log(L, msg); }
  }
  return out;
}
// Season's end: the mentor pays off (or doesn't).
export function seasonEnd(L) {
  const m = L.career.mentor; const out = [];
  if (m && m.season === L.season) {
    const p = C.me(L); const q = L.players[m.pid];
    if (q && q.team === p.team) { p.power = Math.min(p.potential || 99, p.power + 2); p.clutch = Math.min(100, (p.clutch || 50) + 1); out.push(`A season of extra sessions with ${q.name}: +2 Power, +1 Clutch.`); }
    else out.push(`${q ? q.name : 'Your mentor'} left before the season ended. The extra sessions stopped.`);
    L.career.mentor = null;
    out.forEach((x) => log(L, x));
  }
  return out;
}
// The Storylines panel.
export function storyLines(L) {
  const s = story(L); const out = [];
  for (const a of s.queue) if (a.state === 'active' && ARCS[a.id].line) { const t = ARCS[a.id].line(L, a); if (t) out.push(t); }
  const g = L.career.goal;
  if (g && g.season === L.season && CP.agentOf(L).id === 'hale') out.push(`🦈 Hale's goal: ${CP.goalText(g.kind, g)}`);
  const b = L.career.pressBoost;
  if (b && b.season === L.season && R.gameWeek(L) <= b.until) out.push(`🎤 Press boost: ${[b.aura ? `+${b.aura} Aura` : '', b.clutch ? `+${b.clutch} Clutch` : ''].filter(Boolean).join(', ')} through Week ${b.until}`);
  if (pressDue(L)) out.push('🎤 Press conference this week');
  return out;
}
