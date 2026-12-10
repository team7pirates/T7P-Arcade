// Summer League results (v0.59.0), the same view in Dynasty and My Career.
// summerView(L, S, { team, extra }) → an element. team: the team to
// highlight (and whose rookie reveals to show first). extra: elements the
// mode adds on top (your line, sign-a-standout buttons).

import { h } from '../core/ui.js';
import * as O from './dynasty-off.js';
import * as SL from './summer-league.js';
import { crest, trophy, pAvatar, fmt } from './afl-view.js';

const TAG = { Diamond: '💎 Diamond', 'Broken diamond': '💔 Broken diamond', 'No read': 'Solid' };
export const tagLabel = (tag) => TAG[tag] || tag;

export function summerView(L, S, { team = null, extra = [] } = {}) {
  const T = (i) => L.teams[i]; const P = (pid) => L.players[pid];
  const fin = S.final; const win = fin.winner; const lose = win === fin.a ? fin.b : fin.a;
  const m = P(S.mvp.pid);
  const mine = team != null ? S.reveals.filter((x) => x.team === team) : [];
  const gems = S.reveals.filter((x) => x.tag !== 'No read' && x.team !== team).slice(0, 6);
  const row = (x, i) => h('li', { class: x.team === team ? 'is-you' : '' }, h('span', { class: 'dy-num' }, String(i + 1)), crest(T(x.team), 24),
    h('span', { class: 'dy-list-text' }, h('span', {}, T(x.team).name), h('span', { class: 'caption muted' }, `${x.w}-${x.l}${x.rd ? ` · rounds ${x.rd > 0 ? '+' : ''}${x.rd}` : ''}`)));
  const pline = (x, i) => { const p = P(x.pid); return h('li', { class: x.team === team ? 'is-you' : '' }, h('span', { class: 'dy-num' }, String(i + 1)), pAvatar(p),
    h('span', { class: 'dy-list-text' }, h('span', {}, `${p.name}${p.team == null ? ' · unsigned' : ''}`), h('span', { class: 'caption muted' }, `${T(x.team).abbr} · ${x.gp} games, ${x.w} W · ${fmt(x.dmg)} dmg · ${x.ko} KO`))); };
  return h('div', { class: 'sl-view' },
    h('section', { class: 'dy-panel sl-hero' },
      h('div', { class: 'sl-trophies' }, trophy(SL.CUP, 120, 'dy-trophy'), trophy(SL.MVP, 120, 'dy-trophy')),
      h('p', { class: 'label-spaced gold' }, `SUMMER LEAGUE · BEFORE SEASON ${S.season}`),
      h('h2', { class: 'heading' }, `${T(win).name} win ${SL.CUP}`),
      h('p', { class: 'body-text' }, `Final: ${T(win).abbr} ${Math.max(...fin.score)}–${Math.min(...fin.score)} ${T(lose).abbr}. Semifinals: ${S.semis.map((g) => `${T(g.winner).abbr} over ${T(g.winner === g.a ? g.b : g.a).abbr}`).join(', ')}.`),
      h('div', { class: 'mc-me-row' }, pAvatar(m, 'md'), h('span', { class: 'dy-list-text' }, h('span', { class: 'label-spaced gold' }, SL.MVP.toUpperCase()),
        h('span', { class: 'heading' }, m.name), h('span', { class: 'caption muted' }, `${T(S.mvp.team).name} · ${S.mvp.w}-${S.mvp.gp - S.mvp.w} · ${fmt(S.mvp.dmg)} damage · ${S.mvp.ko} KO`)))),
    ...extra.filter(Boolean),
    mine.length ? h('section', { class: 'dy-panel' }, h('h2', { class: 'dy-h' }, 'YOUR ROOKIES: THE REVEAL'),
      h('p', { class: 'caption muted' }, 'Summer League shows what every rookie really is, like a deep scout.'),
      h('ul', { class: 'dy-list' }, mine.map((x) => { const p = P(x.pid); return h('li', {}, pAvatar(p), h('span', { class: 'dy-list-text' }, h('span', {}, p.name), h('span', { class: `caption ${x.tag === 'Diamond' ? 'gold' : x.tag === 'Broken diamond' ? 'loss' : 'muted'}` }, `${tagLabel(x.tag)} · ${O.TAG_HELP[x.tag] || 'Could turn out Normal, Star or Superstar'}`))); }))) : null,
    gems.length ? h('section', { class: 'dy-panel' }, h('h2', { class: 'dy-h' }, 'AROUND THE LEAGUE'),
      h('ul', { class: 'dy-list' }, gems.map((x) => { const p = P(x.pid); return h('li', {}, pAvatar(p), h('span', { class: 'dy-list-text' }, h('span', {}, `${p.name} · ${x.team != null && T(x.team) ? T(x.team).abbr : 'unsigned'}`), h('span', { class: `caption ${x.tag === 'Diamond' ? 'gold' : 'loss'}` }, tagLabel(x.tag)))); }))) : null,
    h('section', { class: 'dy-panel' }, h('h2', { class: 'dy-h' }, 'STANDINGS (TOP 8)'), h('ul', { class: 'dy-list' }, S.standings.slice(0, 8).map(row)),
      team != null && S.standings.findIndex((x) => x.team === team) >= 8 ? h('p', { class: 'caption muted' }, `${T(team).name}: ${S.standings.find((x) => x.team === team).w}-${S.standings.find((x) => x.team === team).l} (No. ${S.standings.findIndex((x) => x.team === team) + 1}).`) : null),
    h('section', { class: 'dy-panel' }, h('h2', { class: 'dy-h' }, 'TOP PERFORMERS'), h('ul', { class: 'dy-list' }, S.lines.slice(0, 10).map(pline))));
}
