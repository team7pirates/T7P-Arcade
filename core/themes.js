// v0.64.0: looks. A look changes the colors, the headline font, the
// background, the panels, the fight arena and adds a phone wallpaper. It's
// only paint: no screen changes its layout or flow.
//
// Manga is the default and free; Classic (the look before v0.64) is free too.
// The other four are bought once with Berries and work in every mode.
// What you own is kept under 'arcade:looks' (with the binder and the wallet,
// not in Settings, so resetting settings never takes a look away).
// The look you're using is a setting ('theme'); the fight arena can follow
// the look or be any look you own ('arena').

import { store } from './store.js';
import * as BER from './berries.js';

export const THEMES = [
  { id: 'manga', name: 'Manga Ink', price: 0, blurb: 'Black ink, white paper, one red moon.', swatch: ['#111113', '#F5F2EC', '#E52521'] },
  { id: 'classic', name: 'Classic', price: 0, blurb: 'The original T7P purple and gold.', swatch: ['#16101E', '#C27BFF', '#F0C075'], noArt: true },
  { id: 'graffiti', name: 'Graffiti', price: 600, blurb: 'Brick, spray paint and caution tape.', swatch: ['#1B1B1D', '#FF2BD6', '#F2E205'] },
  { id: 'retro', name: 'Retro Arcade', price: 600, blurb: 'Synthwave city on an arcade screen.', swatch: ['#170B2E', '#2DE2FF', '#FF3FA4'] },
  { id: 'neon', name: 'Neon Cyber', price: 800, blurb: 'Circuit glow in a dark hangar.', swatch: ['#0B1424', '#B266FF', '#22E6FF'] },
  { id: 'gold', name: 'Gold Premium', price: 1200, blurb: 'Black marble, gold trim, spotlights.', swatch: ['#12100C', '#F3D58A', '#E2B65A'] },
];
export const DEFAULT_THEME = 'manga';
export const KEY = 'arcade:looks';

export const themeById = (id) => THEMES.find((t) => t.id === id) || THEMES[0];
export const hasArt = (id) => !themeById(id).noArt;
export const artUrl = (id, name) => `art/themes/${id}/${name}.webp`;

let cache = null;
export async function load() {
  if (cache) return cache;
  const s = (await store.get(KEY, null)) || {};
  s.owned = Array.isArray(s.owned) ? s.owned : [];
  cache = s;
  return s;
}
export const owns = (id) => { const t = THEMES.find((x) => x.id === id); return !!t && (t.price === 0 || !!cache?.owned.includes(id)); };

// Buy a look. 'ok' | 'owned' | 'short' (not enough Berries).
export async function buy(id) {
  const s = await load();
  const t = themeById(id);
  if (owns(id)) return 'owned';
  if (!(await BER.spend(t.price, `${t.name} look`))) return 'short';
  s.owned = [...new Set([...s.owned, id])];
  await store.set(KEY, s);
  return 'ok';
}

// The look to paint with: the chosen one if it's owned, otherwise Manga.
export const activeTheme = (setting) => (setting && owns(setting) ? setting : DEFAULT_THEME);
// The fight arena backdrop: 'theme' follows the look; Classic has none.
export function arenaFor(arenaSetting, themeSetting) {
  if (arenaSetting === 'none') return null;
  const id = arenaSetting && arenaSetting !== 'theme' && owns(arenaSetting) ? arenaSetting : activeTheme(themeSetting);
  return hasArt(id) ? artUrl(id, 'arena') : null;
}
