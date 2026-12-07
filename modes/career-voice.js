// My Career (v0.56.0): your voice. Every choice you make in My Career is
// something you say, to your coach, your agent or the front office, and they
// answer. The numbers (what a choice does) stay in small print under it.
// One place for these lines so the voice stays the same everywhere.

const pick = (xs, rand = Math.random) => xs[Math.floor(rand() * xs.length)];

// Before the fight: what you tell the coach (one line per approach).
export const APPROACH_SAY = {
  hard: 'I\'m leaving everything out there tonight.',
  balanced: 'Just gonna play my game.',
  smart: 'I\'ll stay patient and finish strong.',
  show: 'Watch this. I\'m putting on a show.',
};

// The week: the coach tells you where you stand.
const COACH_IN = ['You\'re in tonight. How do you want to play it?', 'You\'re starting. Tell me what you\'ve got.', 'Your name\'s on the card tonight. Don\'t make me regret it.'];
const COACH_BENCH = ['I\'m sitting you this week. Stay ready.', 'Not tonight. Keep your head in it.', 'Someone else gets the start. Earn it back.'];
const COACH_HURT = ['Get healthy. We\'ll hold it down.', 'Rest up. I need you back right.'];
// Seeded by the week so the line doesn't change on every redraw.
const weekPick = (xs, key) => xs[[...String(key)].reduce((n, c) => n + c.charCodeAt(0), 0) % xs.length];
export const coachWeekLine = (kind, key) => weekPick(kind === 'in' ? COACH_IN : kind === 'hurt' ? COACH_HURT : COACH_BENCH, key);

// The gym: what you're working on.
export const TRAIN_SAY = {
  power: 'Weight room today. Time to get stronger.',
  aura: 'Working on my presence. They\'ll feel me coming.',
  clutch: 'Late-fight drills. I finish fights.',
};

// Talking to the coach: what you ask him.
export const TALK_SAY = {
  starts: 'Coach, I want more time out there.',
  lead: 'Let me lead us off. I\'ll set the tone.',
  work: 'What should I be working on?',
  allin: 'I\'m all in, Coach. Whatever you need.',
};

// The front office: asking for a trade.
export const TRADE_ASK = 'I need a fresh start. Who\'s interested?';
export const TRADE_PICK = 'Send me there.';

// Buttons that move the week along.
export const FIGHT = 'Let\'s go';
export const SIM_BENCH = 'Watch from the bench';
export const SIM_HURT = 'Rehab this week';
export const BYE = 'Rest up for the next round';
export const AWARDS = 'Head to awards night';

// Your contract (the agent talks; you answer).
export const RESIGN = 'Let\'s run it back';
export const TEST_MARKET = 'Let\'s see who else wants me';
export const SIGN_HERE = 'Sign me up';
export const ROOKIE_GO = 'Let\'s get to work';
export const UNDRAFTED_GO = 'I\'ll prove them all wrong';
export const RETIRE = 'I\'m hanging them up';
export const KEEP_GOING = (n) => `One more run. Season ${n}.`;
export const OFFSEASON_GO = (n) => `Bring on season ${n}`;
export const CONTRACT_GO = 'Time to talk contract';

// What your agent says about the offer on the table.
export function agentOnResign(agent, team, trust) {
  const hot = trust >= 70; const cold = trust < 45;
  if (agent === 'sammy') return hot ? `${team} love you, and the number shows it. I'd sign, but it's your call.` : cold ? `${team} want you back, just not for big money. No pressure either way.` : `${team} want you back. Fair number. Up to you, friend.`;
  if (agent === 'hale') return hot ? `${team} are paying for what you did. Take it or make me find better.` : cold ? `That's a lowball. The coach doesn't trust you, and the number says so. I can do better on the market.` : `It's a number. Not the number. Your move.`;
  return hot ? `${team} want you back, and coach trust got you a good number.` : cold ? `${team} want you back, but the coach's trust is low and so is the offer.` : `${team} want you back. A fair offer for where you are.`;
}
export function agentOnMarket(agent) {
  if (agent === 'sammy') return 'Here\'s who called! Pick the one that feels right.';
  if (agent === 'hale') return 'These are the teams that called. I already told the cheap ones no.';
  return 'Here\'s who called. "You\'d be" is where you\'d rank on that roster right now.';
}

export const sayLine = (text) => `"${text}"`;
export { pick };
