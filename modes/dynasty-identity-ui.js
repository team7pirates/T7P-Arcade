// Dynasty fun tool 5 (v0.49.0): the Team Identity builder, the relocation
// picker and the League Settings toggles. Screens only; the rules live in
// dynasty-identity.js.

import { h, fill, toast, sheet, confirmSheet } from '../core/ui.js';
import * as R from './dynasty-rules.js';
import * as ID from './dynasty-identity.js';

const crestImg = (t, size) => h('img', { class: 'dy-crest', src: R.crestSrc(t), alt: '', width: String(size), height: String(size), style: `width:${size}px;height:${size}px` });
const hex = (c) => (/^#[0-9a-f]{6}$/i.test(c || '') ? c : '#8300C7');

// A crest builder bound to a draft {c1, c2, badge}. Calls redraw on change.
function crestBuilder(t, d, redraw) {
  const b = d.badge;
  const preview = { ...t, c1: d.c1, c2: d.c2, badge: b };
  const useArt = !b && t.crest != null;
  return h('div', { class: 'dy-idb' },
    h('div', { class: 'dy-idb-preview' }, crestImg(preview, 96),
      h('div', { class: 'dy-idb-colors' },
        h('label', { class: 'dy-field' }, h('span', { class: 'label-spaced' }, 'MAIN COLOR'), h('input', { type: 'color', value: hex(d.c1), onChange: (e) => { d.c1 = e.target.value; if (d.badge) d.badge = { ...d.badge, c1: d.c1 }; redraw(); } })),
        h('label', { class: 'dy-field' }, h('span', { class: 'label-spaced' }, 'TRIM COLOR'), h('input', { type: 'color', value: hex(d.c2), onChange: (e) => { d.c2 = e.target.value; if (d.badge) d.badge = { ...d.badge, c2: d.c2 }; redraw(); } })))),
    h('p', { class: 'label-spaced' }, 'CREST'),
    h('div', { class: 'dy-chips', role: 'group', 'aria-label': 'Crest style' },
      t.crest != null ? h('button', { class: `dy-chip${useArt ? ' is-on' : ''}`, 'aria-pressed': useArt ? 'true' : 'false', onClick: () => { d.badge = null; redraw(); } }, 'Original art') : null,
      Object.keys(R.CREST_SHAPES).map((s) => h('button', { class: `dy-chip${b && b.shape === s ? ' is-on' : ''}`, 'aria-pressed': b && b.shape === s ? 'true' : 'false',
        onClick: () => { d.badge = { shape: s, icon: b?.icon || '⚔️', c1: d.c1, c2: d.c2, text: b?.text ?? '' }; redraw(); } }, s[0].toUpperCase() + s.slice(1)))),
    b ? h('div', { class: 'dy-idb-icons', role: 'group', 'aria-label': 'Crest icon' }, R.CREST_ICONS.map((ic) => h('button', {
      class: `dy-idb-icon${b.icon === ic ? ' is-on' : ''}`, 'aria-pressed': b.icon === ic ? 'true' : 'false', 'aria-label': `Icon ${ic}`,
      onClick: () => { d.badge = { ...b, icon: ic }; redraw(); } }, ic))) : null,
    b ? h('label', { class: 'dy-field' }, h('span', { class: 'label-spaced' }, 'LETTERS ON THE CREST (UP TO 4, OPTIONAL)'),
      h('input', { class: 'input', maxlength: '4', value: b.text || '', onChange: (e) => { d.badge = { ...b, text: e.target.value.toUpperCase().slice(0, 4) }; redraw(); } })) : null);
}

const nameFields = (L, ti, d) => [
  h('label', { class: 'dy-field' }, h('span', { class: 'label-spaced' }, 'TEAM NAME'),
    h('input', { class: 'input', maxlength: '32', value: d.name, onInput: (e) => { d.name = e.target.value; } })),
  h('label', { class: 'dy-field' }, h('span', { class: 'label-spaced' }, 'ABBREVIATION (3 LETTERS)'),
    h('input', { class: 'input dy-input-abbr', maxlength: '3', value: d.abbr, onInput: (e) => { d.abbr = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3); e.target.value = d.abbr; } })),
];
const checkName = (L, ti, d) => {
  if (!String(d.name || '').trim()) return 'Give the team a name.';
  if ((d.abbr || '').length < 2) return 'The abbreviation needs 2 or 3 letters.';
  if (ID.abbrTaken(L, d.abbr, ti)) return `${d.abbr} is taken. Pick other letters.`;
  return null;
};

// ---------- Rebrand (keeps the history) ----------
export function openIdentity({ L, ti, save, after }) {
  const t = L.teams[ti];
  const d = { name: t.name, abbr: t.abbr, c1: t.c1, c2: t.c2, badge: t.badge || null };
  const box = h('div', { class: 'dy-idb-sheet' });
  const draw = () => fill(box,
    h('p', { class: 'caption muted' }, 'New name, colors or crest. A rebrand keeps your history, titles and Ring of Honor. Your city stays the same: to change cities, relocate in the off-season.'),
    ...nameFields(L, ti, d),
    crestBuilder(t, d, draw),
    h('div', { class: 'btn-row' },
      h('button', { class: 'btn btn-secondary', onClick: () => s.close() }, 'Cancel'),
      h('button', { class: 'btn btn-primary', onClick: async () => {
        const bad = checkName(L, ti, d); if (bad) { toast(bad); return; }
        ID.rebrand(L, ti, d); await save(); s.close(); toast(`Say hello to the ${t.name}.`); if (after) after();
      } }, 'Save the look')));
  draw();
  const s = sheet({ title: 'TEAM IDENTITY', wide: true, content: box });
}

// ---------- Relocation ----------
function demandBar(n) {
  return h('span', { class: 'dy-demand', role: 'img', 'aria-label': `Fan demand ${n} out of 100` }, h('span', { class: 'dy-demand-fill', style: `width:${n}%` }));
}
export function openRelocate({ L, ti, save, after }) {
  const t = L.teams[ti];
  const box = h('div', { class: 'dy-idb-sheet' });
  const pickCity = () => {
    const ds = ID.destinations(L);
    fill(box,
      h('p', { class: 'caption muted' }, `Pick a new home. Fan demand is how badly a city wants a team; market size is how many new fans you can win. Only part of your fan base comes with you: right now about ${ID.keptPct(L, ti)}%. Your history, titles and Ring of Honor stay in ${ID.cityOf(t)}. Rivalries stay, but cool down.`),
      h('ul', { class: 'dy-dest-list' }, ds.map((x) => {
        const pr = ID.projectMove(L, ti, x);
        return h('li', {}, h('button', { class: 'dy-dest', onClick: () => brand(x) },
          h('span', { class: 'dy-list-text' },
            h('span', { class: 'heading' }, `${x.city}${x.arena === R.ALTITUDE_ARENA ? ' ⛰️' : ''}`),
            h('span', { class: 'caption muted' }, `${x.region} · ${x.arena} · fits the ${R.DIVISIONS[x.fit]} Division`),
            h('span', { class: 'dy-dest-demand' }, h('span', { class: 'caption' }, `Fan demand ${x.demand}`), demandBar(x.demand), h('span', { class: 'caption muted' }, `${ID.MARKET[x.market]} market`)),
            h('span', { class: 'caption gold' }, `Fan base after the move: ${ID.fansLabel(pr.total)} (${ID.fansLabel(pr.keptFans)} kept + ${ID.fansLabel(pr.newFans)} new) · now ${ID.fansLabel(t.fans || 0)}`),
            x.arena === R.ALTITUDE_ARENA ? h('span', { class: 'caption dy-arena-note' }, 'Altitude: visitors lose Power and leave tired.') : null),
          h('span', { class: 'dy-dest-go', 'aria-hidden': 'true' }, '›')));
      })));
  };
  const brand = (x) => {
    const names = ID.suggestNames(t, x);
    const d = { name: names[0], abbr: ID.suggestAbbr(L, names[0], ti), c1: t.c1, c2: t.c2, badge: t.badge || null };
    const draw = () => fill(box,
      h('button', { class: 'btn btn-secondary btn-sm', onClick: pickCity }, '‹ Other cities'),
      h('p', { class: 'heading' }, `Moving to ${x.city}`),
      h('p', { class: 'caption muted' }, `New arena: ${x.arena}. Pick a name or write your own.`),
      h('div', { class: 'dy-chips', role: 'group', 'aria-label': 'Suggested names' }, names.map((n) => h('button', {
        class: `dy-chip${d.name === n ? ' is-on' : ''}`, 'aria-pressed': d.name === n ? 'true' : 'false',
        onClick: () => { d.name = n; d.abbr = ID.suggestAbbr(L, n, ti); draw(); } }, n))),
      ...nameFields(L, ti, d),
      crestBuilder(t, d, draw),
      h('div', { class: 'btn-row' },
        h('button', { class: 'btn btn-secondary', onClick: () => s.close() }, 'Stay put'),
        h('button', { class: 'btn btn-primary', onClick: async () => {
          const bad = checkName(L, ti, d); if (bad) { toast(bad); return; }
          const pr = ID.projectMove(L, ti, x);
          const ok = await confirmSheet({ title: `MOVE TO ${x.city.toUpperCase()}?`, message: `You'll play as the ${d.name.trim()} at ${x.arena}. About ${pr.kept}% of your fans come with you (${ID.fansLabel(pr.total)} total after the move). Your history stays in ${ID.cityOf(t)}, your players' Hype dips for a season, and any Toughest Places edge resets. You can't undo this.`, confirmLabel: 'Move the team', danger: true });
          if (!ok) return;
          const m = ID.relocate(L, ti, x.id, d);
          await save();
          toast(`Welcome to ${x.city}.`);
          if (after) after(m);
        } }, 'Move the team')));
    draw();
  };
  pickCity();
  const s = sheet({ title: `RELOCATE THE ${t.abbr}`, wide: true, content: box });
}

// ---------- League Settings ----------
export function settingsPanel(L, onChange, note = '') {
  const st = L.settings || (L.settings = { aiMoves: false, realign: false });
  const row = (key, label, help) => h('label', { class: 'dy-toggle' },
    h('input', { type: 'checkbox', checked: !!st[key], onChange: async (e) => { st[key] = e.target.checked; if (onChange) await onChange(); } }),
    h('span', { class: 'dy-list-text' }, h('span', { class: 'heading' }, label), h('span', { class: 'caption muted' }, help)));
  return h('section', { class: 'dy-panel' }, h('h2', { class: 'dy-h' }, '⚙️ LEAGUE SETTINGS'),
    note ? h('p', { class: 'caption muted' }, note) : null,
    row('aiMoves', 'AI teams can relocate', 'Off: only you can move a team. On: now and then, a struggling AI team packs up for a new city (one team at most each off-season).'),
    row('realign', 'Realignment', `Off: divisions never change. On: every ${ID.REALIGN_EVERY} seasons the divisions reshuffle, and a team that moves joins the division that fits its new city.`));
}
