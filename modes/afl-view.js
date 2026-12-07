// Small AFL view helpers shared by Dynasty, My Career and the OSM reader
// (v0.55.0: moved out of dynasty.js). None of them read the league.

import { h, avatar } from '../core/ui.js';
import { characters } from '../core/characters.js';
import * as R from './dynasty-rules.js';
import * as RV from './dynasty-rivalry.js';

export const crestUrl = (t) => R.crestSrc(t);
export const arenaUrl = (t) => `art/afl/arenas/${R.ARENA_ART[t.div]}.webp`;
export const ROLE_CLASS = (r) => `role-${(r || '').toLowerCase()}`;
export const fmt = (n) => Math.round(n).toLocaleString();

export function crest(t, size = 32) {
  return h('img', { class: 'dy-crest', src: crestUrl(t), alt: '', width: String(size), height: String(size), style: `width:${size}px;height:${size}px` });
}
// A trophy picture, or null when we have no art for that trophy.
export function trophy(name, size = 40, cls = 'dy-trophy') {
  const src = R.trophyFile(name);
  return src ? h('img', { class: cls, src, alt: name, title: name, style: `height:${size}px` }) : null;
}
// v0.45.0: a rivalry heat bar (0-100).
export function heatBar(heat, classic = false) {
  const h0 = Math.round(heat);
  const word = classic && heat < R.HOT ? 'Trophy rivalry' : RV.label(heat);
  return h('span', { class: `dy-heat${h0 >= R.BLAZING ? ' is-blazing' : h0 >= R.HOT ? ' is-hot' : ''}`, role: 'meter', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': h0, 'aria-label': `Rivalry heat ${h0}` },
    h('span', { class: 'dy-heat-fill', style: `width:${Math.min(100, h0)}%` }), h('span', { class: 'dy-heat-num' }, `${h0} · ${word.toUpperCase()}`));
}
export function pAvatar(p, size = 'sm') {
  return avatar({ id: p.cid, portrait: p.portrait, franchise: p.franchise, name: p.name }, characters, size);
}
export function tinted(t1, t2, cls = 'dy-arena') {
  return h('div', { class: cls, 'aria-hidden': 'true' },
    h('img', { src: arenaUrl(t1), alt: '' }),
    h('div', { class: 'dy-tint', style: `background: linear-gradient(90deg, ${t1.c1}, ${t1.c2} 35%, ${t2.c2} 65%, ${t2.c1})` }),
    h('div', { class: 'dy-shade' }));
}
