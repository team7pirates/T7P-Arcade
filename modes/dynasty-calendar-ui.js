// v0.50.0: draws the season Calendar (data from dynasty-calendar.js).
import { h } from '../core/ui.js';
import * as R from './dynasty-rules.js';
import * as CAL from './dynasty-calendar.js';

const crestImg = (t, size) => h('img', { class: 'dy-crest', src: R.crestSrc(t), alt: '', width: String(size), height: String(size), style: `width:${size}px;height:${size}px` });

export function comingUpPanel(L, ti, title = 'COMING UP') {
  const list = CAL.comingUp(L, ti);
  if (!list.length) return null;
  return h('section', { class: 'dy-panel dy-cal-soon' }, h('h2', { class: 'dy-h' }, `📅 ${title}`),
    h('ul', { class: 'dy-cal-soon-list' }, list.map((x) => h('li', {}, h('span', { class: 'dy-cal-ic', 'aria-hidden': 'true' }, x.icon), h('span', {}, x.text)))));
}

function cellView(L, c) {
  const g = c.game; const opp = g ? L.teams[g.opp] : null;
  const res = g && g.result;
  const label = [c.label, g ? `${g.home ? 'vs' : 'at'} ${opp.name}` : '', res ? `${res.won ? 'won' : 'lost'} ${res.score[0]}-${res.score[1]}` : '', c.note || '', ...c.events.map((e) => e.text)].filter(Boolean).join(', ');
  return h('li', { class: `dy-cal-cell is-${c.state}${res ? (res.won ? ' is-win' : ' is-loss') : ''}${c.events.some((e) => e.kind === 'rival') ? ' is-rival' : ''}`, 'aria-label': label, 'aria-current': c.state === 'now' ? 'date' : null },
    h('div', { class: 'dy-cal-top' }, h('span', { class: 'dy-cal-day' }, c.short), c.state === 'now' ? h('span', { class: 'dy-cal-now' }, 'NOW') : null),
    g ? h('div', { class: 'dy-cal-game' }, crestImg(opp, 34),
      h('span', { class: 'dy-list-text' }, h('span', { class: 'caption muted' }, g.home ? 'HOME vs' : 'AWAY at'), h('span', { class: 'dy-cal-opp' }, opp.abbr)),
      res ? h('span', { class: `dy-res ${res.won ? 'win' : 'loss'}` }, `${res.won ? 'W' : 'L'} ${res.score[0]}–${res.score[1]}`) : null)
      : c.icon ? h('div', { class: 'dy-cal-big', 'aria-hidden': 'true' }, c.icon) : null,
    c.note ? h('p', { class: `caption ${c.note === 'CHAMPIONS' ? 'gold' : 'muted'}` }, c.note) : null,
    c.events.length ? h('ul', { class: 'dy-cal-ev' }, c.events.map((e) => h('li', { class: `is-${e.kind}` }, h('span', { 'aria-hidden': 'true' }, e.icon), ` ${e.text}`))) : null);
}

export function calendarView(L, ti, opts = {}) {
  const cal = CAL.seasonCalendar(L, ti, opts);
  return h('div', { class: 'dy-cal' },
    cal.groups.map((gr) => h('section', { class: 'dy-panel dy-cal-group' },
      h('h2', { class: 'dy-h' }, `${gr.label} · SEASON ${cal.season}`),
      h('ol', { class: `dy-cal-grid is-${gr.id}` }, gr.cells.map((c) => cellView(L, c))))),
    h('p', { class: 'caption muted dy-cal-key' }, '🏆 Trophy rivalry · 🔥 Rivalry Week · 📣 Toughest Places to Play · ⛰️ Altitude · ⏰ Trade deadline · 📰 Magazine drops'));
}
