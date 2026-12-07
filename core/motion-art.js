// v0.43.0: the animated clips (art/fx/). Backgrounds loop quietly behind a
// screen; effects play once over a fighter card and remove themselves.
// Every clip is silent, small and saved for offline the first time it plays.
// With Reduce motion on, loops become their still poster and effects are skipped.

import { h } from './ui.js';
import { settings } from './settings.js';

const BASE = 'art/fx/';
// Loops that have a still poster image (art/fx/<name>.webp).
const POSTER = new Set(['arena-loading', 'tunnel', 'tower', 'hall', 'grail', 'draft-stage']);

export const fxUrl = (name) => `${BASE}${name}.mp4`;
export const posterUrl = (name) => (POSTER.has(name) ? `${BASE}${name}.webp` : null);

// A looping background. Returns a <video> (or the still <img> with Reduce motion).
// cls is added to the element so each screen can place it.
export function loopClip(name, cls = '') {
  const poster = posterUrl(name);
  if (settings.reducedMotion()) {
    return poster ? h('img', { class: `fx-loop ${cls}`, src: poster, alt: '', 'aria-hidden': 'true', decoding: 'async' }) : h('span', { class: `fx-loop ${cls}`, 'aria-hidden': 'true' });
  }
  const v = h('video', {
    class: `fx-loop ${cls}`, src: fxUrl(name), poster: poster || undefined,
    muted: true, loop: true, autoplay: true, playsinline: true, preload: 'auto',
    'aria-hidden': 'true', tabindex: '-1', disablepictureinpicture: true,
  });
  // Some browsers ignore the autoplay attribute on elements made in script.
  v.muted = true; v.defaultMuted = true; v.playsInline = true;
  const start = () => { const p = v.play(); if (p && p.catch) p.catch(() => {}); };
  if (v.readyState >= 2) start(); else v.addEventListener('canplay', start, { once: true });
  // Pause when the tab is hidden so a background never burns battery.
  const vis = () => { if (!v.isConnected) { document.removeEventListener('visibilitychange', vis); return; } if (document.hidden) v.pause(); else start(); };
  document.addEventListener('visibilitychange', vis);
  return v;
}

// Play an effect once over `host` (which must be position: relative or absolute).
// opts: { rate: playback speed, ms: how long before it fades out, cls }.
// Effects are drawn on black and blended with "screen", so the black disappears.
export function playOnce(host, name, opts = {}) {
  if (!host || settings.reducedMotion()) return null;
  const rate = opts.rate || 1;
  const ms = opts.ms || 1600;
  const v = h('video', {
    class: `fx-once ${opts.cls || ''}`, src: fxUrl(name),
    muted: true, autoplay: true, playsinline: true, preload: 'auto', 'aria-hidden': 'true', tabindex: '-1',
  });
  v.muted = true; v.defaultMuted = true; v.playsInline = true;
  v.style.setProperty('--fx-ms', `${ms}ms`);
  const go = () => { try { v.playbackRate = rate; } catch { /* some browsers cap the rate */ } const p = v.play(); if (p && p.catch) p.catch(() => v.remove()); };
  v.addEventListener('loadeddata', go, { once: true });
  v.addEventListener('ended', () => v.remove(), { once: true });
  v.addEventListener('error', () => v.remove(), { once: true });
  setTimeout(() => v.remove(), ms + 200);
  host.append(v);
  return v;
}

// Warm the browser (and the offline cache) so the first fight effect isn't late.
let warmed = false;
export function warmFx() {
  if (warmed || settings.reducedMotion()) return;
  warmed = true;
  ['fx-fire', 'fx-frost', 'fx-shock', 'fx-drain', 'fx-special'].forEach((n) => {
    fetch(fxUrl(n)).catch(() => {});
  });
}

// A one-off effect in the middle of the screen (level-ups, breakout jumps).
export function burst(name, opts = {}) {
  if (settings.reducedMotion() || typeof document === 'undefined') return;
  const host = h('div', { class: 'fx-burst', 'aria-hidden': 'true' });
  document.body.append(host);
  const ms = opts.ms || 2200;
  playOnce(host, name, { rate: opts.rate || 1.2, ms });
  setTimeout(() => host.remove(), ms + 400);
}

// A looping clip behind a panel's content (the panel gets class "has-clip").
export function panelClip(name) {
  return loopClip(name, 'panel-clip');
}
