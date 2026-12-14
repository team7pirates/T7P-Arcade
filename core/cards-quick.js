// Trading cards part 2 (v0.53.0): packs from Quick Play and Forbidden Fusion.
//
// Every finished game fills a shared pack meter; PACK_POINTS fills a pack.
// Quick Play packs hold Series 1 base cards: one card per roster character
// (with a photo), Common, with a rare foil version. Mythic pulls still roll
// when any pack opens (core/cards.js).

import * as CARDS from './cards.js';
import { characters } from './characters.js';
import { toast } from './ui.js';
import { ovr } from './overall.js';
import * as BER from './berries.js';

export const PACK_POINTS = 6;
export const FOIL_CHANCE = 0.08;
const FRANCHISE = { marvel: ['#C8102E', '#F0C075'], dc: ['#1E5FD6', '#E8EDF5'], anime: ['#8300C7', '#F0C075'], other: ['#3657B2', '#F0C075'] };
const SECRET = new Set([9500, 9501, 9502]);

export function baseCard(c, foil = false) {
  const [c1, c2] = FRANCHISE[c.franchise] || FRANCHISE.other;
  return {
    id: `${foil ? 'foil' : 'base'}|${c.id}`, kind: 'base', cid: c.id, name: c.name, role: c.mainRole, second: c.secondRole || null,
    team: { name: c.series, abbr: 'S1', c1, c2 }, power: c.powerLevel, aura: c.aura ?? 50, clutch: c.clutch ?? 50, chaos: c.chaos ?? 50, ovr: ovr(c),
    boxes: [[c.powerLevel, 'POWER'], [c.aura ?? 50, 'AURA'], [c.clutch ?? 50, 'CLUTCH']],
    banner: foil ? 'SERIES 1 · FOIL' : null, rarity: foil ? 'Rare' : 'Common', mode: 'Quick Play',
    line: `${c.series}. ${c.mainRole}${c.secondRole ? ` / ${c.secondRole}` : ''}. Series 1 ${foil ? 'foil' : 'base'} card.`,
  };
}
export function basePack(rand = Math.random) {
  const pool = characters.list.filter((c) => c.portrait && !c.retired && !SECRET.has(c.id) && c.powerLevel);
  const out = [];
  for (let k = 0; k < CARDS.PACK_SIZE && pool.length; k++) {
    const c = pool.splice(Math.floor(rand() * pool.length), 1)[0];
    out.push(baseCard(c, rand() < FOIL_CHANCE));
  }
  return out;
}

// Add points from a finished game. Returns { points, packs } (packs earned now).
// v0.64.0: every pack point from these modes also pays Berries, so any mode
// can save up for a look. 12 a point: a Grids or Tier Target game pays 12–36,
// a Brawl tournament 12–48, a Forbidden Fusion climb 12–60 (a Dynasty or
// My Career game pays 4–45 on its own, see modes/berry-shop.js).
export const BERRIES_PER_POINT = 12;
export async function earn(modeName, pts, extra = {}) {
  pts = Math.max(0, Math.round(pts));
  if (!pts) return null;
  const b = await CARDS.load();
  b.qp = (b.qp || 0) + pts;
  let packs = 0;
  while (b.qp >= PACK_POINTS) {
    b.qp -= PACK_POINTS; packs += 1;
    CARDS.addPack(b, { mode: modeName, label: `${modeName} · Series 1`, cards: extra.cards ? extra.cards() : basePack() });
  }
  await CARDS.save(b);
  const berries = pts * BERRIES_PER_POINT;
  await BER.earn(berries, modeName).catch(() => null);
  if (!extra.quiet) setTimeout(() => toast(`${packs ? '🃏 New pack! Open it from Cards on the main menu.' : `🃏 +${pts} pack point${pts === 1 ? '' : 's'} (${b.qp}/${PACK_POINTS})`} · +${berries} Berries`), 600);
  return { points: b.qp, packs, added: pts, berries };
}
