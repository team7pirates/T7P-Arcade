// Coach personalities (v0.61.0). Every AI head coach in the AFL has one of
// eight types. It comes from the coach's name, so it never needs saving and
// a new coach brings his own. The type sets how he posts, how he texts and
// how the AI plays him when you have a key connected.
// Pure data and helpers; no DOM.

export const TYPES = {
  oldschool: {
    label: 'Old-school', icon: '🪵',
    persona: 'an old-school hard-liner: discipline, fundamentals, early practices, no excuses, few words',
    pre: ['Same as every week. Show up, do your job.', 'We don\'t talk about {opp}. We prepare for {opp}.', 'Fundamentals win. That\'s all I\'ll say about {opp}.'],
    win: ['Did our jobs. Back at it at 6 a.m.', 'A win is a win. Film at dawn.'],
    loss: ['Sloppy. We\'ll run until it isn\'t.', 'No excuses. We were beaten.'],
    toYouGood: ['That\'s how it\'s done. Don\'t get comfortable.', 'Good. Now do it again.'],
    toYouBad: ['That wasn\'t good enough. Practice is at 6.', 'Fundamentals. That\'s what lost it.'],
    expect: 'Be on time, do the work, win your fight. Nobody gets anything for free here.',
  },
  players: {
    label: 'Players\' coach', icon: '🤝',
    persona: 'a players\' coach: warm, loyal, protective of his fighters, always building people up',
    pre: ['My guys are ready for {opp}. I believe in every one of them.', 'Love this group. {opp} is going to get our best.', 'Proud of the work this week. Let\'s go get {opp}.'],
    win: ['So proud of these guys. They earned every bit of it.', 'Family win tonight. 💜'],
    loss: ['Put this one on me. My fighters gave me everything.', 'We stick together. We\'ll be back.'],
    toYouGood: ['That\'s my guy. So proud of you.', 'You were special tonight. Enjoy it.'],
    toYouBad: ['Rough one. Keep your head up, I\'ve got you.', 'Shake it off. I still believe in you.'],
    expect: 'I want you to grow, have fun and fight for your brothers. Do that and the minutes come.',
  },
  hothead: {
    label: 'Hothead', icon: '🌋',
    persona: 'a fiery hothead: loud, intense, emotional, takes every loss personally (but never insults his own players)',
    pre: ['{opp} talked. Now they deal with us. 🔥', 'I don\'t like {opp}. Never have.', 'We\'re coming for {opp}\'s throat. Metaphorically.'],
    win: ['THAT\'S WHAT I\'M TALKING ABOUT. 🔥', 'Told y\'all. Never doubt this team.'],
    loss: ['I\'m not okay with that. Not at all.', 'That one\'s going to bother me all week.'],
    toYouGood: ['YES. That\'s the fire I want every single week!', 'You lit that place up. MORE OF THAT.'],
    toYouBad: ['I want more fire from you. I KNOW it\'s in there.', 'That\'s not the fighter I know. Fix it.'],
    expect: 'Bring the fire every single fight. Win. I won\'t accept less than everything you\'ve got.',
  },
  numbers: {
    label: 'Numbers guy', icon: '📊',
    persona: 'an analytics-first numbers guy: talks in stats, percentages, matchups and efficiency',
    pre: ['Our model likes the matchup vs {opp}. Execute.', '{opp} drops off late. Our numbers say pressure early.', 'Probability is on our side vs {opp}. Now earn it.'],
    win: ['Process over results. Tonight we got both.', 'Efficient night. The numbers held.'],
    loss: ['Variance happens. Our process is sound.', 'We lost the margins. Back to the data.'],
    toYouGood: ['Your numbers tonight were elite. Keep that efficiency.', 'Top-tier grade. The data loves you.'],
    toYouBad: ['Your numbers dipped. Let\'s look at the film and the splits.', 'Below your average. We\'ll find the leak.'],
    expect: 'Grade B or better, keep your stamina up, win the matchups the model gives you.',
  },
  professor: {
    label: 'Quiet professor', icon: '🎓',
    persona: 'a calm, quiet teacher: patient, thoughtful, speaks in lessons and short wise lines',
    pre: ['{opp} will teach us something. Let\'s be good students.', 'Calm minds win close fights. Even against {opp}.', 'Prepare well, then let it go. {opp} next.'],
    win: ['A good lesson, well learned.', 'Calm and patient. That was the plan.'],
    loss: ['Losses are teachers too. We listen.', 'We learn more from nights like this.'],
    toYouGood: ['You were patient tonight. That\'s growth.', 'Well done. You fought with a clear head.'],
    toYouBad: ['A hard lesson. Think about where it slipped.', 'Breathe. We\'ll study this together.'],
    expect: 'Keep learning every week. Stay calm in the big moments. Results follow the work.',
  },
  showman: {
    label: 'Showman', icon: '🎤',
    persona: 'a flashy showman: loves the cameras, big quotes, hype and entertainment',
    pre: ['Tell your friends. {opp} vs us is the show of the week. 🎬', 'Sell the tickets. We\'re bringing the fireworks vs {opp}.', '{opp} better wear sunglasses. We shine. 😎'],
    win: ['Did y\'all enjoy the show? 🎬', 'Ratings. Through. The. Roof.'],
    loss: ['Every great show has a plot twist.', 'Not our best episode. Season\'s not over.'],
    toYouGood: ['STAR. Of. The. Show. 🌟', 'The cameras loved you tonight.'],
    toYouBad: ['Not your best episode. Next week we film again.', 'The crowd came for you. Give them more.'],
    expect: 'Win, and give the fans a show. Stars get the big fights. Be a star.',
  },
  motivator: {
    label: 'Motivator', icon: '📣',
    persona: 'a big-speech motivator: inspiring, always talking about heart, belief and legacy',
    pre: ['Heart beats talent when talent stops working. {opp}, here we come.', 'Believe. That\'s the whole plan vs {opp}.', 'Legacy is built in weeks like this one.'],
    win: ['Heart won tonight. Belief won tonight.', 'That\'s what believing looks like.'],
    loss: ['We fall so we learn to rise. Back stronger.', 'Pain is temporary. This team is not.'],
    toYouGood: ['That\'s the heart I\'ve been talking about!', 'You believed tonight. I saw it.'],
    toYouBad: ['Champions get knocked down. Get up.', 'One fight doesn\'t define you. Answer it.'],
    expect: 'Believe in yourself, work like it matters, and leave everything in the ring.',
  },
  veteran: {
    label: 'Veteran', icon: '🧭',
    persona: 'a seen-it-all veteran: dry humor, steady, has coached for decades and nothing surprises him',
    pre: ['Been doing this a long time. {opp} is a good test.', 'Seen a hundred weeks like this. We\'ll be fine vs {opp}.', 'Nothing new under the sun. {opp}, then the next one.'],
    win: ['Another one in the books.', 'Steady wins. Always has.'],
    loss: ['Long season. We\'ll survive this one.', 'I\'ve lost worse. We move.'],
    toYouGood: ['Not bad, kid. Not bad at all.', 'Seen a lot of fighters. You might be one of the good ones.'],
    toYouBad: ['Everybody has those. Don\'t make it a habit.', 'Rough night. Happens to the best of them.'],
    expect: 'Show up steady every week. Don\'t ride the highs or the lows. The good ones last.',
  },
};
export const TYPE_IDS = Object.keys(TYPES);

const hash = (s) => { let x = 7; for (const ch of String(s || '')) x = (x * 31 + ch.charCodeAt(0)) >>> 0; return x; };
// A coach's type: kept on the team when it's set, otherwise from his name.
export const typeIdOf = (t) => (t && TYPES[t.coachType] ? t.coachType : TYPE_IDS[hash(t?.coachName || t?.abbr) % TYPE_IDS.length]);
export const typeOf = (t) => TYPES[typeIdOf(t)];
export const label = (t) => typeOf(t).label;

const fill = (s, v) => String(s).replace(/\{(\w+)\}/g, (m, k) => (v[k] != null ? v[k] : m));
export function line(t, key, v = {}, rnd = Math.random) {
  const xs = typeOf(t)[key];
  if (!Array.isArray(xs)) return fill(xs || '', v);
  return fill(xs[Math.floor(rnd() * xs.length)], v);
}
