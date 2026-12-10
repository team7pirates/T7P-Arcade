// The OSM reader (v0.55.0): the page-flip magazine, shared by Dynasty and
// My Career. Moved out of dynasty.js so both modes read the same issues.
// openOsm(league, issue, { root, header(title, ...kids), onClose, save,
//   myTeam() (the team to highlight: your Dynasty team or your fighter's),
//   coachName (Dynasty), photo (the coach photo), legacyPages(m) (Dynasty) }).

import { h, fill, avatar } from '../core/ui.js';
import { sfx } from '../core/sfx.js';
import { characters } from '../core/characters.js';
import { profile } from '../core/profile.js';
import * as R from './dynasty-rules.js';
import * as MD from './dynasty-media.js';
import { crest, trophy, pAvatar, tinted, fmt, ROLE_CLASS } from './afl-view.js';
import { ovr } from '../core/overall.js';

let L = null;      // the league being read
let ctx = {};      // the screen that opened the reader
const team = (i) => L.teams[i];
const me = () => (ctx.myTeam ? ctx.myTeam() : null) || { i: -1, name: '', abbr: '', c1: '#3657B2', c2: '#8300C7', arena: '', div: 0 };
const myTeamIndex = () => (ctx.myTeam ? ctx.myTeam()?.i ?? -1 : -1);

// ---------- The OSM reader (page flip) ----------
function magPages(m, photo = null) {
  const P = (pid) => L.players[pid];
  const cs = P(m.cover.pid); const ct = m.cover.team != null ? team(m.cover.team) : me();
  const page = (cls, ...kids) => h('article', { class: `osm-page ${cls}` }, ...kids);
  const folio = (n) => h('p', { class: 'osm-folio' }, `OSM · SEASON ${m.season} · ISSUE ${m.issue} · ${n}`);
  const pages = [];
  pages.push(page('osm-cover', tinted(ct, ct, 'dy-arena osm-cover-bg'),
    h('p', { class: 'osm-mast' }, 'OSM'),
    h('p', { class: 'osm-sub' }, `OTAKU SPORTS MAGAZINE · SEASON ${m.season} · ISSUE ${m.issue} · AFTER WEEK ${m.week}`),
    cs ? h('div', { class: 'osm-cover-star' }, pAvatar(cs, 'card')) : null,
    h('div', { class: 'osm-cover-text' },
      h('p', { class: 'osm-kicker' }, cs ? `${cs.role.toUpperCase()} · ${ct.name.toUpperCase()}` : ''),
      h('h2', { class: 'osm-headline' }, cs ? cs.name.toUpperCase() : ''),
      h('p', { class: 'osm-dek' }, m.cover.line)),
    h('ul', { class: 'osm-teasers' }, m.teasers.map((t) => h('li', {}, t))),
    crest(ct, 56)));
  pages.push(page('', h('p', { class: 'osm-section' }, 'PLAYERS OF THE MONTH'),
    h('p', { class: 'osm-intro' }, 'The best at every role over the last three weeks. Each one gains Aura for the cover shoot.'),
    h('ul', { class: 'osm-potm' }, m.potm.map((x) => { const p = P(x.pid); return p ? h('li', {}, h('div', { class: 'osm-potm-pic' }, pAvatar(p, 'card')),
      h('p', { class: `label-spaced ${ROLE_CLASS(x.role)}` }, x.role.toUpperCase()), h('p', { class: 'heading' }, p.name),
      h('p', { class: 'caption muted' }, `${x.team != null ? team(x.team).abbr : ''} · ${fmt(x.dmg)} dmg · ${x.ko} KOs · ${x.w}-${x.l}`)) : null; })),
    folio(2)));
  pages.push(page('', h('p', { class: 'osm-section' }, 'THE POWER 10'),
    h('ol', { class: 'osm-power' }, m.power.map((r) => { const t = team(r.i); const mv = r.prev ? r.prev - r.rank : 0;
      return h('li', {}, h('span', { class: 'osm-rank' }, String(r.rank)), crest(t, 36), h('span', { class: 'dy-list-text' }, h('span', { class: 'heading' }, t.name), h('span', { class: 'caption muted' }, `${r.w}-${r.l} · ${R.DIVISIONS[t.div]}`)),
        h('span', { class: `dy-num ${mv > 0 ? 'win' : mv < 0 ? 'loss' : 'muted'}` }, mv > 0 ? `▲${mv}` : mv < 0 ? `▼${-mv}` : '–')); })),
    folio(3)));
  pages.push(page('', h('p', { class: 'osm-section' }, 'THE GPT RACE'),
    h('div', { class: 'osm-race-top' }, trophy(R.AWARDS.prodigy, 200, 'dy-trophy osm-gpp'),
      h('ol', { class: 'osm-race' }, m.race.map((x, i) => { const p = P(x.pid); return p ? h('li', {}, h('span', { class: 'osm-rank' }, String(i + 1)), pAvatar(p, 'md'),
        h('span', { class: 'dy-list-text' }, h('span', { class: 'heading' }, p.name), h('span', { class: 'caption muted' }, x.team != null ? team(x.team).name : '')), h('span', { class: 'dy-num gold' }, x.odds)) : null; }))),
    h('p', { class: 'osm-intro' }, 'The Generational Player Trophy goes to the best card of the season. The glass is waiting.'),
    folio(4)));
  if (m.spotlight) {
    const sp = m.spotlight; const st = team(sp.team); const sp1 = P(sp.pid);
    pages.push(page('osm-spot', tinted(st, st, 'dy-arena osm-spot-bg'),
      h('p', { class: 'osm-section' }, 'OSM SPOTLIGHT'),
      h('h2', { class: 'osm-headline osm-headline-sm' }, `INSIDE THE ${st.name.toUpperCase()}`),
      h('p', { class: 'osm-dek' }, `${sp.record} · No. ${sp.rank || '–'} in the Power 25 · ${/^coach\b/i.test(ctx.coachName || '') ? ctx.coachName : `Head coach ${ctx.coachName}`}`),
      h('div', { class: 'osm-spot-star' }, h('div', { class: 'osm-potm-pic osm-coach-pic' }, coachFace(photo, st)), quoteBlock(m)),
      h('p', { class: 'osm-body' }, sp.line),
      sp1 ? h('div', { class: 'osm-spot-mini' }, pAvatar(sp1, 'md'), h('p', { class: 'osm-body' }, h('strong', {}, `The star: ${sp1.name}. `), `${sp1.role} · ${fmt(sp1.stats.dmg)} damage · ${sp1.stats.ko} KOs this season.`)) : null,
      folio(5)));
  }
  pages.push(page('', h('p', { class: 'osm-section' }, 'RIVALRY WATCH'),
    h('ul', { class: 'osm-rivals' }, m.rivals.map((r) => h('li', {}, trophy(r.name, 92, 'dy-trophy osm-rival-trophy'),
      h('p', { class: 'heading' }, r.name), h('p', { class: 'caption muted' }, `${team(r.a).abbr} vs ${team(r.b).abbr}`),
      h('p', { class: `caption ${r.holder != null ? 'gold' : 'muted'}` }, r.holder != null ? `Held by ${team(r.holder).abbr}` : 'Up for grabs')))),
    folio(pages.length + 1)));
  // v0.57.0: Feed Watch, the league's social media in the last 3 weeks.
  const fw = m.feedWatch;
  if (fw) {
    const quote = (x, label) => x && h('div', { class: 'osm-fw-post' }, h('p', { class: 'osm-qhead' }, label),
      h('p', { class: 'osm-fw-who' }, h('b', {}, x.who), x.team != null ? h('span', { class: 'caption muted' }, ` · ${team(x.team).abbr}`) : null, h('span', { class: 'caption muted' }, ` · ♥ ${Math.round(x.likes).toLocaleString()}`)),
      h('blockquote', { class: 'osm-quote osm-fw-text' }, x.text),
      x.reply ? h('p', { class: 'osm-body osm-fw-reply' }, h('b', {}, `${x.reply.who.replace(/^@/, '')}: `), x.reply.text) : null);
    const names = (xs) => xs.map((x) => `${x.who} (${team(x.team).abbr} vs ${team(x.targetTeam).abbr})`).join(', ');
    pages.push(page('osm-feedwatch', h('p', { class: 'osm-section' }, 'FEED WATCH'),
      h('p', { class: 'osm-intro' }, `${fw.posts} posts and ${fw.callouts} call-out${fw.callouts === 1 ? '' : 's'} on Chirp and Lenz since the last issue.`),
      quote(fw.beef, `BEEF OF THE WEEK${fw.beef?.style === 'clap' ? ' · THEY CLAPPED BACK' : fw.beef?.style === 'laugh' ? ' · LAUGHED OFF' : fw.beef?.style === 'quiet' ? ' · LEFT ON READ' : ''}`),
      fw.top && fw.top !== fw.beef && fw.top.text !== fw.beef?.text ? quote(fw.top, 'MOST LIKED') : null,
      fw.backed.length ? h('p', { class: 'osm-body' }, h('b', {}, 'Backed it up: '), names(fw.backed)) : null,
      fw.quiet.length ? h('p', { class: 'osm-body' }, h('b', {}, 'Went quiet after a loss: '), names(fw.quiet)) : null,
      folio(pages.length + 1)));
  }
  if (m.extra) pages.push(...extraPages(m, page, folio, () => pages.length));
  pages.push(page('osm-back', h('p', { class: 'osm-section' }, 'AROUND THE AFL'),
    m.news.length ? h('ul', { class: 'osm-news' }, m.news.map((n) => h('li', {}, n.trophy ? trophy(n.trophy, 40, 'dy-trophy dy-news-trophy') : crest(team(n.team), 32),
      h('span', { class: 'dy-list-text' }, h('span', { class: 'label-spaced' }, n.kind), h('span', { class: 'heading' }, n.title))))) : h('p', { class: 'osm-intro' }, 'A quiet three weeks in the AFL.'),
    h('p', { class: 'osm-next' }, m.week < R.WEEKS ? `NEXT ISSUE AFTER WEEK ${m.week + R.MAG_EVERY}` : 'SEE YOU NEXT SEASON'),
    h('p', { class: 'osm-mast osm-mast-sm' }, 'OSM'),
    folio(pages.length + 1)));
  return pages;
}

// ---------- v0.62.0: more in the magazine (modes/osm-extra.js) ----------
function extraPages(m, page, folio, count) {
  const x = m.extra; const P = (pid) => L.players[pid]; const out = [];
  const n = () => count() + out.length + 1;
  const tm = (i) => (i != null ? team(i) : null);
  const line = (s) => `${fmt(s.dmg)} dmg · ${s.ko} KO${s.ko === 1 ? '' : 's'} · ${s.w}-${s.l}`;
  const who = (pid, teamI, sub) => { const p = P(pid); return p ? h('li', {}, pAvatar(p, 'md'), h('span', { class: 'dy-list-text' }, h('span', { class: 'heading' }, p.name), h('span', { class: 'caption muted' }, `${tm(teamI)?.abbr || ''}${sub ? ` · ${sub}` : ''}`))) : null; };
  if (x.story && P(x.story.pid)) {
    const p = P(x.story.pid); const t = tm(x.story.team);
    out.push(page('osm-spot', t ? tinted(t, t, 'dy-arena osm-spot-bg') : null,
      h('p', { class: 'osm-section' }, 'COVER STORY'),
      h('h2', { class: 'osm-headline osm-headline-sm' }, p.name.toUpperCase()),
      h('p', { class: 'osm-dek' }, `${x.story.role} · ${t ? t.name : 'Free agent'}${x.story.rec ? ` (${x.story.rec})` : ''} · OVR ${x.story.ovr ?? x.story.power}`),
      h('div', { class: 'osm-spot-star' }, h('div', { class: 'osm-potm-pic' }, pAvatar(p, 'card')),
        h('div', {}, h('p', { class: 'osm-body' }, x.story.angle),
          h('p', { class: 'osm-body' }, `${x.story.gp} games this season: ${line(x.story)}.${x.story.streak >= 3 ? ` The ${t.name} have won ${x.story.streak} straight.` : ''}`))),
      folio(n())));
  }
  if (x.profile && P(x.profile.pid)) {
    const p = P(x.profile.pid); const t = tm(x.profile.team);
    const tag = { hot: 'THE HOTTEST HAND', rookie: 'ROOKIE TO WATCH', opponent: 'YOUR NEXT OPPONENT', yours: 'ONE OF YOURS', veteran: 'THE VETERAN' }[x.profile.kind] || 'PROFILE';
    out.push(page('', h('p', { class: 'osm-section' }, `PLAYER PROFILE · ${tag}`),
      h('div', { class: 'osm-spot-star' }, h('div', { class: 'osm-potm-pic' }, pAvatar(p, 'card')),
        h('div', {}, h('p', { class: 'heading' }, p.name), h('p', { class: 'osm-dek' }, `${x.profile.role} · ${t ? t.name : ''} · OVR ${x.profile.ovr ?? x.profile.power} · season ${x.profile.seasons}`),
          h('p', { class: 'osm-body' }, line(x.profile)))),
      x.profile.qa.map(([q, a]) => h('div', {}, h('p', { class: 'osm-qhead' }, q.toUpperCase()), h('blockquote', { class: 'osm-quote' }, a, h('cite', {}, ` · ${p.name}`)))),
      folio(n())));
  }
  if (x.rookies?.length || x.prospects?.length) {
    out.push(page('', h('p', { class: 'osm-section' }, 'ROOKIE WATCH'),
      h('p', { class: 'osm-intro' }, 'The best first-year cards in the league so far.'),
      h('ul', { class: 'osm-awards' }, x.rookies.map((r) => who(r.pid, r.team, `${r.role} · OVR ${r.ovr ?? r.power} · ${line(r)}`))),
      x.prospects?.length ? [h('p', { class: 'osm-qhead' }, 'NEXT YEAR\'S CLASS: NAMES TO KNOW'),
        h('ul', { class: 'osm-news' }, x.prospects.map((r) => { const p = P(r.pid); return p ? h('li', {}, h('span', { class: 'dy-list-text' }, h('span', { class: 'heading' }, p.name), h('span', { class: 'caption gold' }, `${'★'.repeat(r.stars)}${'☆'.repeat(5 - r.stars)} · ${r.role} · ${r.series}`))) : null; }))] : null,
      folio(n())));
  }
  if (x.leaders) {
    const col = (label, list, unit) => h('div', { class: 'osm-leaders-col' }, h('p', { class: 'osm-qhead' }, label),
      h('ol', { class: 'osm-power' }, list.map((r, i) => { const p = P(r.pid); return p ? h('li', {}, h('span', { class: 'osm-rank' }, String(i + 1)), pAvatar(p, 'sm'), h('span', { class: 'dy-list-text' }, h('span', { class: 'heading' }, p.name), h('span', { class: 'caption muted' }, tm(r.team)?.abbr || '')), h('span', { class: 'dy-num gold' }, `${fmt(r.v)}${unit}`)) : null; })));
    out.push(page('', h('p', { class: 'osm-section' }, 'STAT LEADERS'),
      col('DAMAGE', x.leaders.dmg, ''), col('KNOCKOUTS', x.leaders.ko, ' KO'), col('WINS', x.leaders.w, ' W'), folio(n())));
  }
  if (x.trades?.length || x.loans?.length || x.hurt?.length) {
    out.push(page('', h('p', { class: 'osm-section' }, 'THE WIRE'),
      h('p', { class: 'osm-qhead' }, 'TRADES'),
      x.trades?.length ? h('ul', { class: 'osm-news' }, x.trades.map((r) => h('li', {}, crest(tm(r.a), 28), h('span', { class: 'dy-list-text' },
        h('span', { class: 'heading' }, `${tm(r.a).abbr} get ${r.aGot.join(' + ') || 'picks'}`), h('span', { class: 'caption muted' }, `${tm(r.b).abbr} get ${r.bGot.join(' + ') || 'picks'}${r.picks ? ' · picks moved' : ''}`))))) : h('p', { class: 'osm-body' }, 'Quiet on the trade front.'),
      h('p', { class: 'osm-qhead' }, 'LOANS'),
      x.loans?.length ? h('ul', { class: 'osm-news' }, x.loans.map((r) => { const p = P(r.pid); return p ? h('li', {}, pAvatar(p, 'sm'), h('span', { class: 'dy-list-text' }, h('span', { class: 'heading' }, p.name), h('span', { class: 'caption muted' }, `${tm(r.from).abbr} → ${tm(r.to).abbr} · through Week ${r.until}`))) : null; })) : h('p', { class: 'osm-body' }, 'No new loans.'),
      h('p', { class: 'osm-qhead' }, 'INJURY REPORT'),
      x.hurt?.length ? h('ul', { class: 'osm-news' }, x.hurt.map((r) => who(r.pid, r.team, `out ${r.weeks} more week${r.weeks === 1 ? '' : 's'}`))) : h('p', { class: 'osm-body' }, 'Everybody\'s healthy. For now.'),
      folio(n())));
  }
  if (x.hotseat?.length || x.rumors?.length) {
    out.push(page('', h('p', { class: 'osm-section' }, 'COACH HOT SEAT'),
      x.hotseat?.length ? h('ul', { class: 'osm-news' }, x.hotseat.map((r) => h('li', {}, crest(tm(r.team), 30), h('span', { class: 'dy-list-text' },
        h('span', { class: 'heading' }, `${r.you ? `${r.coach} (you)` : `Coach ${r.coach}`} · ${tm(r.team).abbr}`),
        h('span', { class: `caption ${r.level === 'HOT SEAT' ? 'loss' : 'gold'}` }, `${r.level} · ${r.w}-${r.l} · the front office wanted "${R.EXPECT_LABEL[r.stage].toLowerCase()}"${r.you ? '' : ` · ${r.type}`}`))))) : h('p', { class: 'osm-body' }, 'Every coach is safe. Somehow.'),
      h('p', { class: 'osm-section' }, 'RUMOR MILL'),
      h('p', { class: 'osm-intro' }, 'Heard it around the league. Some of it is even true.'),
      h('ul', { class: 'osm-teasers' }, (x.rumors || []).map((r) => h('li', {}, r))),
      folio(n())));
  }
  if (x.mail?.length) {
    out.push(page('', h('p', { class: 'osm-section' }, 'FAN MAILBAG'),
      x.mail.map((r) => h('div', { class: 'osm-mail' }, h('p', { class: 'osm-body' }, h('b', {}, r.q)), h('p', { class: 'caption muted' }, `— ${r.from}`), h('p', { class: 'osm-body' }, h('b', {}, 'OSM: '), r.a))),
      folio(n())));
  }
  return out;
}

// The spotlight quote. Old v0.16.0 issues still waiting on a choice run the
// Aura quote (the choice itself was retired).
function quoteBlock(m) {
  const sp = m.spotlight;
  const cite = h('cite', {}, `— ${ctx.coachName || 'the head coach'}, head coach`);
  const box = h('div', { class: 'osm-quote-box' });
  if (sp.press) fill(box, h('p', { class: 'osm-qhead' }, `FROM THE PRESS ROOM · ${sp.press.headline}`), h('blockquote', { class: 'osm-quote' }, sp.quote, cite),
    h('ul', { class: 'osm-press-fx' }, sp.press.effects.map((x) => h('li', {}, x)))); // v0.56.0: the coach's press conference
  else if (!sp.quotes) fill(box, h('blockquote', { class: 'osm-quote' }, sp.quote, cite));
  else if (sp.pick) fill(box, h('blockquote', { class: 'osm-quote' }, sp.quotes[sp.pick], cite),
    h('p', { class: `osm-boost is-${sp.pick}` }, `+${MD.boostAmount(sp.pick)} ${MD.boostLabel(sp.pick)} for your roster · weeks ${m.week + 1}–${m.week + MD.QUOTE_WEEKS}`));
  else fill(box, h('blockquote', { class: 'osm-quote' }, sp.quotes.aura, cite));
  return box;
}

// ---------- The season review issue ----------
function reviewPages(m) {
  const P = (pid) => (pid != null ? L.players[pid] : null);
  const r = m.row; const champ = team(r.champion); const ru = team(r.runnerUp);
  const page = (cls, ...kids) => h('article', { class: `osm-page ${cls}` }, ...kids);
  const folio = (n) => h('p', { class: 'osm-folio' }, `OSM · SEASON ${m.season} IN REVIEW · ${n}`);
  const cs = P(m.champStars[0]);
  const pages = [];
  pages.push(page('osm-cover osm-review-cover', tinted(champ, champ, 'dy-arena osm-cover-bg'),
    h('p', { class: 'osm-mast' }, 'OSM'),
    h('p', { class: 'osm-sub' }, `SEASON ${m.season} IN REVIEW · THE ZENITH CLASH ISSUE`),
    h('div', { class: 'osm-review-grail' }, trophy('The Celestial Grail', 250)),
    cs ? h('div', { class: 'osm-cover-star' }, pAvatar(cs, 'card')) : null,
    h('div', { class: 'osm-cover-text' }, h('p', { class: 'osm-kicker' }, 'CHAMPIONS'), h('h2', { class: 'osm-headline' }, champ.name.toUpperCase()), h('p', { class: 'osm-dek' }, m.cover.line)),
    h('ul', { class: 'osm-teasers' }, m.teasers.map((t) => h('li', {}, t))),
    crest(champ, 56)));
  pages.push(page('', h('p', { class: 'osm-section' }, 'THE ZENITH CLASH'),
    h('div', { class: 'osm-clash' }, crest(champ, 110), h('div', { class: 'osm-clash-score' }, h('p', { class: 'osm-rank' }, `${r.score[0]}–${r.score[1]}`), trophy('The Celestial Grail', 120)), crest(ru, 110)),
    h('p', { class: 'osm-intro' }, `${champ.name} (${r.record}) beat ${ru.name} for the Celestial Grail. Head coach: ${r.coach}.`),
    h('p', { class: 'osm-section osm-section-sm' }, 'THE CHAMPIONS\' STARS'),
    h('ul', { class: 'osm-potm' }, m.champStars.map((pid) => { const p = P(pid); return p ? h('li', {}, h('div', { class: 'osm-potm-pic' }, pAvatar(p, 'card')), h('p', { class: 'heading' }, p.name), h('p', { class: 'caption muted' }, `${p.role} · ${fmt(p.stats.dmg)} dmg · ${p.stats.ko} KOs`)) : null; })),
    folio(2)));
  const gpp = P(r.prodigy);
  pages.push(page('', h('p', { class: 'osm-section' }, 'AWARDS NIGHT'),
    h('div', { class: 'osm-race-top' }, trophy(R.AWARDS.prodigy, 180, 'dy-trophy osm-gpp'),
      h('div', {}, h('p', { class: 'label-spaced' }, 'GENERATIONAL PLAYER TROPHY'), gpp ? h('div', { class: 'osm-potm-pic osm-gpp-pic' }, pAvatar(gpp, 'card')) : null, h('p', { class: 'heading' }, r.prodigyName), h('p', { class: 'caption muted' }, team(r.prodigyTeam)?.name || ''))),
    h('ul', { class: 'osm-awards' }, [...R.ROLES.map((x) => [R.AWARDS[x], r.roleAwards?.[x]]), [R.AWARDS.awakening, r.awakening], [R.AWARDS.phoenix, r.phoenix]].filter(([, pid]) => pid != null).map(([name, pid]) => { const p = P(pid); return h('li', {}, trophy(name, 54), h('span', { class: 'dy-list-text' }, h('span', { class: 'heading' }, p ? p.name : '—'), h('span', { class: 'caption muted' }, name))); }),
      h('li', {}, trophy(R.AWARDS.coach, 54), h('span', { class: 'dy-list-text' }, h('span', { class: 'heading' }, team(r.coachOfYear).coachName), h('span', { class: 'caption muted' }, `${R.AWARDS.coach} · ${team(r.coachOfYear).name}`)))),
    folio(3)));
  pages.push(page('', h('p', { class: 'osm-section' }, 'DIVISIONS & RIVALRIES'),
    h('ul', { class: 'osm-awards' }, r.divisions.map((i) => h('li', {}, trophy(R.DIV_TROPHY[team(i).div], 54), h('span', { class: 'dy-list-text' }, h('span', { class: 'heading' }, team(i).name), h('span', { class: 'caption muted' }, `${R.DIV_TROPHY[team(i).div]} · ${R.DIVISIONS[team(i).div]} Division`))))),
    h('ul', { class: 'osm-rivals' }, Object.entries(r.rivals).map(([name, holder]) => h('li', {}, trophy(name, 80, 'dy-trophy osm-rival-trophy'), h('p', { class: 'heading' }, name), h('p', { class: 'caption gold' }, `Kept by ${team(holder).abbr}`)))),
    h('p', { class: 'osm-intro' }, `Best record: ${team(m.best).name} (${team(m.best).w}-${team(m.best).l}). Bottom of the table: ${team(m.worst).name}.`),
    folio(4)));
  const t = me(); const mine = m.mine;
  pages.push(page('osm-spot', tinted(t, t, 'dy-arena osm-spot-bg'),
    h('p', { class: 'osm-section' }, `YOUR SEASON · ${team(mine?.team ?? t.i).name.toUpperCase()}`),
    mine ? h('h2', { class: 'osm-headline osm-headline-sm' }, `${mine.w}-${mine.l}${mine.champion ? ' · CHAMPIONS' : mine.playoffs ? ' · PLAYOFFS' : ''}`) : null,
    mine ? h('p', { class: 'osm-body' }, `${mine.champion ? 'You won it all.' : mine.playoffs ? 'You made the playoffs.' : 'You missed the playoffs.'} The front office says you ${mine.met ? 'met' : 'missed'} expectations. Job security: ${L.user?.security}.`) : null,
    h('p', { class: 'osm-section osm-section-sm' }, 'BIGGEST AURA RISERS · IT CARRIES INTO NEXT SEASON'),
    h('ol', { class: 'osm-power' }, m.auraTop.map((x, i) => { const p = P(x.pid); return p ? h('li', {}, h('span', { class: 'osm-rank' }, String(i + 1)), pAvatar(p), h('span', { class: 'dy-list-text' }, h('span', { class: 'heading' }, p.name), h('span', { class: 'caption muted' }, x.team != null ? team(x.team).name : '')), h('span', { class: 'dy-num gold' }, `${x.aura}${x.gain ? ` (+${x.gain})` : ''}`)) : null; })),
    h('p', { class: 'osm-next' }, 'SEE YOU IN THE OFF-SEASON'),
    folio(5)));
  return pages;
}

function playoffPages(m) {
  const P = (pid) => (pid != null ? L.players[pid] : null);
  const page = (cls, ...kids) => h('article', { class: `osm-page ${cls}` }, ...kids);
  const folio = (n) => h('p', { class: 'osm-folio' }, `OSM · SEASON ${m.season} · ${m.issue} · ${n}`);
  const pages = [];
  const raceList = () => h('ol', { class: 'osm-power' }, m.race.map((pid, i) => { const p = P(pid); return p ? h('li', {}, h('span', { class: 'osm-rank' }, String(i + 1)), pAvatar(p), h('span', { class: 'dy-list-text' }, h('span', { class: 'heading' }, p.name), h('span', { class: 'caption muted' }, `${p.role} · ${p.team != null ? team(p.team).abbr : ''}`)), h('span', { class: 'dy-num gold' }, R.oddsFor(i, 0, 0))) : null; }));
  if (m.playoff === 'playin') {
    const fav = team(m.cover.team); const cs = P(m.cover.pid);
    pages.push(page('osm-cover', tinted(fav, fav, 'dy-arena osm-cover-bg'),
      h('p', { class: 'osm-mast' }, 'OSM'), h('p', { class: 'osm-sub' }, `SEASON ${m.season} PLAYOFF ISSUE · THE FIELD IS SET`),
      cs ? h('div', { class: 'osm-cover-star' }, pAvatar(cs, 'card')) : null,
      h('div', { class: 'osm-cover-text' }, h('p', { class: 'osm-kicker' }, 'THE NO. 1 SEED'), h('h2', { class: 'osm-headline' }, fav.name.toUpperCase()), h('p', { class: 'osm-dek' }, m.cover.line)),
      h('ul', { class: 'osm-teasers' }, [`Play-in: ${team(m.games[0].home).abbr} vs ${team(m.games[0].away).abbr}, ${team(m.games[1].home).abbr} vs ${team(m.games[1].away).abbr}`, m.mine && m.mine.seed ? `${me().name}: the No. ${m.mine.seed} seed` : null, 'Who just missed'].filter(Boolean).map((t) => h('li', {}, t))),
      crest(fav, 56)));
    pages.push(page('', h('p', { class: 'osm-section' }, 'THE FIELD'),
      h('p', { class: 'osm-intro' }, 'Seeds 1–4 won their divisions. 5 and 6 are in. 7–10 play one game for the last two spots.'),
      h('ol', { class: 'osm-power' }, m.field.map((x) => h('li', { class: me().i === x.team ? 'is-me' : '' }, h('span', { class: 'osm-rank' }, String(x.seed)), crest(team(x.team), 34),
        h('span', { class: 'dy-list-text' }, h('span', { class: 'heading' }, team(x.team).name), h('span', { class: 'caption muted' }, x.seed <= 4 ? 'Division champion' : x.seed <= 6 ? 'In' : 'Play-in')), h('span', { class: 'dy-num' }, `${x.w}-${x.l}`)))),
      folio(2)));
    pages.push(page('', h('p', { class: 'osm-section' }, 'THE PLAY-IN'),
      h('p', { class: 'osm-intro' }, 'One game. Win and you\'re in the quarterfinals. Lose and the season is over.'),
      ...m.games.map((g, i) => h('div', { class: 'osm-clash' }, crest(team(g.home), 80), h('div', { class: 'osm-clash-score' }, h('p', { class: 'heading' }, `${i === 0 ? '7 vs 10' : '8 vs 9'}`), h('p', { class: 'caption muted' }, `${team(g.home).abbr} ${g.odds}% · ${team(g.away).abbr} ${100 - g.odds}%`)), crest(team(g.away), 80))),
      m.bubble.length ? h('p', { class: 'osm-section osm-section-sm' }, 'JUST MISSED') : null,
      m.bubble.length ? h('ul', { class: 'osm-news' }, m.bubble.map((i) => h('li', {}, crest(team(i), 30), h('span', { class: 'dy-list-text' }, h('span', { class: 'heading' }, team(i).name), h('span', { class: 'caption muted' }, `${team(i).w}-${team(i).l}. So close.`))))) : null,
      folio(3)));
    pages.push(page('', h('p', { class: 'osm-section' }, 'THE GPT RACE'), h('p', { class: 'osm-intro' }, 'The Generational Player Trophy goes to the best player of the season.'), raceList(), folio(4)));
  } else {
    const a = team(m.cover.team); const b = team(m.cover.team2);
    const pA = P(m.cover.pidA); const pB = P(m.cover.pidB);
    pages.push(page('osm-cover', tinted(a, b, 'dy-arena osm-cover-bg'),
      h('p', { class: 'osm-mast' }, 'OSM'), h('p', { class: 'osm-sub' }, `SEASON ${m.season} · THE ZENITH CLASH ISSUE`),
      h('div', { class: 'osm-clash osm-clash-cover' }, pA ? pAvatar(pA, 'card') : crest(a, 90), trophy('The Celestial Grail', 120), pB ? pAvatar(pB, 'card') : crest(b, 90)),
      h('div', { class: 'osm-cover-text' }, h('p', { class: 'osm-kicker' }, 'FOR THE CELESTIAL GRAIL'), h('h2', { class: 'osm-headline' }, `${a.abbr} VS ${b.abbr}`), h('p', { class: 'osm-dek' }, m.cover.line)),
      h('ul', { class: 'osm-teasers' }, [`The odds: ${a.abbr} ${m.odds}%, ${b.abbr} ${100 - m.odds}%`, 'How they got here', m.mine?.inFinal ? 'Your shot at the Grail' : null].filter(Boolean).map((t) => h('li', {}, t)))));
    const path = (t, list) => h('div', { class: 'osm-path' }, h('div', { class: 'osm-path-head' }, crest(t, 44), h('p', { class: 'heading' }, t.name)),
      list.length ? h('ul', { class: 'osm-news' }, list.map((x) => h('li', {}, h('span', { class: 'caption muted' }, { playin: 'Play-in', quarters: 'Quarterfinal', semis: 'Semifinal' }[x.round]), h('span', { class: 'heading' }, `beat ${team(x.opp).abbr} ${x.score[0]}–${x.score[1]}`)))) : h('p', { class: 'caption muted' }, 'A bye straight through.'));
    pages.push(page('', h('p', { class: 'osm-section' }, 'HOW THEY GOT HERE'), path(a, m.pathA), path(b, m.pathB), folio(2)));
    pages.push(page('', h('p', { class: 'osm-section' }, 'THE STARS'),
      ...[[a, m.stars[0]], [b, m.stars[1]]].map(([t, pids]) => h('div', {}, h('p', { class: 'osm-section osm-section-sm' }, t.name.toUpperCase()),
        h('ul', { class: 'osm-potm' }, pids.map((pid) => { const p = P(pid); return p ? h('li', {}, h('div', { class: 'osm-potm-pic' }, pAvatar(p, 'card')), h('p', { class: 'heading' }, p.name), h('p', { class: 'caption muted' }, `${p.role} · OVR ${ovr(p, R.effPower(L, p))}`)) : null; })))),
      folio(3)));
    pages.push(page('', h('p', { class: 'osm-section' }, 'THE GPT RACE'), raceList(), h('p', { class: 'osm-next' }, 'THE ZENITH CLASH IS NEXT'), folio(4)));
  }
  return pages;
}

function preseasonPages(m) {
  const P = (pid) => (pid != null ? L.players[pid] : null);
  const page = (cls, ...kids) => h('article', { class: `osm-page ${cls}` }, ...kids);
  const folio = (n) => h('p', { class: 'osm-folio' }, `OSM · SEASON ${m.season} PRESEASON · ${n}`);
  const fav = team(m.cover.team); const cs = P(m.cover.pid);
  const [a, b] = m.clash.map(team);
  const pages = [];
  pages.push(page('osm-cover', tinted(fav, fav, 'dy-arena osm-cover-bg'),
    h('p', { class: 'osm-mast' }, 'OSM'),
    h('p', { class: 'osm-sub' }, `SEASON ${m.season} PRESEASON ISSUE · WHO WINS IT ALL?`),
    cs ? h('div', { class: 'osm-cover-star' }, pAvatar(cs, 'card')) : null,
    h('div', { class: 'osm-cover-text' }, h('p', { class: 'osm-kicker' }, 'THE FAVORITES'), h('h2', { class: 'osm-headline' }, fav.name.toUpperCase()), h('p', { class: 'osm-dek' }, m.cover.line)),
    h('ul', { class: 'osm-teasers' }, m.teasers.map((t) => h('li', {}, t))),
    crest(fav, 56)));
  pages.push(page('', h('p', { class: 'osm-section' }, 'PRESEASON POWER 10'),
    h('p', { class: 'osm-intro' }, 'Ranked by roster strength before a single fight.'),
    h('ol', { class: 'osm-power' }, m.power.map((x, i) => h('li', { class: me().i === x.team ? 'is-me' : '' }, h('span', { class: 'osm-rank' }, String(i + 1)), crest(team(x.team), 36),
      h('span', { class: 'dy-list-text' }, h('span', { class: 'heading' }, team(x.team).name), h('span', { class: 'caption muted' }, `${R.STAGE_LABEL[x.stage]} · coach ${team(x.team).coachName}`)), h('span', { class: 'dy-num' }, String(x.s))))),
    folio(2)));
  if ((m.toughest || []).length) pages.push(page('', h('p', { class: 'osm-section' }, 'TOUGHEST PLACES TO PLAY'),
    h('p', { class: 'osm-intro' }, 'Ranked from last season: home record, playoff wins, a title and a loud, famous roster. Bring earplugs.'),
    toughList(L, m.toughest), folio('2B')));
  // v0.49.0: teams on the move and new divisions.
  if ((m.relocations || []).length) pages.push(page('', h('p', { class: 'osm-section' }, 'TEAM ON THE MOVE'),
    h('p', { class: 'osm-intro' }, 'New city, new name, new era. The old history stays where it was made.'),
    h('ul', { class: 'osm-awards' }, m.relocations.map((x) => h('li', {}, crest(team(x.team), 54), h('span', { class: 'dy-list-text' },
      h('span', { class: 'heading' }, `${x.from} are now the ${x.to}`),
      h('span', { class: 'caption muted' }, `${x.fromPlace} → ${x.city} · ${x.kept}% of the fans made the trip`),
      x.altitude ? h('span', { class: 'caption dy-arena-note' }, '⛰️ And they get the altitude.') : x.lostAltitude ? h('span', { class: 'caption dy-arena-note' }, '⛰️ They left the altitude behind.') : null)))),
    folio('2C')));
  if (m.realign) pages.push(page('', h('p', { class: 'osm-section' }, 'REALIGNMENT'),
    h('p', { class: 'osm-intro' }, m.realign.swaps.map((x) => `${team(x.team).abbr} to the ${R.DIVISIONS[x.to]}, ${team(x.other).abbr} to the ${R.DIVISIONS[x.from]}.`).join(' ')),
    h('div', { class: 'osm-divs' }, m.realign.divs.map((ids, d) => h('div', {}, h('p', { class: 'heading' }, `${R.DIVISIONS[d].toUpperCase()}`),
      h('p', { class: 'caption muted' }, ids.map((i) => team(i).abbr).join(' · '))))),
    folio('2D')));
  pages.push(page('', h('p', { class: 'osm-section' }, 'OUR PICKS'),
    h('ul', { class: 'osm-awards' }, m.divPicks.map((i) => h('li', {}, trophy(R.DIV_TROPHY[team(i).div], 54), h('span', { class: 'dy-list-text' }, h('span', { class: 'heading' }, team(i).name), h('span', { class: 'caption muted' }, `Wins the ${R.DIVISIONS[team(i).div]} Division`))))),
    h('p', { class: 'osm-section osm-section-sm' }, 'THE ZENITH CLASH PICK'),
    h('div', { class: 'osm-clash' }, crest(a, 96), h('div', { class: 'osm-clash-score' }, trophy('The Celestial Grail', 110), h('p', { class: 'caption muted' }, `${a.abbr} over ${b.abbr}`)), crest(b, 96)),
    h('p', { class: 'osm-section osm-section-sm' }, 'GPT FAVORITES'),
    h('ol', { class: 'osm-power' }, m.gpt.map((pid, i) => { const p = P(pid); return p ? h('li', {}, h('span', { class: 'osm-rank' }, String(i + 1)), pAvatar(p), h('span', { class: 'dy-list-text' }, h('span', { class: 'heading' }, p.name), h('span', { class: 'caption muted' }, `${p.role} · ${p.team != null ? team(p.team).name : ''}`)), h('span', { class: 'dy-num gold' }, String(p.power))) : null; })),
    folio(3)));
  pages.push(page('', h('p', { class: 'osm-section' }, 'THE OFF-SEASON'),
    m.moves.length ? h('ul', { class: 'osm-news' }, m.moves.map((n) => h('li', {}, crest(team(n.team), 30), h('span', { class: 'dy-list-text' }, h('span', { class: 'caption muted' }, n.kind), h('span', { class: 'heading' }, n.title))))) : h('p', { class: 'osm-intro' }, 'A quiet off-season around the AFL.'),
    m.rookies.length ? h('p', { class: 'osm-section osm-section-sm' }, 'ROOKIES TO WATCH') : null,
    m.rookies.length ? h('ul', { class: 'osm-potm' }, m.rookies.map((pid) => { const p = P(pid); return p ? h('li', {}, h('div', { class: 'osm-potm-pic' }, pAvatar(p, 'card')), h('p', { class: 'heading' }, p.name), h('p', { class: 'caption muted' }, `No. ${p.draftPick} pick · ${p.role} · ${p.team != null ? team(p.team).abbr : ''}`)) : null; })) : null,
    folio(4)));
  const mine = m.mine; const t = mine ? team(mine.team) : me();
  const pct = mine ? Math.round(100 * (1 - (mine.rank - 1) / (L.teams.length - 1))) : 0;
  pages.push(page('osm-spot', tinted(t, t, 'dy-arena osm-spot-bg'),
    h('p', { class: 'osm-section' }, `YOUR OUTLOOK · ${t.name.toUpperCase()}`),
    mine ? h('h2', { class: 'osm-headline osm-headline-sm' }, `RANKED NO. ${mine.rank} OF ${L.teams.length}`) : null,
    mine ? h('p', { class: 'osm-body' }, `${mine.rank <= 4 ? 'The experts have you in the hunt for the Grail.' : mine.rank <= 12 ? 'A playoff push is realistic if the stars show up.' : mine.rank <= 20 ? 'The middle of the pack. Somebody has to surprise.' : 'Nobody expects much. Prove them wrong.'} The front office wants: ${mine.expect === 'contender' ? 'a playoff spot' : mine.expect === 'few' ? '7 wins or the playoffs' : 'more wins than last season'}. Job security: ${mine.security}.`) : null,
    mine ? h('div', { class: 'osm-meter' }, h('span', { style: `width:${pct}%` })) : null,
    h('p', { class: 'osm-next' }, 'WEEK 1 IS HERE'),
    folio(5)));
  return pages;
}

// The coach's face: their photo, else their player icon, else the crest.
function coachFace(photo, t) {
  if (photo) return h('img', { src: photo, alt: '', class: 'osm-coach-img' });
  const ic = characters.get(L?.user?.faceCid ?? profile.value.iconId); // v0.56.0: a former player keeps his face
  return ic ? avatar(ic, characters, 'card') : crest(t, 140);
}

export async function openOsm(league, m, opts) {
  L = league; ctx = opts;
  m.read = true; if (opts.save) opts.save();
  const pages = m.legacy && opts.legacyPages ? await opts.legacyPages(m) : m.playoff ? playoffPages(m) : m.preseason ? preseasonPages(m) : m.review ? reviewPages(m) : magPages(m, opts.photo || null);
  if (opts.extraPages) pages.push(...opts.extraPages(m).filter(Boolean));
  const wide = () => window.innerWidth / (window.__uiZoom || 1) >= 1000;
  // Spreads: the cover alone, then pairs (on wide screens).
  const spreads = () => (wide() ? [[0], ...Array.from({ length: Math.ceil((pages.length - 1) / 2) }, (_, k) => [1 + k * 2, 2 + k * 2].filter((i) => i < pages.length))] : pages.map((_, i) => [i]));
  let sp = spreads(); let at = 0; let busy = false;
  const book = h('div', { class: 'osm-book' });
  const count = h('p', { class: 'caption muted osm-count', 'aria-live': 'polite' });
  const prev = h('button', { class: 'btn btn-secondary', onClick: () => turn(-1) }, '‹ Back');
  const next = h('button', { class: 'btn btn-primary', onClick: () => turn(1) }, 'Next ›');
  const paint = () => {
    fill(book, sp[at].map((i) => pages[i]));
    book.classList.toggle('is-spread', sp[at].length > 1);
    count.textContent = sp[at].length > 1 ? `Pages ${sp[at][0] + 1}–${sp[at][1] + 1} of ${pages.length}` : `Page ${sp[at][0] + 1} of ${pages.length}`;
    prev.disabled = at === 0; next.textContent = at === sp.length - 1 ? 'Close' : 'Next ›';
  };
  const reduce = () => document.documentElement.classList.contains('reduce-motion') || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function turn(d) {
    if (busy) return;
    sfx.play('flip');
    if (d > 0 && at === sp.length - 1) { close(); return; }
    const to = at + d; if (to < 0 || to >= sp.length) return;
    if (reduce()) { at = to; paint(); return; }
    busy = true;
    book.classList.add(d > 0 ? 'turn-out-next' : 'turn-out-prev');
    setTimeout(() => {
      at = to; paint();
      book.classList.remove('turn-out-next', 'turn-out-prev');
      book.classList.add(d > 0 ? 'turn-in-next' : 'turn-in-prev');
      setTimeout(() => { book.classList.remove('turn-in-next', 'turn-in-prev'); busy = false; }, 260);
    }, 230);
  }
  let x0 = null;
  book.addEventListener('pointerdown', (e) => { x0 = e.clientX; });
  book.addEventListener('pointerup', (e) => { if (x0 == null) return; const dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 50) turn(dx < 0 ? 1 : -1); });
  const onKey = (e) => { if (e.key === 'ArrowRight') turn(1); else if (e.key === 'ArrowLeft') turn(-1); else if (e.key === 'Escape') close(); };
  const onResize = () => { const first = sp[at][0]; sp = spreads(); at = Math.max(0, sp.findIndex((s) => s.includes(first))); paint(); };
  document.addEventListener('keydown', onKey); window.addEventListener('resize', onResize);
  const root = opts.root;
  function close() { document.removeEventListener('keydown', onKey); window.removeEventListener('resize', onResize); opts.onClose(); }
  const prevCleanup = root._cleanup || (() => {});
  root._cleanup = () => { document.removeEventListener('keydown', onKey); window.removeEventListener('resize', onResize); prevCleanup(); root._cleanup = prevCleanup; };
  fill(root, opts.header(m.playoff ? `OSM · SEASON ${m.season} · ${m.issue}` : m.preseason ? `OSM · SEASON ${m.season} PRESEASON` : m.review ? `OSM · SEASON ${m.season} IN REVIEW` : m.legacy ? 'OSM · THE FINAL ISSUE' : `OSM · SEASON ${m.season} · ISSUE ${m.issue}`, close),
    h('div', { class: 'osm-reader' }, book, h('div', { class: 'osm-controls' }, prev, count, next)));
  paint();
}

// ---------- v0.48.0: this season's Toughest Places to Play ----------
export function toughList(league, list) {
  L = league;
  return h('ol', { class: 'osm-power dy-tough' }, list.map((x) => {
    const t = team(x.team); const tier = R.TOUGH_TIERS.find((y) => x.rank <= y.upTo);
    const move = x.last == null ? 'NEW' : x.last > x.rank ? `▲${x.last - x.rank}` : x.last < x.rank ? `▼${x.rank - x.last}` : '–';
    return h('li', { class: myTeamIndex() === x.team ? 'is-me' : '' }, h('span', { class: 'osm-rank' }, String(x.rank)), crest(t, 34),
      h('span', { class: 'dy-list-text' }, h('span', { class: 'heading' }, t.arena), h('span', { class: 'caption muted' }, `${t.name}${x.homeW != null ? ` · ${x.homeW}-${x.homeL} at home last season` : ''}`),
        h('span', { class: 'caption gold' }, `+${tier.meter} special meter at home${tier.visitors ? ` · visitors −${tier.visitors} Power` : ''}`)),
      h('span', { class: `dy-num ${move.startsWith('▲') || move === 'NEW' ? 'win' : move.startsWith('▼') ? 'loss' : 'muted'}` }, move));
  }));
}

// A cover thumbnail for the shelf (both modes).
export function osmThumb(league, m, onOpen, fallbackTeam) {
  const p = league.players[m.cover.pid];
  const t = m.cover.team != null ? league.teams[m.cover.team] : fallbackTeam;
  return h('button', { class: 'osm-thumb', style: t ? `--c1:${t.c1};--c2:${t.c2}` : '', onClick: () => onOpen(m), 'aria-label': `OSM season ${m.season} issue ${m.issue}` },
    h('span', { class: 'osm-thumb-mast' }, 'OSM'),
    p ? h('span', { class: 'osm-thumb-star' }, pAvatar(p, 'card')) : null,
    m.legacy ? h('span', { class: 'osm-thumb-legacy' }, 'FINAL ISSUE') : m.playoff ? h('span', { class: 'osm-thumb-legacy' }, m.issue) : m.preseason ? h('span', { class: 'osm-thumb-legacy' }, 'PRESEASON') : m.review ? h('span', { class: 'osm-thumb-legacy' }, 'SEASON REVIEW') : null,
    h('span', { class: 'osm-thumb-meta' }, m.review || m.legacy || m.preseason || m.playoff ? `S${m.season}` : `S${m.season} · #${m.issue}`),
    !m.read ? h('span', { class: 'osm-new' }, 'NEW') : null);
}
