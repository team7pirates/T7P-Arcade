// v0.52.0: the trading card binder, open from the main menu. Browsing and
// opening packs only; selling happens inside Dynasty and My Career.
import { h } from '../ui.js';
import { pageHeader } from './settings.js';
import { binderView } from '../card-view.js';

export async function renderBinder() {
  const el = h('section', { class: 'screen page binder' }, pageHeader('TRADING CARDS'));
  el.append(await binderView({ sellNote: 'Cards come from playing: a pack every season in Dynasty and My Career, award cards, your own fighters, and the pack meter that every Quick Play game and Fusion climb fills. To sell extra copies, open the binder from inside Dynasty (a sale unlocks a Time Chamber slot for the season) or My Career (a sale pays cash).' }));
  return el;
}
