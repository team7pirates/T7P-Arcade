// Berry shop screens (v0.62.0), shared by My Career and Dynasty.
import { h, fill, toast, confirmSheet } from '../core/ui.js';
import * as B from '../core/berries.js';
import { sfx } from '../core/sfx.js';

// A small balance chip: 🫐-style berry + the number. Updates itself.
export function walletChip() {
  const num = h('span', { class: 'berry-num' }, B.fmt(B.balance()));
  const chip = h('span', { class: 'berry-chip', title: 'Berries: one wallet for the whole arcade' }, B.berryIcon(16), num);
  B.load().then(() => { num.textContent = B.fmt(B.balance()); });
  const off = B.onChange(() => { if (!chip.isConnected) { off(); return; } num.textContent = B.fmt(B.balance()); });
  return chip;
}
export const price = (n) => h('span', { class: 'berry-price' }, B.berryIcon(14), B.fmt(n));

// The shop panel. items: from berry-shop.js. after(result) runs after a buy
// (save, apply a boost, redraw); it gets what buy() returned.
export function shopPanel({ title, intro, items, L, after }) {
  const box = h('section', { class: 'dy-panel berry-shop' });
  const draw = () => fill(box,
    h('div', { class: 'berry-head' }, h('h2', { class: 'dy-h' }, title), walletChip()),
    intro ? h('p', { class: 'caption muted' }, intro) : null,
    h('ul', { class: 'dy-list berry-items' }, items.map((it) => {
      const why = it.can(L); const short = !why && !B.canAfford(it.price);
      return h('li', { class: why ? 'is-off' : '' },
        h('span', { class: 'berry-ico', 'aria-hidden': 'true' }, it.icon),
        h('span', { class: 'dy-list-text' }, h('span', { class: 'heading' }, it.label), h('span', { class: 'caption muted' }, why || it.hint)),
        h('button', { class: 'btn btn-secondary btn-sm', disabled: !!why || short, title: short ? 'Not enough Berries' : '', onClick: async () => {
          if (it.price >= 300) {
            const ok = await confirmSheet({ title: `${it.label.toUpperCase()}?`, message: `${it.hint} Costs ${B.fmt(it.price)} Berries.`, confirmLabel: 'Buy' });
            if (!ok) return;
          }
          if (it.can(L)) { toast(it.can(L)); return; }
          if (!(await B.spend(it.price, it.label))) { toast('Not enough Berries.'); return; }
          const r = it.buy(L);
          sfx.play('correct');
          await after?.(r, it);
          toast(typeof r === 'string' ? r : r?.line || 'Done.');
          draw();
        } }, price(it.price)));
    })),
    h('p', { class: 'caption muted' }, 'Earn Berries by winning, big nights, the playoffs and titles, in My Career and Dynasty. One wallet for the whole arcade.'));
  B.load().then(draw);
  draw();
  return box;
}
