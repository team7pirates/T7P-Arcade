// Trading cards (v0.52.0): the one binder shared by the whole arcade.
//
// Pure collectibles: a card never makes anyone stronger, and cards only come
// from playing (no shop). A card is a saved snapshot (photo id, name, role,
// team colors, season stats, rarity) and is drawn in code (core/card-view.js).
// Modes hand in "drops" (built in modes/cards-drop.js); this file keeps the
// binder: copies, rookie-card upgrades, packs, Mythics, keepsakes, selling.

import { store } from './store.js';

export const KEY = 'cards:binder';
export const RARITIES = ['Common', 'Rare', 'Legendary', 'Mythic'];
export const RANK = { Common: 0, Rare: 1, Legendary: 2, Mythic: 3 };
export const PACK_SIZE = 5;
export const MYTHIC_PULL = 0.025;   // per pack: a mystery Mythic, if any are left
export const RC_RARE_POWER = 85;    // a rookie card turns Rare at this Overall (v0.63.0: was Power)

// The four Mythics. Mystery cards are pulled from packs; the T7P Family card
// is earned in My Career. Until then the binder shows "?" with no hint.
export const MYSTERY = [
  { key: 'm9500', cid: 9500, name: 'Moneybag Khalil', role: 'Speedster', second: 'Mystic', color: '#C27BFF', power: 90, aura: 74, clutch: 72 },
  { key: 'm9501', cid: 9501, name: 'Yogi Phantom', role: 'Mystic', second: 'Striker', color: '#4AB3F0', power: 89, aura: 72, clutch: 74 },
  { key: 'm9502', cid: 9502, name: 'Cas Mori', role: 'Speedster', second: 'Tactician', color: '#3FBF3F', power: 89, aura: 73, clutch: 73 },
];
export const FAMILY_CARD = 'family';

let cache = null;
export async function load() {
  if (cache) return cache;
  const b = (await store.get(KEY, null)) || {};
  b.v = 1; b.cards = b.cards || {}; b.packs = b.packs || []; b.events = b.events || [];
  fixRookieCards(b);
  cache = b;
  return b;
}
// v0.60.0: RC only on a player's real first-season card. Before, every card
// from a league's first card season said RC (a retiring veteran too).
export function fixRookieCards(b) {
  let n = 0;
  const fix = (c) => {
    if (!c || !c.rc || (c.year || 1) <= 1) return;
    c.rc = false; n += 1;
    if (c.upgraded && /^ROOKIE CARD/.test(c.banner || '')) { c.rarity = c.baseRarity || c.rarity; c.upgraded = false; c.banner = null; }
  };
  Object.values(b.cards || {}).forEach(fix);
  (b.packs || []).forEach((pk) => (pk.cards || []).forEach(fix));
  return n;
}
export const cached = () => cache; // v0.54.0: sync reads for unlock checks (null until loaded)
export async function save(b = cache) { if (b) { cache = b; await store.set(KEY, b); listeners.forEach((f) => { try { f(b); } catch { /* ignore */ } }); } }
const listeners = new Set();
export const onChange = (f) => { listeners.add(f); return () => listeners.delete(f); };
export const list = (b) => Object.values(b.cards);

// A stable card number (#1-#400) from the id.
export function numberOf(id) { let h = 0; for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return (h % 400) + 1; }

// Rarity from what happened that season.
export function rarityFor(c) {
  if (c.mythic) return 'Mythic';
  if (['gpt', 'title', 'hof'].includes(c.award) || (c.power || 0) >= 99) return 'Legendary';
  if (['roy', 'role', 'allafl', 'final-team', 'rival'].includes(c.award)) return 'Rare';
  return 'Common';
}
// What a card is worth (sell value, in "points"; each mode turns this into its own reward).
export function value(c) {
  if (c.mythic) return 0;
  let v = { Common: 1, Rare: 3, Legendary: 8 }[c.rarity] || 1;
  if (c.rc && c.upgraded) v *= 1.5;
  if (c.final) v += 1;
  return Math.round(v * 10) / 10;
}
export const sellable = (c) => !c.mythic && !c.keepsake;

// Put cards in the binder. Returns [{card, isNew}].
export function addCards(b, cards) {
  const out = [];
  for (const c of cards) {
    const have = b.cards[c.id];
    if (have) { have.copies += 1; out.push({ card: have, isNew: false }); continue; }
    const card = { ...c, rarity: c.rarity || rarityFor(c), copies: 1, got: Date.now(), fresh: true };
    b.cards[c.id] = card;
    out.push({ card, isNew: true });
  }
  return out;
}

// Rookie-card upgrades (option C): Rare at RC_RARE_POWER+, Legendary with a GPT or a title.
// status(pid) → { ovr, gpt, title } from the save the card came from.
export function upgradeRookies(b, src, status, season = Infinity) {
  const ups = [];
  for (const c of list(b)) {
    if (!c.rc || c.src !== src || c.mythic || c.season >= season) continue; // a card upgrades in later seasons
    const s = status(c.pid); if (!s) continue;
    const want = s.gpt || s.title ? 'Legendary' : (s.ovr ?? s.power) >= RC_RARE_POWER ? 'Rare' : c.baseRarity || c.rarity;
    if (RANK[want] > RANK[c.rarity]) {
      c.baseRarity = c.baseRarity || c.rarity; c.rarity = want; c.upgraded = true;
      c.banner = want === 'Legendary' ? 'ROOKIE CARD · SUPERSTAR' : 'ROOKIE CARD · STAR';
      ups.push(c);
    }
  }
  return ups;
}

// A pack is a list of card snapshots made when it was earned (so it opens
// later without the league). The Mythic roll happens when it opens.
export function addPack(b, pack) { b.packs.push(pack); }
export function openPack(b, rand = Math.random) {
  const pack = b.packs.shift();
  if (!pack) return null;
  const cards = pack.cards.slice(0, PACK_SIZE);
  const left = MYSTERY.filter((m) => !b.cards[m.key]);
  let mythic = null;
  if (left.length && rand() < MYTHIC_PULL) {
    const m = left[Math.floor(rand() * left.length)];
    mythic = mysteryCard(m);
    cards[cards.length - 1] = mythic;
  }
  const got = addCards(b, cards);
  return { pack, got, mythic: !!mythic };
}
export function mysteryCard(m) {
  return { id: m.key, mythic: true, kind: 'mystery', cid: m.cid, name: m.name, role: m.role, second: m.second, color: m.color, team: { name: 'Team7Pirates', abbr: 'T7P', c1: '#15131A', c2: '#D4AF37' }, power: m.power, aura: m.aura, clutch: m.clutch, line: 'One of one. The rarest pull in the arcade.', rarity: 'Mythic', mode: 'Pack' };
}
export function familyCard() {
  return { id: FAMILY_CARD, mythic: true, kind: 'family', name: 'THE T7P FAMILY', team: { name: 'Team7Pirates', abbr: 'T7P', c1: '#15131A', c2: '#D4AF37' }, rarity: 'Mythic', mode: 'My Career', line: 'T7C · Pirate Cellular · T7P Productions · Team7Pirates. Signed them all.', sponsors: ['T7C – Team7Cuts', 'Pirate Cellular', 'T7P Productions', 'Team7Pirates'] };
}
export function grantFamily(b) {
  if (b.cards[FAMILY_CARD]) return null;
  const [x] = addCards(b, [familyCard()]);
  return x.card;
}

// Keepsakes: when a My Career save is replaced or deleted, that player's own
// cards stay, on their own page, and can't be sold.
export function keepsake(b, slotPrefix, keepSrc = null) {
  let n = 0;
  for (const c of list(b)) if (c.self && c.src && c.src.startsWith(slotPrefix) && c.src !== keepSrc && !c.keepsake) { c.keepsake = true; n += 1; }
  return n;
}

// Selling: take one copy away. Returns the card's value, or null.
export function sell(b, id) {
  const c = b.cards[id];
  if (!c || !sellable(c)) return null;
  const v = value(c);
  c.copies -= 1;
  if (c.copies <= 0) delete b.cards[id];
  return v;
}

export function stats(b) {
  const cs = list(b);
  const by = Object.fromEntries(RARITIES.map((r) => [r, 0]));
  cs.forEach((c) => { by[c.rarity] = (by[c.rarity] || 0) + 1; });
  return { unique: cs.length, copies: cs.reduce((n, c) => n + c.copies, 0), by, packs: b.packs.length };
}
