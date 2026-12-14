// How the player has set up their phone (v0.27.0), shared by every mode.
// Saved under 'phone:prefs'. v0.25's single 'phone:wallpaper' becomes the
// home wallpaper.

import { store } from './store.js';
import { characters } from './characters.js';

const KEY = 'phone:prefs';
export const GRADIENTS = {
  midnight: ['Midnight', 'radial-gradient(ellipse at 30% 0%, #3a1a5c, #0e0a14 65%)'],
  sunset: ['Sunset', 'linear-gradient(170deg, #ff9a5a 0%, #c2416b 45%, #2a0f3a 100%)'],
  ocean: ['Ocean', 'linear-gradient(160deg, #2bc0e4 0%, #1e5799 50%, #0b1630 100%)'],
  gold: ['Gold rush', 'linear-gradient(160deg, #f0c060 0%, #8a5a14 50%, #1a1006 100%)'],
  sakura: ['Sakura', 'radial-gradient(circle at 70% 20%, #ffc0d9 0%, #c25a8c 40%, #2a0f22 100%)'],
  forest: ['Forest', 'linear-gradient(170deg, #4caf7a 0%, #1d5b45 50%, #07140f 100%)'],
  // v0.54.0: trading card rewards (locked until the set is done; see LOCKED).
  holo: ['Holo Foil', 'linear-gradient(125deg, #c9f0ff 0%, #f7c6ff 22%, #fff2b8 44%, #b8ffe0 66%, #c9d4ff 88%), #1a1030'],
  vault: ['Gold Vault', 'repeating-linear-gradient(135deg, rgba(255,231,176,.12) 0 14px, transparent 14px 28px), radial-gradient(ellipse at 50% 20%, #f0c075 0%, #8f6420 45%, #1a1006 100%)'],
  nebula: ['Mythic Nebula', 'radial-gradient(1.5px 1.5px at 20% 30%, #fff, transparent), radial-gradient(1px 1px at 70% 60%, #fff, transparent), radial-gradient(1.5px 1.5px at 40% 80%, #fff, transparent), conic-gradient(from 200deg at 60% 40%, #c27bff, #8fa8f0, #01a50a, #f0c075, #f88cb7, #8300c7, #c27bff) center / 220% 220%, #120822'],
  binder: ['Binder Pages', 'repeating-linear-gradient(90deg, rgba(240,192,117,.25) 0 2px, transparent 2px 33.3%), repeating-linear-gradient(0deg, rgba(240,192,117,.25) 0 2px, transparent 2px 25%), linear-gradient(170deg, #2a0d47, #120822)'],
};
// What unlocks a locked option (ids from core/card-sets.js REWARDS).
export const LOCKED = { holo: 'wp-holo', vault: 'wp-vault', nebula: 'wp-nebula', binder: 'wp-binder', foil: 'fr-foil', cardgold: 'fr-gold', mythic: 'fr-mythic', 'foil-icons': 'ic-foil' };
export const ARENAS = ['2001', '2002', '2003', '2004'];
export const CLOCK_STYLES = [['big', 'Big'], ['small', 'Small'], ['stacked', 'Stacked']];
export const CLOCK_COLORS = ['#ffffff', '#f0c060', '#ff6f91', '#3aa8f5', '#4caf7a', '#b388ff'];
export const ICON_THEMES = [['color', 'Colorful'], ['dark', 'Dark'], ['neon', 'Neon'], ['gold', 'Gold'], ['foil-icons', 'Foil']];
export const FRAMES = [['graphite', 'Graphite', '#2c2e34'], ['silver', 'Silver', '#c9ccd2'], ['gold', 'Gold', '#c9a45c'], ['purple', 'T7P purple', '#5b2d8f'], ['white', 'White', '#eceef2'],
  ['foil', 'Silver Foil', 'linear-gradient(135deg, #f7f9fc, #9aa3b5, #e8edf5, #7e879a)'], ['cardgold', 'Card Gold', 'linear-gradient(135deg, #ffe7b0, #b8872e, #f0c075, #8f6420)'], ['mythic', 'Mythic', 'conic-gradient(#c27bff, #8fa8f0, #01a50a, #f0c075, #f88cb7, #c27bff)']];
export const SOUNDS = [['correct', 'Ding'], ['pick', 'Pop'], ['flip', 'Swish'], ['fanfare', 'Fanfare'], ['silent', 'Silent']];
export const TEXT_SIZES = [['s', 'Small'], ['m', 'Normal'], ['l', 'Large']];

export const DEFAULTS = {
  home: { kind: 'grad', id: 'midnight' }, lock: null, sameWallpaper: true,
  lockOn: true, clock: 'big', clockColor: '#ffffff', previews: true,
  order: null, dock: ['messages', 'chirp', 'lenz', 'boo'], hidden: [],
  icons: 'color', frame: 'graphite', sound: 'correct', vibrate: false, text: 'm',
};

let prefs = { ...DEFAULTS };
let loaded = null;
export const loadPrefs = () => (loaded ||= (async () => {
  try {
    const p = await store.get(KEY, null);
    if (p) prefs = { ...DEFAULTS, ...p };
    else { const old = await store.get('phone:wallpaper', null); if (old) prefs = { ...DEFAULTS, home: old }; }
  } catch { /* ignore */ }
  return prefs;
})());
export const getPrefs = () => prefs;
export async function setPrefs(patch) { prefs = { ...prefs, ...patch }; try { await store.set(KEY, prefs); } catch { /* ignore */ } return prefs; }

export const lockWallpaper = () => (prefs.sameWallpaper || !prefs.lock ? prefs.home : prefs.lock);
export function wallpaperCss(w) {
  if (!w) return GRADIENTS.midnight[1];
  if (w.kind === 'grad') return (GRADIENTS[w.id] || GRADIENTS.midnight)[1];
  const shade = 'linear-gradient(180deg, rgba(0,0,0,.25), rgba(0,0,0,.45))';
  if (w.kind === 'arena') return `${shade}, url("art/afl/arenas/${w.id}.webp") center / cover`;
  if (w.kind === 'theme') return `linear-gradient(180deg, rgba(0,0,0,.15), rgba(0,0,0,.35)), url("art/themes/${w.id}/wallpaper.webp") center / cover, #0b0b0d`; // v0.64.0: a look's wallpaper
  if (w.kind === 'char') { const c = characters.get(w.id); const u = c && characters.portraitUrl(c); return u ? `${shade}, url("${u}") center top / cover, #120b1c` : GRADIENTS.midnight[1]; }
  if (w.kind === 'custom' && w.data) return `${shade}, url("${w.data}") center / cover`;
  return GRADIENTS.midnight[1];
}
// Shrink an uploaded photo so it fits in the save.
export function shrinkImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 1400 / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('bad image')); };
    img.src = url;
  });
}
// The apps in the player's order, with the dock and hidden apps split out.
export function arrange(appIds) {
  const order = (prefs.order || []).filter((id) => appIds.includes(id));
  appIds.forEach((id) => { if (!order.includes(id)) order.push(id); });
  const dock = prefs.dock.filter((id) => appIds.includes(id) && !prefs.hidden.includes(id)).slice(0, 4);
  const grid = order.filter((id) => !dock.includes(id) && !prefs.hidden.includes(id) && id !== 'settings');
  if (appIds.includes('settings')) grid.push('settings'); // Settings can't be hidden
  return { order, dock, grid };
}
