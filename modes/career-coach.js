// v0.56.0: from player to coach. When a My Career fighter retires, the same
// league can carry on as a Dynasty save with him as the new coach: the same
// teams, history, rivalries and records, his old teammates and rivals still
// fighting. Pure rules, no DOM (the screens are in my-career.js and dynasty.js).

import * as R from './dynasty-rules.js';
import * as O from './dynasty-off.js';

// My Career writes this after building the save; Dynasty opens that slot on arrival.
export const HANDOFF_KEY = 'dynasty:handoff';
export const dynastySlotKey = (n) => `dynasty:slot${n}`;

// The "Former AFL star" coach background. Its perk grows with the career:
// legend = a Hall of Famer, star = a title, a GPT or half the Hall of Fame
// line, vet = everyone else. hype: the roster's Hype on hire. fa: extra free
// agent interest with your team. grace: an extra season before the hot seat.
export const STAR_TIERS = R.STAR_TIERS;
export function starTier(entry, hofLine) {
  if (entry.hof) return 'legend';
  if ((entry.titles || 0) > 0 || (entry.gpts || 0) > 0 || (entry.score || 0) >= hofLine / 2) return 'star';
  return 'vet';
}
export const starOf = (u) => (u?.quiz?.career === 'aflstar' ? u.quiz.star || null : null);
export function starPerk(star) {
  const t = STAR_TIERS[star?.tier] || STAR_TIERS.vet;
  return `Former AFL star (${t.label}): roster +${t.hype} Hype on hire, free agents +${t.fa} interest${t.grace ? ', one extra season before the hot seat' : ''}`;
}

// Build the Dynasty league from a retired career's league. Runs the AI
// off-season (retirements, draft, free agency) so the new coach starts on a
// fresh season, exactly as My Career would have. Returns a new object; the
// career save is left untouched.
export function toCoachLeague(career, entry, hofLine) {
  const D = JSON.parse(JSON.stringify(career));
  const c = D.career;
  const me = D.players[c.pid];
  const lastTeam = (c.seasons || [])[0]?.team ?? me.formerTeam ?? null;
  D.pendingCoach = {
    name: me.name, cid: me.cid ?? null, pid: me.pid, lastTeam,
    star: { tier: starTier({ ...entry, gpts: (c.trophies || []).filter((x) => x.kind === 'gpt').length }, hofLine), seasons: entry.seasons, titles: entry.titles || 0, hof: !!entry.hof, score: entry.score || 0 },
  };
  me.coachNow = true; // the old player record stays retired; the museum keeps his numbers
  // Career-only state goes; the league itself stays.
  delete D.career; delete D.cardSrc; D.user = null;
  // The off-season the career would have run next (no user: AI runs every team).
  if (D.phase === 'done') {
    O.startOffseason(D);
    while (D.off.step !== 'draft') O.nextStep(D);
    O.simDraft(D, false);
    O.nextStep(D);
    if (D.off.step === 'fa') { while (!D.off.fa.done) O.resolveRound(D); O.nextStep(D); }
  }
  return D;
}

// The jobs he can take: the teams that missed the playoffs, plus his old
// team, which always gets the first call.
export function coachJobs(D) {
  const open = R.openJobs(D);
  const first = D.pendingCoach?.lastTeam;
  if (first == null) return { first: null, jobs: open };
  return { first, jobs: [first, ...open.filter((i) => i !== first)] };
}
