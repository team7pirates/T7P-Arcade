// v0.44.0: My Career gear and your card's look.
//
// Gear: five slots under your card (head, face, neck, hands, feet). Each piece
// is unlocked by a sponsor deal or something you did (an award, a title, a
// milestone) and gives a small perk while it's on. One piece per slot.
// The look: rim-glow color, card frame and nameplate style. Pure cosmetics.
//
// Icons are placeholders (emoji) until Khalil's Gemini icons arrive: drop
// art/gear/<id>.webp in and set `art` on the item.

export const SLOTS = [
  { id: 'head', label: 'Head' },
  { id: 'face', label: 'Face' },
  { id: 'neck', label: 'Neck' },
  { id: 'hands', label: 'Hands' },
  { id: 'feet', label: 'Feet' },
];

const has = (L, kind) => (L.career.trophies || []).some((t) => t.kind === kind);
const count = (L, kind) => (L.career.trophies || []).filter((t) => t.kind === kind).length;
// Every sponsor you've ever signed with (kept after a deal runs out).
export const signedBrands = (L) => new Set([...(L.career.signed || []), ...(L.career.deals || []).map((d) => d.id)]);
const signed = (L, id) => signedBrands(L).has(id);
const careerKOs = (L) => {
  const p = L.players[L.career.pid];
  return (L.career.seasons || []).reduce((n, s) => n + (s.stats?.ko || 0), 0) + (L.career.over ? 0 : (p?.stats?.ko || 0));
};

// perk: { aura | clutch | power: n }. Kept small: one piece adds +1 or +2.
export const GEAR = [
  // Head
  { id: 'practice-band', slot: 'head', name: 'Practice Headband', icon: '🎗️', perk: {}, how: 'Yours from day one.', unlocked: () => true },
  { id: 'shinobi-cap', slot: 'head', name: 'Shinobi Snapback', icon: '🧢', perk: { aura: 1 }, how: 'Sign with Shinobi Streetwear.', unlocked: (L) => signed(L, 'shinobi') },
  { id: 'roy-band', slot: 'head', name: 'Rookie of the Year Headband', icon: '🌟', perk: { clutch: 2 }, how: 'Win Rookie of the Year.', unlocked: (L) => has(L, 'roy') },
  // Face
  { id: 'apex-shades', slot: 'face', name: 'Apex Racing Shades', icon: '🕶️', perk: { aura: 1 }, how: 'Sign with Apex Motors.', unlocked: (L) => signed(L, 'apex') },
  { id: 'role-mask', slot: 'face', name: 'Specialist Mask', icon: '🎭', perk: { clutch: 1 }, how: 'Win a role award (best at your role).', unlocked: (L) => has(L, 'role') },
  { id: 'allafl-visor', slot: 'face', name: 'All-AFL Visor', icon: '🥽', perk: { clutch: 2 }, how: 'Make the All-AFL First Team.', unlocked: (L) => has(L, 'allafl') },
  // Neck
  { id: 'nova-phones', slot: 'neck', name: 'Nova Audio Headphones', icon: '🎧', perk: { aura: 1 }, how: 'Sign with Nova Audio.', unlocked: (L) => signed(L, 'nova') },
  { id: 'potw-scarf', slot: 'neck', name: 'Player of the Week Scarf', icon: '🧣', perk: { aura: 1 }, how: 'Be Player of the Week.', unlocked: (L) => count(L, 'potw') >= 1 },
  { id: 'gpt-chain', slot: 'neck', name: 'GPT Gold Chain', icon: '📿', perk: { aura: 2 }, how: 'Win the GPT (the league\'s best player).', unlocked: (L) => has(L, 'gpt') },
  // Hands
  { id: 'fight-wraps', slot: 'hands', name: 'Fight Wraps', icon: '🥊', perk: { clutch: 1 }, how: 'Reach 25 career KOs.', unlocked: (L) => careerKOs(L) >= 25 },
  { id: 'lumen-watch', slot: 'hands', name: 'Lumen Watch', icon: '⌚', perk: { aura: 1 }, how: 'Sign with Lumen.', unlocked: (L) => signed(L, 'lumen') },
  { id: 'grail-gloves', slot: 'hands', name: 'Grail Gauntlets', icon: '🧤', perk: { power: 1 }, how: 'Win the Celestial Grail.', unlocked: (L) => has(L, 'title') },
  // Feet
  { id: 'ironclad-boots', slot: 'feet', name: 'Ironclad Training Boots', icon: '🥾', perk: { clutch: 1 }, how: 'Sign with Ironclad Gym.', unlocked: (L) => signed(L, 'ironclad') },
  { id: 'ascend-kicks', slot: 'feet', name: 'Ascend Sneakers', icon: '👟', perk: { clutch: 1 }, how: 'Sign with Ascend (the shoe deal).', unlocked: (L) => signed(L, 'ascend') },
  { id: 'breakout-kicks', slot: 'feet', name: 'Breakout Kicks', icon: '⚡', perk: { aura: 1 }, how: 'Have a breakout jump or win the Awakening.', unlocked: (L) => has(L, 'breakout') || has(L, 'awakening') },
];
export const gearById = (id) => GEAR.find((g) => g.id === id) || null;

function state(L) {
  if (!L.career.gear) L.career.gear = { on: { head: 'practice-band' }, seen: ['practice-band'] };
  return L.career.gear;
}
export const unlocked = (L) => GEAR.filter((g) => g.unlocked(L));
export const isUnlocked = (L, id) => { const g = gearById(id); return !!(g && g.unlocked(L)); };
export const equipped = (L) => { const st = state(L); return SLOTS.map((s) => ({ slot: s, item: gearById(st.on[s.id]) })); };

// Put a piece on (or take it off with id = null). Returns false if locked.
export function equip(L, slot, id) {
  const st = state(L);
  if (id == null) { delete st.on[slot]; return true; }
  const g = gearById(id);
  if (!g || g.slot !== slot || !g.unlocked(L)) return false;
  st.on[slot] = id;
  return true;
}

// Gear unlocked since you last looked (for the NEW badge and the toast).
export function newlyUnlocked(L) {
  const st = state(L); const seen = new Set(st.seen || []);
  return unlocked(L).filter((g) => !seen.has(g.id));
}
export function markSeen(L) {
  const st = state(L);
  st.seen = unlocked(L).map((g) => g.id);
}

// The total perk from what you're wearing (only unlocked pieces count).
export function perks(L) {
  const out = { aura: 0, clutch: 0, power: 0 };
  for (const { item } of equipped(L)) {
    if (!item || !item.unlocked(L)) continue;
    for (const [k, v] of Object.entries(item.perk || {})) out[k] += v;
  }
  return out;
}
export const perkText = (perk) => {
  const parts = Object.entries(perk || {}).filter(([, v]) => v).map(([k, v]) => `+${v} ${k[0].toUpperCase()}${k.slice(1)}`);
  return parts.length ? parts.join(' · ') : 'Looks only';
};

// ---------- The look ----------
export const GLOWS = [
  { id: 'gold', label: 'Gold', color: '#F0C075' },
  { id: 'purple', label: 'Purple', color: '#C27BFF' },
  { id: 'blue', label: 'Blue', color: '#8FA8F0' },
  { id: 'green', label: 'Green', color: '#3FD06A' },
  { id: 'pink', label: 'Pink', color: '#F88CB7' },
  { id: 'red', label: 'Red', color: '#FF5C7A' },
];
export const FRAMES = [
  { id: 'standard', label: 'Standard', how: 'Yours from day one.', unlocked: () => true },
  { id: 'silver', label: 'Silver', how: 'Reach 85 Power, or win a role award or All-AFL.', unlocked: (L) => (L.players[L.career.pid]?.power || 0) >= 85 || has(L, 'role') || has(L, 'allafl') || (L.career.seasons || []).some((s) => s.power >= 85) },
  { id: 'gold', label: 'Gold', how: 'Win the Celestial Grail or the GPT. A Hall of Famer\'s frame.', unlocked: (L) => has(L, 'title') || has(L, 'gpt') || !!L.career.retired?.hof },
];
export const PLATES = [
  { id: 'plain', label: 'Plain', how: 'Yours from day one.', unlocked: () => true },
  { id: 'bold', label: 'Bold', how: 'Yours from day one.', unlocked: () => true },
  { id: 'neon', label: 'Neon', how: 'Be Player of the Week 3 times.', unlocked: (L) => count(L, 'potw') >= 3 },
];
export function look(L) {
  if (!L.career.look) L.career.look = { glow: 'gold', frame: 'standard', plate: 'plain' };
  const lk = L.career.look;
  // A look you can no longer use (an old save) falls back to the default.
  if (!FRAMES.find((f) => f.id === lk.frame)?.unlocked(L)) lk.frame = 'standard';
  if (!PLATES.find((f) => f.id === lk.plate)?.unlocked(L)) lk.plate = 'plain';
  if (!GLOWS.find((g) => g.id === lk.glow)) lk.glow = 'gold';
  return lk;
}
export function setLook(L, key, id) {
  const lk = look(L);
  const list = key === 'glow' ? GLOWS : key === 'frame' ? FRAMES : PLATES;
  const x = list.find((y) => y.id === id);
  if (!x || (x.unlocked && !x.unlocked(L))) return false;
  lk[key] = id;
  return true;
}
export const glowColor = (L) => (GLOWS.find((g) => g.id === look(L).glow) || GLOWS[0]).color;
