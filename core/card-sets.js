// Trading cards part 3 (v0.54.0): sets and what completing them unlocks.
//
// Series sets: own a card (base or foil) of every character in a series.
// Special sets: one of each award, one of each rarity, five foils, a card
// from every mode, all four Mythics. Rewards are cosmetic only: phone
// wallpapers, frames and icon themes, Jukebox songs, and faces (a pulled
// Mythic's face for your icon and your created fighters).
// Everything is worked out from the binder, so nothing extra is saved.

import * as CARDS from './cards.js';
import { characters } from './characters.js';

const SECRET = new Set([9500, 9501, 9502]);
const MIN_SERIES = 15; // series with at least this many characters (with photos) get a set

export function seriesSets() {
  const by = new Map();
  for (const c of characters.list) {
    if (!c.portrait || c.retired || SECRET.has(c.id) || !c.powerLevel) continue;
    if (!by.has(c.series)) by.set(c.series, []);
    by.get(c.series).push(c.id);
  }
  return [...by.entries()].filter(([, ids]) => ids.length >= MIN_SERIES).map(([series, ids]) => ({ id: `series:${series}`, kind: 'series', name: series, ids }))
    .sort((a, b) => a.ids.length - b.ids.length || a.name.localeCompare(b.name));
}

const AWARDS = [['gpt', 'GPT'], ['title', 'Celestial Grail'], ['roy', 'Rookie of the Year'], ['role', 'Role award'], ['hof', 'Hall of Fame'], ['final-team', 'Final Season team card'], ['rival', 'Rival Defeated']];
export const SPECIAL = [
  { id: 'modes', name: 'Every Mode', help: 'A card from Dynasty, My Career, Forbidden Fusion and Quick Play.', parts: (b) => ['Dynasty', 'My Career', 'Forbidden Fusion', 'Quick Play'].map((m) => [m, CARDS.list(b).some((c) => c.mode === m)]) },
  { id: 'rarities', name: 'All Four Rarities', help: 'One Common, one Rare, one Legendary and one Mythic.', parts: (b) => CARDS.RARITIES.map((r) => [r, CARDS.list(b).some((c) => c.rarity === r)]) },
  { id: 'foils', name: 'Foil Five', help: 'Five different Series 1 foil cards.', parts: (b) => { const n = CARDS.list(b).filter((c) => c.id.startsWith('foil|')).length; return Array.from({ length: 5 }, (_, k) => [`Foil ${k + 1}`, n > k]); } },
  { id: 'awards', name: 'Award Winners', help: 'A card with each award banner.', parts: (b) => AWARDS.map(([k, label]) => [label, CARDS.list(b).some((c) => c.award === k)]) },
  { id: 'mythics', name: 'The Mythics', help: 'All four Mythic cards.', parts: (b) => [...CARDS.MYSTERY.map((m, k) => [`Mythic ${k + 1}`, !!b.cards[m.key]]), ['T7P Family', !!b.cards[CARDS.FAMILY_CARD]]] },
];

// Progress for every set: { id, name, have, need, done, parts? }.
export function progress(b) {
  if (!b) return [];
  const owned = new Set(CARDS.list(b).filter((c) => c.kind === 'base' || c.id.startsWith('foil|')).map((c) => c.cid));
  const series = seriesSets().map((s) => { const have = s.ids.filter((id) => owned.has(id)).length; return { ...s, have, need: s.ids.length, done: have >= s.ids.length }; });
  const special = SPECIAL.map((s) => { const parts = s.parts(b); const have = parts.filter(([, x]) => x).length; return { id: `special:${s.id}`, kind: 'special', name: s.name, help: s.help, parts, have, need: parts.length, done: have >= parts.length }; });
  return [...special, ...series];
}

// ---------- Rewards ----------
// kind: wallpaper | frame | icons | song | face. need(p, b) → unlocked?
const doneSet = (p, id) => p.some((s) => s.id === id && s.done);
const seriesDone = (p) => p.filter((s) => s.kind === 'series' && s.done).length;
export const REWARDS = [
  { id: 'wp-holo', kind: 'wallpaper', name: 'Holo Foil wallpaper', how: 'Complete Every Mode', need: (p) => doneSet(p, 'special:modes') },
  { id: 'fr-foil', kind: 'frame', name: 'Silver Foil phone frame', how: 'Complete All Four Rarities', need: (p) => doneSet(p, 'special:rarities') },
  { id: 'ic-foil', kind: 'icons', name: 'Foil app icons', how: 'Complete Foil Five', need: (p) => doneSet(p, 'special:foils') },
  { id: 'wp-vault', kind: 'wallpaper', name: 'Gold Vault wallpaper', how: 'Complete Award Winners', need: (p) => doneSet(p, 'special:awards') },
  { id: 'fr-gold', kind: 'frame', name: 'Card Gold phone frame', how: 'Complete Award Winners', need: (p) => doneSet(p, 'special:awards') },
  { id: 'wp-nebula', kind: 'wallpaper', name: 'Mythic Nebula wallpaper', how: 'Complete The Mythics', need: (p) => doneSet(p, 'special:mythics') },
  { id: 'fr-mythic', kind: 'frame', name: 'Mythic phone frame', how: 'Complete The Mythics', need: (p) => doneSet(p, 'special:mythics') },
  { id: 'jukebox', kind: 'song', name: 'The Jukebox', how: 'Complete any series set', need: (p) => seriesDone(p) >= 1 },
  { id: 'wp-binder', kind: 'wallpaper', name: 'Binder Pages wallpaper', how: 'Complete 3 series sets', need: (p) => seriesDone(p) >= 3 },
  ...CARDS.MYSTERY.map((m) => ({ id: `face-${m.cid}`, kind: 'face', name: 'A Mythic face', how: 'Pull its Mythic card', cid: m.cid, need: (p, b) => !!b.cards[m.key] })),
];
// Jukebox songs: the first unlocks with the Jukebox, then one more per series set.
export const songsUnlocked = (p) => (seriesDone(p) >= 1 ? seriesDone(p) + 1 : 0);

let memo = { b: null, n: -1, ids: new Set(), p: [] };
function state() {
  const b = CARDS.cached();
  if (!b) return { ids: new Set(), p: [], b: null };
  const n = Object.keys(b.cards).length + (b.cards[CARDS.FAMILY_CARD] ? 1000 : 0);
  if (memo.b !== b || memo.n !== n) {
    const p = progress(b);
    memo = { b, n, p, ids: new Set(REWARDS.filter((r) => r.need(p, b)).map((r) => r.id)) };
  }
  return memo;
}
export const unlocked = (id) => state().ids.has(id);
export const unlockedFaces = () => REWARDS.filter((r) => r.kind === 'face' && unlocked(r.id)).map((r) => characters.get(r.cid)).filter(Boolean);
export const current = () => state();

// "Set complete!" moments: watch the binder and announce sets as they finish.
let doneBefore = null;
export function watch(notify) {
  const snap = (b) => new Set(progress(b).filter((s) => s.done).map((s) => s.id));
  const b0 = CARDS.cached(); doneBefore = b0 ? snap(b0) : new Set();
  return CARDS.onChange((b) => {
    const now = snap(b);
    const fresh = [...now].filter((id) => !doneBefore.has(id));
    doneBefore = now;
    if (!fresh.length) return;
    const p = progress(b); state();
    const names = fresh.map((id) => p.find((s) => s.id === id)?.name).filter(Boolean);
    const rewards = REWARDS.filter((r) => r.need(p, b)).map((r) => r.name);
    notify(`🏅 Set complete: ${names.join(', ')}! ${rewards.length ? 'Check Sets & Rewards in your binder.' : ''}`);
  });
}
