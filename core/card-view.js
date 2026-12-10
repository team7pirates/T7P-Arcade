// Trading cards (v0.52.0): drawing cards, opening packs, and the binder.
// Look from the approved mockups ("Trading Cards · Series 1"): Common is a
// solid frame in team colors; Rare a silver foil edge with an award banner
// and a shine; Legendary gold foil, a fire glow and the RC badge; Mythic a
// spinning rainbow border on a star field, "1 OF 1". Backs are all code.

import { h, fill, toast, sheet, closeSheet, confirmSheet } from './ui.js';
import { characters } from './characters.js';
import { store } from './store.js';
import * as CARDS from './cards.js';
import * as CS from './card-sets.js';
import { loopClip } from './motion-art.js';
import { settings } from './settings.js';
import { music } from './music.js';
import { profile } from './profile.js';
import { ovrOf } from './overall.js';

// v0.54.0: animated borders. A Gemini effect loop glows around big Rare and
// better cards: frost for Rare, fire for Legendary, shock for Mythic, or a
// Fusion fighter's own element. Off with Reduce motion.
const FX_BY_RARITY = { Rare: 'fx-frost', Legendary: 'fx-fire', Mythic: 'fx-shock' };
export function withFx(el, c, small = false) {
  const name = c.fx || FX_BY_RARITY[c.rarity];
  if (!name || settings.reducedMotion()) return el;
  return h('div', { class: `tc-fxwrap${small ? ' is-small' : ''}` }, loopClip(name, 'tc-fxhalo'), el);
}

const fmt = (n) => (n >= 1000000 ? `${Math.round(n / 100000) / 10}M` : n >= 1000 ? `${Math.round(n / 1000)}K` : String(n));
const num = (c) => (c.mythic ? '1 OF 1' : `#${String(CARDS.numberOf(c.id)).padStart(3, '0')}`);
const lum = (hex) => { const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return 0; const v = parseInt(m[1], 16); return (0.299 * (v >> 16) + 0.587 * ((v >> 8) & 255) + 0.114 * (v & 255)) / 255; };
const frameColor = (t) => { const a = t?.c1 || '#3657B2'; const b = t?.c2 || '#8300C7'; const pickc = lum(a) < 0.18 || lum(a) > 0.92 ? b : a; return lum(pickc) < 0.18 || lum(pickc) > 0.92 ? '#3657B2' : pickc; };
const ROLE_COLOR = { Striker: '#FF8A5C', Tank: '#8ED8F0', Speedster: '#8FA8F0', Mystic: '#C27BFF', Tactician: '#F0C075' };
function crestSrc(t) {
  if (!t) return null;
  if (!t.badge) return `art/afl/crests/${t.crest ?? 1001}.webp`;
  return null;
}
function portrait(c) {
  if (c.kind === 'family') {
    return h('div', { class: 'tc-pic tc-family-pic' }, h('span', { class: 'tc-seal' }, 'T7P'),
      h('ul', {}, (c.sponsors || []).map((s) => h('li', {}, `✦ ${s}`))));
  }
  if (c.kind === 'team') {
    const src = crestSrc(c.team);
    return h('div', { class: 'tc-pic tc-team-pic', style: `background: linear-gradient(160deg, ${c.team?.c1 || '#211830'}, ${c.team?.c2 || '#16101E'})` }, src ? h('img', { src, alt: '', class: 'tc-crest-big' }) : h('span', { class: 'tc-seal' }, c.team?.abbr || ''));
  }
  const ch = c.cid != null ? characters.get(c.cid) : null;
  const url = ch ? characters.portraitUrl(ch) : null;
  return h('div', { class: 'tc-pic' },
    c.rarity === 'Legendary' ? h('div', { class: 'tc-ember', 'aria-hidden': 'true' }) : null,
    url ? h('img', { src: url, alt: '', loading: 'lazy', decoding: 'async' }) : h('span', { class: 'tc-seal' }, (c.name || '?')[0]));
}

// One card (front and back). opts.small: binder thumbnail size.
export function cardEl(c, opts = {}) {
  const rar = (c.rarity || 'Common').toLowerCase();
  const fc = frameColor(c.team);
  const front = h('div', { class: 'tc-face tc-front' },
    rar === 'mythic' ? h('div', { class: 'tc-spin', 'aria-hidden': 'true' }) : null,
    h('div', { class: 'tc-body' },
      rar === 'mythic' ? h('div', { class: 'tc-stars', 'aria-hidden': 'true' }) : null,
      h('div', { class: 'tc-strip' }, h('span', {}, num(c)), h('span', {}, c.kind === 'family' ? 'MY CAREER' : c.mythic ? 'TEAM7PIRATES' : c.kind === 'base' ? 'SERIES 1' : c.kind === 'fusion' ? 'FORBIDDEN FUSION' : c.season != null ? `SEASON ${c.season}` : '')),
      h('div', { class: 'tc-picwrap' }, portrait(c),
        c.rc && !c.mythic ? h('span', { class: 'tc-rc' }, 'RC') : null,
        c.banner ? h('div', { class: 'tc-banner' }, c.banner) : null),
      h('div', { class: 'tc-info' },
        h('div', { class: 'tc-row' },
          h('div', { class: 'tc-names' }, h('span', { class: 'tc-name' }, String(c.name || '').toUpperCase()), h('span', { class: 'tc-team' }, c.kind === 'family' ? 'Four sponsors, one family' : c.team?.name || '')),
          c.power != null && c.kind !== 'team' ? h('span', { class: 'tc-power', title: `Overall · Power ${c.power}` }, h('b', {}, String(c.ovr ?? ovrOf(c.power, c.aura, c.clutch, c.chaos))), h('span', {}, 'OVR')) : null),
        h('div', { class: 'tc-chips' },
          c.role ? h('span', { class: 'tc-chip', style: `color:${ROLE_COLOR[c.role] || '#B8ABC8'}` }, c.role.toUpperCase()) : null,
          h('span', { class: 'tc-chip' }, (c.rarity || 'Common').toUpperCase()),
          c.self ? h('span', { class: 'tc-chip tc-me' }, 'YOU') : null,
          c.keepsake ? h('span', { class: 'tc-chip' }, 'KEEPSAKE') : null))),
    rar === 'rare' || rar === 'legendary' ? h('div', { class: `tc-sheen${rar === 'legendary' ? ' is-fast' : ''}`, 'aria-hidden': 'true' }) : null);
  const box = (v, k) => h('div', { class: 'tc-stat' }, h('b', {}, v), h('span', {}, k));
  const back = h('div', { class: 'tc-face tc-back' },
    h('div', { class: 'tc-back-top' }, h('span', { class: 'tc-t7p' }, 'T7P'), h('span', { class: 'tc-back-num' }, `${num(c)} · ${(c.rarity || 'Common').toUpperCase()}`)),
    h('div', {}, h('p', { class: 'tc-back-name' }, String(c.name || '').toUpperCase()),
      h('p', { class: 'tc-back-sub' }, [c.role, c.team?.name, c.season != null ? `Season ${c.season}` : null, c.mode].filter(Boolean).join(' · '))),
    c.boxes ? h('div', { class: 'tc-stats' }, c.boxes.map(([v, k]) => box(String(v), k))) :
    c.kind === 'family' || c.kind === 'team' ? null : h('div', { class: 'tc-stats' },
      box(String(c.power ?? '—'), 'POWER'), box(String(c.aura ?? '—'), 'AURA'), box(String(c.clutch ?? '—'), 'CLUTCH'),
      box(c.mythic ? '—' : `${c.w || 0}-${c.l || 0}`, 'W-L'), box(c.mythic ? '—' : String(c.ko || 0), 'KOS'), box(c.mythic ? '—' : fmt(c.dmg || 0), 'DAMAGE')),
    h('p', { class: 'tc-line' }, c.line || ''),
    c.agent && c.self ? h('p', { class: 'tc-agent' }, `Represented by ${c.agent}`) : null,
    h('p', { class: 'tc-value' }, c.mythic || c.keepsake ? (c.kind === 'family' || c.keepsake ? 'Can\'t be sold.' : 'Mythic. Priceless.') : `Value ${CARDS.value(c)} · sell in Dynasty or My Career`));
  const el = h('div', { class: `tc tc-${rar}${opts.small ? ' is-small' : ''}`, style: `--tc-c:${fc}` }, h('div', { class: 'tc-inner' }, front, back));
  if (opts.tilt) {
    el.addEventListener('pointermove', (e) => { const r = el.getBoundingClientRect(); el.style.setProperty('--mx', `${((e.clientX - r.left) / r.width) * 100}%`); el.style.setProperty('--my', `${((e.clientY - r.top) / r.height) * 100}%`); el.style.setProperty('--rx', `${((e.clientY - r.top) / r.height - 0.5) * -8}deg`); el.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - 0.5) * 10}deg`); });
    el.addEventListener('pointerleave', () => { el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); });
  }
  return el;
}
// The pack's back (purple stripes, gold seal).
export function packBack() {
  return h('div', { class: 'tc tc-pack' }, h('div', { class: 'tc-inner' }, h('div', { class: 'tc-face tc-front tc-packface' },
    h('div', { class: 'tc-seal-big' }, h('b', {}, 'T7P'), h('span', {}, 'ARCADE')), h('p', {}, 'TRADING CARD · SERIES 1'))));
}
function mysterySlot(label = '?', sub = '') {
  return h('div', { class: 'tc tc-mystery is-small' }, h('div', { class: 'tc-inner' }, h('div', { class: 'tc-face tc-front tc-mysteryface' }, h('b', {}, label), sub ? h('span', {}, sub) : null)));
}

// ---------- One big card in a sheet: flip, sell ----------
export function openCard(b, c, ctx = {}) {
  const big = cardEl(c, { tilt: true });
  const flip = () => big.classList.toggle('is-flipped');
  big.setAttribute('role', 'button'); big.setAttribute('tabindex', '0'); big.setAttribute('aria-label', `${c.name}. Tap to flip.`);
  big.addEventListener('click', flip); big.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } });
  const why = ctx.canSell ? ctx.canSell(c) : { ok: false, why: 'Cards can be sold in Dynasty and My Career.' };
  const sellable = CARDS.sellable(c);
  let confirming = false;
  const back = () => { if (ctx.reopen) setTimeout(ctx.reopen, 0); else if (ctx.after) ctx.after(); };
  const s = sheet({ title: c.name ? String(c.name).toUpperCase() : 'CARD', onClose: () => { if (!confirming) back(); }, content: h('div', { class: 'tc-detail' },
    h('div', { class: 'tc-detail-card' }, withFx(big, c)),
    h('p', { class: 'caption muted' }, `Tap the card to flip it. ${c.copies > 1 ? `You have ${c.copies} copies.` : 'Your only copy.'}`),
    !sellable ? h('p', { class: 'caption gold' }, c.keepsake ? 'Keepsake: your own fighter from a save you replaced or deleted. It stays in your binder for good.' : c.kind === 'family' ? 'The T7P Family card can never be sold.' : 'Mythic.')
      : ctx.sellLabel ? h('div', { class: 'btn-row' },
        h('button', { class: 'btn btn-primary', disabled: !why.ok, onClick: async () => {
          if (c.copies <= 1 || CARDS.RANK[c.rarity] >= 2) {
            confirming = true; // the confirm replaces this sheet; don't bounce back to the binder yet
            const ok = await confirmSheet({ title: 'SELL THIS CARD?', message: `${c.name}, ${c.rarity}${c.copies <= 1 ? '. It\'s your only copy' : ''}. ${ctx.sellLabel(c)}`, confirmLabel: 'Sell' });
            if (!ok) { back(); return; }
          }
          const v = CARDS.sell(b, c.id); if (v == null) { back(); return; }
          await CARDS.save(b);
          const msg = ctx.onSell ? await ctx.onSell(c, v) : '';
          toast(msg || 'Sold.');
          if (confirming) back(); else closeSheet();
        } }, why.ok ? `Sell · ${ctx.sellLabel(c)}` : 'Sell'),
        why.ok ? null : h('p', { class: 'caption muted' }, why.why)) : h('p', { class: 'caption muted' }, why.why || 'Sell cards in Dynasty or My Career.')) });
  return s;
}

// ---------- Opening packs ----------
export async function openPacks(ctx = {}) {
  const b = await CARDS.load();
  if (!b.packs.length) { toast('No packs to open.'); return; }
  const box = h('div', { class: 'tc-opening' });
  const next = async () => {
    const r = CARDS.openPack(b);
    if (!r) { closeSheet(); return; }
    await CARDS.save(b);
    const slots = r.got.map((x) => {
      const wrap = h('div', { class: 'tc-reveal' }, packBack());
      wrap.dataset.done = '';
      wrap.addEventListener('click', () => reveal(wrap, x));
      return wrap;
    });
    const reveal = (wrap, x) => {
      if (wrap.dataset.done) return; wrap.dataset.done = '1';
      const el = CARDS.RANK[x.card.rarity] >= 2 ? withFx(cardEl(x.card, { small: true }), x.card, true) : cardEl(x.card, { small: true });
      fill(wrap, el, x.isNew ? h('span', { class: 'tc-new' }, 'NEW') : h('span', { class: 'tc-dupe' }, `×${x.card.copies}`));
      if (x.card.rarity === 'Mythic') wrap.classList.add('is-mythic');
    };
    fill(box,
      h('p', { class: 'label-spaced gold' }, r.pack.label || 'PACK'),
      h('p', { class: 'caption muted' }, `Tap a card to flip it. ${b.packs.length ? `${b.packs.length} more pack${b.packs.length === 1 ? '' : 's'} waiting.` : 'Last pack.'}`),
      h('div', { class: 'tc-pack-row' }, slots),
      r.mythic ? h('p', { class: 'tc-mythic-note' }, '✦ Something rare is in this pack ✦') : null,
      h('div', { class: 'btn-row' },
        h('button', { class: 'btn btn-secondary', onClick: () => slots.forEach((w, k) => setTimeout(() => reveal(w, r.got[k]), k * 140)) }, 'Flip them all'),
        h('button', { class: 'btn btn-primary', onClick: () => next() }, b.packs.length ? 'Next pack' : 'Done')));
  };
  sheet({ title: 'OPEN PACKS', wide: true, content: box, onClose: () => { if (ctx.reopen) setTimeout(ctx.reopen, 0); else if (ctx.after) ctx.after(); } });
  await next();
}

// "Card upgraded!" and new-card moments after a season.
export function showCollected(res, ctx = {}) {
  if (!res) return;
  const items = [...res.got.filter((x) => x.isNew).map((x) => x.card), ...res.ups];
  sheet({ title: 'NEW CARDS', wide: true, content: h('div', { class: 'tc-opening' },
    res.ups.length ? h('p', { class: 'label-spaced gold' }, `CARD UPGRADED! ${res.ups.map((c) => `${c.name}'s rookie card is now ${c.rarity}`).join(' · ')}`) : null,
    items.length ? h('div', { class: 'tc-pack-row' }, items.slice(0, 10).map((c) => { const w = h('div', { class: 'tc-reveal' }, cardEl(c, { small: true })); w.addEventListener('click', () => openCard(null, c, { reopen: () => showCollected(res, ctx) })); return w; })) : h('p', { class: 'caption muted' }, 'Nothing new this time, just extra copies.'),
    res.packs ? h('p', { class: 'body-text' }, `+${res.packs} pack${res.packs === 1 ? '' : 's'} to open.`) : null,
    h('div', { class: 'btn-row' },
      res.packs ? h('button', { class: 'btn btn-primary', onClick: () => openPacks({ after: ctx.after }) }, 'Open packs') : null,
      h('button', { class: 'btn btn-secondary', onClick: () => { closeSheet(); if (ctx.after) ctx.after(); } }, 'Later'))) });
}

// ---------- The binder ----------
function packMeter(b) {
  const n = b.qp || 0; const max = 6;
  return h('div', { class: 'tc-meter' }, h('span', { class: 'caption muted' }, `Pack meter ${n}/${max}: every Quick Play game and Fusion climb fills it.`), h('div', { class: 'tc-bar' }, h('span', { style: `width:${Math.round((n / max) * 100)}%` })));
}
const FAMILY = [['t7c', 'T7C – Team7Cuts'], ['pirate', 'Pirate Cellular'], ['t7pprod', 'T7P Productions'], ['team7pirates', 'Team7Pirates']];
export async function binderView(ctx = {}) {
  const b = await CARDS.load();
  const fam = (await store.get('career:t7pFamily', null)) || {};
  if (FAMILY.every(([id]) => fam[id]) && CARDS.grantFamily(b)) { await CARDS.save(b); toast('The T7P Family card is in your binder.'); }
  const st = { view: ctx.view || 'all', sort: 'new' };
  const root = h('div', { class: 'tc-binder' });
  const draw = () => {
    const all = CARDS.list(b);
    const s = CARDS.stats(b);
    const views = [['all', 'ALL'], ['sets', '🏅 SETS & REWARDS'], ['mine', 'MY PLAYERS'], ['dynasty', 'DYNASTY'], ['career', 'MY CAREER'], ['fusion', 'FUSION'], ['quick', 'QUICK PLAY'], ['keep', 'KEEPSAKES']];
    let cs = all.filter((c) => !c.mythic);
    if (st.view === 'mine') cs = cs.filter((c) => c.self && !c.keepsake);
    if (st.view === 'dynasty') cs = cs.filter((c) => c.mode === 'Dynasty');
    if (st.view === 'career') cs = cs.filter((c) => c.mode === 'My Career');
    if (st.view === 'fusion') cs = cs.filter((c) => c.mode === 'Forbidden Fusion');
    if (st.view === 'quick') cs = cs.filter((c) => c.mode === 'Quick Play');
    if (st.view === 'keep') cs = cs.filter((c) => c.keepsake);
    cs.sort(st.sort === 'rarity' ? (x, y) => CARDS.RANK[y.rarity] - CARDS.RANK[x.rarity] || y.got - x.got : st.sort === 'value' ? (x, y) => CARDS.value(y) - CARDS.value(x) : (x, y) => y.got - x.got);
    const famN = FAMILY.filter(([id]) => fam[id]).length;
    // Pulled Mythics first, then the "?" slots, so a slot's place gives nothing away.
    const pulled = CARDS.MYSTERY.map((m) => b.cards[m.key]).filter(Boolean);
    const mythics = [...pulled, ...CARDS.MYSTERY.slice(pulled.length).map(() => null), b.cards[CARDS.FAMILY_CARD] || null];
    const thumb = (c) => { const w = h('button', { class: 'tc-thumb', 'aria-label': `${c.name}, ${c.rarity}${c.copies > 1 ? `, ${c.copies} copies` : ''}` }, cardEl(c, { small: true }), c.copies > 1 ? h('span', { class: 'tc-dupe' }, `×${c.copies}`) : null, c.fresh ? h('span', { class: 'tc-new' }, 'NEW') : null);
      w.addEventListener('click', async () => { if (c.fresh) { c.fresh = false; await CARDS.save(b); } openCard(b, c, { ...ctx, after: ctx.reopen ? null : draw }); }); return w; };
    fill(root,
      h('section', { class: 'dy-panel tc-head' },
        h('div', {}, h('p', { class: 'label-spaced gold' }, 'T7P ARCADE · TRADING CARDS · SERIES 1'), h('h2', { class: 'display-md' }, 'YOUR BINDER'),
          h('p', { class: 'caption muted' }, `${s.unique} cards (${s.copies} with copies) · ${s.by.Common} Common · ${s.by.Rare} Rare · ${s.by.Legendary} Legendary · ${s.by.Mythic} Mythic`),
          h('p', { class: 'caption muted' }, ctx.sellNote || 'Cards come from playing: a pack every season in Dynasty and My Career, award cards, your own fighters, and a pack meter that every Quick Play game and Fusion climb fills. Sell extra copies in Dynasty or My Career.'),
          packMeter(b)),
        s.packs ? h('button', { class: 'btn btn-primary', onClick: () => openPacks({ after: draw, reopen: ctx.reopen }) }, `Open packs (${s.packs})`) : h('span', { class: 'caption muted' }, 'No packs waiting')),
      h('section', { class: 'dy-panel' }, h('h2', { class: 'dy-h' }, '✦ MYTHICS'),
        h('div', { class: 'tc-grid tc-mythics' }, mythics.map((c, k) => (c ? thumb(c) : k < 3 ? mysterySlot('?', 'Mythic') : h('div', { class: 'tc-family-slot' }, mysterySlot('?', 'T7P Family'),
          h('div', { class: 'tc-family-track' }, h('p', { class: 'caption gold' }, `T7P FAMILY · ${famN}/4`), h('div', { class: 'tc-bar' }, h('span', { style: `width:${famN * 25}%` })),
            h('ul', {}, FAMILY.map(([id, name]) => h('li', { class: fam[id] ? 'is-on' : '' }, `${fam[id] ? '✅' : '🔒'} ${name}`))),
            h('p', { class: 'caption muted' }, 'Sign all four in My Career. Can\'t be sold. Progress carries across careers.'))))))),
      h('div', { class: 'dy-chips', role: 'group', 'aria-label': 'Binder pages' }, views.map(([id, label]) => h('button', { class: `dy-chip${st.view === id ? ' is-on' : ''}`, 'aria-pressed': st.view === id ? 'true' : 'false', onClick: () => { st.view = id; draw(); } }, label)),
        h('label', { class: 'tc-sort' }, h('span', { class: 'caption muted' }, 'Sort '), h('select', { class: 'dy-select', onChange: (e) => { st.sort = e.target.value; draw(); } }, [['new', 'Newest'], ['rarity', 'Rarity'], ['value', 'Value']].map(([v, l]) => h('option', { value: v, selected: st.sort === v }, l))))),
      st.view === 'sets' ? setsView(b, draw) :
      cs.length ? h('div', { class: 'tc-grid' }, cs.map(thumb)) : h('p', { class: 'body-text dy-panel' }, st.view === 'keep' ? 'No keepsakes. When you replace or delete a My Career or Forbidden Fusion save, that fighter\'s cards land here.' : 'No cards here yet. Finish a season in Dynasty or My Career to earn some.'));
  };
  draw();
  return root;
}
// ---------- Sets and rewards (v0.54.0) ----------
const REW_ICON = { wallpaper: '🖼️', frame: '📱', icons: '✨', song: '🎵', face: '🧑' };
const songName = (u) => u.replace('music/', '').replace('.mp3', '').split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
function setsView(b, redraw) {
  const p = CS.progress(b);
  const special = p.filter((x) => x.kind === 'special'); const series = p.filter((x) => x.kind === 'series');
  const done = p.filter((x) => x.done).length;
  const nSongs = CS.songsUnlocked(p); const tracks = music.tracks;
  const bar = (x) => h('div', { class: 'tc-bar' }, h('span', { style: `width:${Math.round((x.have / x.need) * 100)}%` }));
  return h('div', { class: 'tc-binder' },
    h('section', { class: 'dy-panel' }, h('h2', { class: 'dy-h gold' }, `🏅 SETS · ${done} OF ${p.length} COMPLETE`),
      h('p', { class: 'caption muted' }, 'Finish a set to unlock phone wallpapers, frames and icons, Jukebox songs and faces. Rewards are just for looks; cards never make anyone stronger.'),
      h('div', { class: 'tc-sets' }, special.map((x) => h('div', { class: `tc-set${x.done ? ' is-done' : ''}` },
        h('span', { class: 'heading' }, `${x.done ? '✅ ' : ''}${x.name}`), h('span', { class: 'caption muted' }, x.help), bar(x),
        h('ul', {}, x.parts.map(([label, on]) => h('li', { class: on ? 'is-on' : '' }, `${on ? '✓' : '·'} ${label.startsWith('Mythic ') && !on ? '???' : label}`))))))),
    h('section', { class: 'dy-panel' }, h('h2', { class: 'dy-h' }, 'SERIES 1 SETS'),
      h('p', { class: 'caption muted' }, 'Own a base or foil card of every character in a series. Quick Play and Fusion packs are full of them.'),
      h('div', { class: 'tc-sets' }, series.map((x) => h('div', { class: `tc-set${x.done ? ' is-done' : ''}` },
        h('span', { class: 'heading' }, `${x.done ? '✅ ' : ''}${x.name}`), h('span', { class: 'caption muted' }, `${x.have} of ${x.need}`), bar(x))))),
    h('section', { class: 'dy-panel' }, h('h2', { class: 'dy-h' }, '🎁 REWARDS'),
      h('ul', { class: 'tc-rewards' }, CS.REWARDS.filter((r) => r.kind !== 'face' || CS.unlocked(r.id)).map((r) => {
        const on = CS.unlocked(r.id); const face = r.kind === 'face' ? characters.get(r.cid) : null;
        return h('li', { class: on ? 'is-on' : '' }, h('span', { class: 'tc-rew-ic', 'aria-hidden': 'true' }, on ? REW_ICON[r.kind] : '🔒'),
          h('span', { class: 'dy-list-text' }, h('span', {}, face ? `${face.name}'s face` : r.name), h('span', { class: 'caption muted' }, on ? (r.kind === 'face' ? 'Use it as your icon, or for a new My Career or Fusion fighter.' : r.kind === 'song' ? 'Pick what plays, below.' : 'Set it in your phone: Settings.') : r.how)),
          face && on ? h('button', { class: 'btn btn-secondary btn-sm', onClick: async () => { await profile.update({ iconId: face.id }); toast(`${face.name} is your icon.`); } }, 'Use as icon') : null);
      })),
      h('p', { class: 'caption muted' }, 'Mythic faces show up here once you pull them.')),
    h('section', { class: 'dy-panel' }, h('h2', { class: 'dy-h' }, `🎵 JUKEBOX · ${Math.min(nSongs, tracks.length)} OF ${tracks.length} SONGS`),
      nSongs ? h('div', { class: 'tc-jukebox' }, tracks.map((u, k) => (k < nSongs
        ? h('button', { class: `btn ${music.current === u ? 'btn-primary' : 'btn-secondary'} btn-sm`, onClick: () => { music.play(u); toast(`Now playing: ${songName(u)}`); setTimeout(redraw, 300); } }, `▶ ${songName(u)}`)
        : h('span', { class: 'tc-chip' }, '🔒 ???'))))
        : h('p', { class: 'caption muted' }, 'Complete any Series 1 set to open the Jukebox: pick the song that plays. Each set after that adds one more song.'),
      nSongs ? h('p', { class: 'caption muted' }, 'All songs still play on shuffle. The Jukebox lets you pick one now. Music volume 0 turns music off.') : null));
}

export function openBinder(ctx = {}) {
  ctx.reopen = () => openBinder(ctx);
  const holder = h('div', {}, h('p', { class: 'caption muted' }, 'Opening your binder…'));
  sheet({ title: 'TRADING CARDS', wide: true, content: holder, onClose: ctx.onClose });
  binderView(ctx).then((el) => fill(holder, el));
}
