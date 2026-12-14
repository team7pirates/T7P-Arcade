// Berries (v0.62.0): the arcade's one wallet. You earn them in Dynasty and
// My Career (wins, playoffs, trophies, selling cards in My Career) and spend
// them in either mode's shop. v0.64.0: every other mode pays Berries with
// its pack points (core/cards-quick.js), and looks are bought in Settings.
// One balance for the whole arcade, like the
// binder: what you earn in My Career you can spend in Dynasty.
// The symbol is a small berry drawn in code (berryIcon).

import { store } from './store.js';

export const KEY = 'arcade:berries';
let cache = null;
const listeners = new Set();

export async function load() {
  if (cache) return cache;
  const w = (await store.get(KEY, null)) || {};
  w.bal = Math.max(0, Math.round(w.bal || 0)); w.total = w.total || 0; w.log = w.log || [];
  cache = w;
  return w;
}
export const cached = () => cache;
export const balance = () => cache?.bal || 0;
export const onChange = (f) => { listeners.add(f); return () => listeners.delete(f); };
async function save() { if (!cache) return; await store.set(KEY, cache); listeners.forEach((f) => { try { f(cache); } catch { /* ignore */ } }); }
const log = (w, n, why) => { w.log.unshift({ n, why, at: Date.now() }); w.log = w.log.slice(0, 40); };

// Add Berries. Returns the new balance.
export async function earn(n, why = '') {
  const w = await load(); n = Math.round(n);
  if (n <= 0) return w.bal;
  w.bal += n; w.total += n; log(w, n, why);
  await save();
  return w.bal;
}
// Spend: false (and nothing changes) if you can't afford it.
export async function spend(n, why = '') {
  const w = await load(); n = Math.round(n);
  if (n > w.bal) return false;
  w.bal -= n; log(w, -n, why);
  await save();
  return true;
}
export const canAfford = (n) => balance() >= n;

// The symbol: a small berry (two-tone body, a shine, a leaf). Pure SVG.
export function berryIcon(size = 16) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('width', size); svg.setAttribute('height', size);
  svg.setAttribute('class', 'berry-icon'); svg.setAttribute('aria-hidden', 'true');
  const add = (tag, at) => { const e = document.createElementNS(ns, tag); for (const [k, v] of Object.entries(at)) e.setAttribute(k, v); svg.append(e); };
  add('circle', { cx: 12, cy: 14, r: 8, fill: '#c2185b' });
  add('circle', { cx: 13.5, cy: 15.5, r: 6, fill: '#e53977' });
  add('ellipse', { cx: 9, cy: 11, rx: 2.2, ry: 1.4, fill: '#ffd1e3', transform: 'rotate(-30 9 11)' });
  add('path', { d: 'M12 6 C12 3.5 14 2 16.5 2 C16 4.5 14.5 6 12 6 Z', fill: '#4caf50' });
  add('path', { d: 'M12 6 L12 8', stroke: '#2e7d32', 'stroke-width': 1.6, 'stroke-linecap': 'round' });
  return svg;
}
export const fmt = (n) => Math.round(n).toLocaleString();
