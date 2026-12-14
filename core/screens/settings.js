// Settings: sound, fight scenes, display and saves.

import { h, icon, toast, confirmSheet, sheet } from '../ui.js';
import { runCleanup } from '../cleanup.js';
import { settings, DEFAULT_SETTINGS } from '../settings.js';
import { store } from '../store.js';
import { profile } from '../profile.js';
import { records } from '../records.js';
import { back, refresh } from '../router.js';
import { APP_VERSION } from '../version.js';
import { music } from '../music.js';
import { aiSetup } from '../ai-setup.js';
import { languageSwitch } from '../language.js';
import { playtime, fmtTime } from '../playtime.js';
import { MODES } from '../modes.js';
import { go } from '../router.js';
import * as SC from '../save-code.js';
import * as LOOKS from '../themes.js';
import * as BER from '../berries.js';

export function renderSettings() {
  const s = settings.value;

  return h('section', { class: 'screen page' },
    pageHeader('SETTINGS'),

    looksGroup(),

    group('Sound',
      slider('Music volume', 'musicVolume', s.musicVolume),
      slider('Sound effects volume', 'sfxVolume', s.sfxVolume),
      h('button', { class: 'btn btn-secondary', onClick: () => { music.next(); toast('Next song.'); } }, 'Next song'),
      h('p', { class: 'caption muted setting-note' }, 'Music starts on your first tap. Set either volume to 0 to turn it off.'),
    ),

    group('Fight scenes',
      toggle('Skip fight scenes', 'Go straight to the result after each fight.', 'skipFightScenes', s.skipFightScenes),
    ),

    group('Display',
      choice('Reduce motion', 'Still pictures instead of the animated backgrounds and fight effects, fewer animations and no falling petals.', 'reducedMotion', s.reducedMotion, [
        [null, 'Phone setting'], [true, 'On'], [false, 'Off'],
      ]),
      toggle('Colorblind tier colors', 'Tier badges use colors that differ in brightness, not just hue.', 'colorblindTiers', s.colorblindTiers),
      h('div', { class: 'tier-preview', 'aria-hidden': 'true' },
        ['S', 'A', 'B', 'C'].map((t) => h('span', { class: `tier-badge tier-${t.toLowerCase()}` }, t)),
      ),
    ),

    group('Language',
      languageSwitch(() => refresh()),
    ),

    group('AI texting',
      aiSetup(),
    ),

    group('Time played',
      timePlayed(),
      h('p', { class: 'caption muted setting-note' }, 'Counts only while you\'re actively playing: it stops after 2 minutes with no taps or keys. Kept on this device.'),
    ),

    group('Playtest',
      h('p', { class: 'body-text setting-note' }, 'Help shape the game: a short questionnaire, about 5 minutes. Your time played is added for you.'),
      h('button', { class: 'btn btn-primary', onClick: () => go('feedback') }, '📝 Fill out the questionnaire'),
    ),

    group('Saves',
      h('p', { class: 'body-text setting-note' },
        store.persistent
          ? 'Your saves are kept on this device. Quickest way to move them: tap Send or back up saves, then Get a code, and type that 6-letter code on the other device with Enter a save code (needs the internet; a code works once, for 24 hours). No internet? Tap Send or back up saves, send the file with AirDrop, Nearby Share, Bluetooth or a USB cable, then open Settings on the other device and tap Restore. You can send everything or just one save. Every 2 days the game also trims old clutter (old texts, old magazine issues) and tells you what it removed; your records and history are never touched.'
          : 'This browser is blocking storage (private window?), so nothing is saved after you close the tab.'),
      h('div', { class: 'btn-col' },
        h('button', { class: 'btn btn-secondary', onClick: backupSheet }, icon('download', 18), 'Send or back up saves'),
        h('button', { class: 'btn btn-secondary', onClick: async () => { const r = await runCleanup({ force: true }); toast(r?.text || 'Nothing to clean up. Your saves are tidy.', { duration: 7000 }); } }, 'Clean up saves now'),
        restoreButton(),
        h('button', { class: 'btn btn-secondary', onClick: enterCodeSheet }, '🔑 Enter a save code'),
        h('button', { class: 'btn btn-danger', onClick: eraseAll }, 'Erase everything'),
      ),
    ),

    group('Reset',
      h('button', { class: 'btn btn-secondary', onClick: resetSettings }, 'Reset settings to default'),
    ),
  );
}

// ---------- v0.64.0: looks ----------
// Manga and Classic are free; the others cost Berries once and then work in
// every mode. Tapping a look you own switches to it; tapping one you don't
// asks to buy it.
function looksGroup() {
  const s = settings.value;
  const cur = LOOKS.activeTheme(s.theme);
  const wallet = h('span', { class: 'look-wallet' }, BER.berryIcon(18), `${BER.fmt(BER.balance())} Berries`);
  const card = (t) => {
    const owned = LOOKS.owns(t.id);
    const on = t.id === cur;
    const tag = on ? 'Using' : owned ? (t.price ? 'Owned' : 'Free') : null;
    return h('button', { class: `look-card${on ? ' is-on' : ''}`, 'aria-pressed': String(on), 'aria-label': `${t.name}${on ? ', in use' : owned ? '' : `, ${t.price} Berries`}`, onClick: () => pick(t) },
      LOOKS.hasArt(t.id) ? h('img', { class: 'look-thumb', src: LOOKS.artUrl(t.id, 'thumb'), alt: '', loading: 'lazy' }) : h('span', { class: 'look-classic', 'aria-hidden': 'true' }, 'T7P'),
      h('span', { class: 'look-tag' }, tag || [BER.berryIcon(14), String(t.price)]),
      h('span', { class: 'look-name' }, t.name),
      h('span', { class: 'look-swatch', 'aria-hidden': 'true' }, t.swatch.map((c) => h('i', { style: `background:${c}` }))),
      h('span', { class: 'caption muted look-blurb' }, t.blurb));
  };
  const pick = async (t) => {
    if (!LOOKS.owns(t.id)) {
      if (!BER.canAfford(t.price)) { toast(`${t.name} costs ${t.price} Berries. You have ${BER.fmt(BER.balance())}. Earn them in any mode.`); return; }
      const ok = await confirmSheet({ title: `Buy ${t.name}?`, message: `${t.price} Berries, once. You get the look, its fight arena and its phone wallpaper, in every mode.`, confirmLabel: `Buy for ${t.price}` });
      if (!ok) return;
      const r = await LOOKS.buy(t.id);
      if (r === 'short') { toast('Not enough Berries.'); return; }
      toast(`${t.name} is yours.`);
    }
    await settings.update({ theme: t.id });
    refresh();
  };
  const arenaOpts = [['theme', 'Match my look'], ...LOOKS.THEMES.filter((t) => LOOKS.hasArt(t.id) && LOOKS.owns(t.id)).map((t) => [t.id, t.name]), ['none', 'No backdrop']];
  const arenaVal = arenaOpts.some(([v]) => v === s.arena) ? s.arena : 'theme';
  return group('Looks',
    h('p', { class: 'body-text setting-note' }, 'Colors, headline font, background and panels for the whole arcade. Only the paint changes, never where things are. Each look also brings a fight arena and a phone wallpaper.'),
    wallet,
    h('div', { class: 'look-grid' }, LOOKS.THEMES.map(card)),
    choice('Fight arena', 'The backdrop behind card fights.', 'arena', arenaVal, arenaOpts),
  );
}

export function pageHeader(title) {
  return h('header', { class: 'topbar page-top' },
    h('button', { class: 'icon-btn', 'aria-label': 'Back', onClick: back }, icon('back', 22)),
    h('h1', { class: 'title' }, title),
    h('span', { class: 'icon-btn-spacer' }),
  );
}

// v0.26.0: total, today, this week, then each mode.
function timePlayed() {
  const pt = playtime.value;
  const name = (id) => (id === 'menu' ? 'Menus and settings' : MODES.find((m) => m.id === id)?.name || id);
  const modes = Object.entries(pt.modes).filter(([, n]) => n >= 60).sort((a, b) => b[1] - a[1]);
  return h('div', { class: 'pt-box' },
    h('div', { class: 'pt-stats' },
      [['TOTAL', fmtTime(pt.total)], ['TODAY', fmtTime(playtime.today())], ['LAST 7 DAYS', fmtTime(playtime.week())]].map(([k, v]) => h('div', { class: 'pt-stat' }, h('p', { class: 'pt-v' }, v), h('p', { class: 'label-spaced pt-k' }, k)))),
    modes.length ? h('ul', { class: 'pt-modes' }, modes.map(([id, n]) => h('li', {}, h('span', {}, name(id)), h('b', {}, fmtTime(n)),
      h('span', { class: 'pt-bar', style: `--w:${Math.round((n / modes[0][1]) * 100)}%`, 'aria-hidden': 'true' })))) : null);
}

function group(title, ...children) {
  return h('section', { class: 'set-group panel' }, h('h2', { class: 'label-spaced set-title' }, title.toUpperCase()), children);
}

function toggle(label, hint, key, value) {
  const id = `set-${key}`;
  const input = h('input', { type: 'checkbox', id, class: 'switch-input', role: 'switch', checked: !!value });
  input.addEventListener('change', () => settings.update({ [key]: input.checked }));
  return h('div', { class: 'set-row' },
    h('label', { for: id, class: 'set-text' }, h('span', { class: 'heading' }, label), h('span', { class: 'caption muted' }, hint)),
    h('span', { class: 'switch' }, input, h('span', { class: 'switch-track', 'aria-hidden': 'true' })),
  );
}

function slider(label, key, value) {
  const id = `set-${key}`;
  const out = h('output', { for: id, class: 'set-value' }, String(value));
  const input = h('input', { type: 'range', id, min: 0, max: 100, step: 5, value, class: 'range' });
  input.addEventListener('input', () => { out.textContent = input.value; });
  input.addEventListener('change', () => settings.update({ [key]: Number(input.value) }));
  return h('div', { class: 'set-row set-row-stack' },
    h('div', { class: 'set-line' }, h('label', { for: id, class: 'heading' }, label), out),
    input,
  );
}

function choice(label, hint, key, value, options) {
  const name = `set-${key}`;
  return h('fieldset', { class: 'set-row set-row-stack' },
    h('legend', { class: 'set-text' }, h('span', { class: 'heading' }, label), h('span', { class: 'caption muted' }, hint)),
    h('div', { class: 'segmented' }, options.map(([v, text], i) => {
      const id = `${name}-${i}`;
      const input = h('input', { type: 'radio', name, id, checked: v === value });
      input.addEventListener('change', () => settings.update({ [key]: v }));
      return h('span', {}, input, h('label', { for: id }, text));
    })),
  );
}

// ---------- Moving saves between devices (v0.19.0) ----------
// Keys are grouped into saves you can pick one by one: each Dynasty slot (with
// its photos), each Forbidden Fusion file (with its climb), and "everything
// else" (codename, settings, records, other modes).
async function saveGroups() {
  const all = await store.all();
  const groups = []; const used = new Set();
  const add = (id, label, detail, keys) => { const ks = keys.filter((k) => k in all); if (!ks.length) return; ks.forEach((k) => used.add(k)); groups.push({ id, label, detail, keys: ks }); };
  for (let n = 1; n <= 3; n++) {
    const L = all[`dynasty:slot${n}`];
    const t = L?.user ? L.teams?.[L.user.team] : null;
    add(`dy${n}`, `Dynasty slot ${n}`, t ? `${t.name} · ${L.user.coach} · season ${L.season}` : 'Saved league', [`dynasty:slot${n}`, `dynasty:photos:slot${n}`]);
  }
  for (let n = 1; n <= 5; n++) {
    const d = all[`fusion:slot${n}`];
    add(`ff${n}`, `Forbidden Fusion file ${n}`, d ? `${d.build?.name || 'Fighter'} · ${Math.round(d.lifetimeBounty || 0).toLocaleString()} Bounty` : 'Saved fighter', [`fusion:slot${n}`, `fusion:run:slot${n}`]);
  }
  const rest = Object.keys(all).filter((k) => !used.has(k));
  if (rest.length) groups.push({ id: 'rest', label: 'Everything else', detail: 'Codename, icon, settings, records and the other modes', keys: rest });
  return { all, groups };
}

async function backupSheet() {
  const { all, groups } = await saveGroups();
  const picked = new Set(groups.map((g) => g.id));
  const canShare = (() => { try { return !!navigator.canShare && navigator.canShare({ files: [new File(['{}'], 'x.json', { type: 'application/json' })] }); } catch { return false; } })();
  const go = async (how) => {
    const chosen = groups.filter((g) => picked.has(g.id));
    if (!chosen.length) { toast('Pick at least one save.'); return; }
    const data = {}; chosen.forEach((g) => g.keys.forEach((k) => { data[k] = all[k]; }));
    const partial = chosen.length < groups.length;
    const file = { app: 't7p-arcade', appVersion: APP_VERSION, exportedAt: new Date().toISOString(), partial, saves: chosen.map((g) => g.label), data };
    if (how === 'code') { s.close(); codeSheet(file); return; }
    const name = `t7p-arcade-${partial ? 'saves' : 'backup'}-${new Date().toISOString().slice(0, 10)}.json`;
    const text = JSON.stringify(file);
    if (how === 'share') {
      try {
        await navigator.share({ files: [new File([text], name, { type: 'application/json' })], title: 'T7P Arcade saves' });
        s.close(); return;
      } catch (e) { if (e && e.name === 'AbortError') return; toast('Sharing didn\'t work. Saving the file instead.'); }
    }
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = h('a', { href: url, download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    s.close();
    toast('Saved to your downloads. Move the file to the other device and tap Restore there.');
  };
  const list = h('ul', { class: 'save-pick' }, groups.map((g) => h('li', {}, h('label', { class: 'save-pick-row' },
    h('input', { type: 'checkbox', checked: true, onChange: (e) => { if (e.target.checked) picked.add(g.id); else picked.delete(g.id); } }),
    h('span', { class: 'save-pick-text' }, h('span', { class: 'heading' }, g.label), h('span', { class: 'caption muted' }, g.detail))))));
  const s = sheet({
    title: 'SEND OR BACK UP SAVES',
    content: h('div', { class: 'save-pick-wrap' },
      h('p', { class: 'body-text' }, 'Pick what to move. Get a code to type on your other device, or (no internet needed) send the file straight over or save it and move it with a cable.'),
      groups.length ? list : h('p', { class: 'body-text muted' }, 'Nothing is saved on this device yet.'),
      h('div', { class: 'btn-col' },
        h('button', { class: 'btn btn-primary', onClick: () => go('code') }, '🔑 Get a code'),
        h('p', { class: 'caption muted' }, `Easiest: a ${SC.CODE_LEN}-letter code you type on the other device. Needs the internet; works once, for ${SC.CODE_HOURS} hours.`),
        canShare ? h('button', { class: 'btn btn-secondary', onClick: () => go('share') }, 'Send to another device') : null,
        h('button', { class: 'btn btn-secondary', onClick: () => go('download') }, icon('download', 18), 'Save the file')),
      h('p', { class: 'caption muted' }, canShare ? 'Send opens your share menu: AirDrop on iPhone, Nearby Share or Quick Share on Android, or Bluetooth.' : 'On a PC: copy the file to a USB stick or your phone with a cable. On a phone, Send uses AirDrop or Nearby Share.')),
  });
}

function restoreButton() {
  const input = h('input', { type: 'file', accept: 'application/json,.json', hidden: true });
  input.addEventListener('change', async () => {
    const file = input.files && input.files[0];
    input.value = '';
    if (!file) return;
    let parsed;
    try {
      parsed = JSON.parse(await file.text());
    } catch {
      toast('That file is not a T7P Arcade backup.');
      return;
    }
    if (!parsed || parsed.app !== 't7p-arcade' || typeof parsed.data !== 'object') {
      toast('That file is not a T7P Arcade backup.');
      return;
    }
    await applyBackup(parsed);
  });
  return h('span', {}, input,
    h('button', { class: 'btn btn-secondary', onClick: () => input.click() }, 'Restore from backup'));
}

async function applyBackup(parsed) {
  const when = parsed.exportedAt ? new Date(parsed.exportedAt).toLocaleDateString() : 'an unknown date';
  const mode = await restoreChoice(parsed, when);
  if (!mode) return false;
  if (mode === 'replace') await store.replaceAll(parsed.data);
  else for (const [k, v] of Object.entries(parsed.data)) await store.set(k, v);
  await Promise.all([settings.load(), profile.load(), records.load()]);
  refresh();
  toast(mode === 'replace' ? 'Backup restored.' : 'Saves added to this device.');
  return true;
}

// v0.34.0: upload and show the code.
function codeSheet(file) {
  const body = h('div', { class: 'save-pick-wrap save-code-wrap' }, h('p', { class: 'body-text' }, 'Making your code…'));
  const s = sheet({ title: 'YOUR SAVE CODE', content: body });
  SC.makeCode(file).then(({ code, expires }) => {
    const pretty = `${code.slice(0, 3)} ${code.slice(3)}`;
    body.replaceChildren(
      h('p', { class: 'save-code', 'aria-label': `Code ${code.split('').join(' ')}` }, pretty),
      h('p', { class: 'body-text' }, `On your other device: open T7P Arcade, go to Settings, tap Enter a save code and type this. It works once, until ${expires.toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' })}.`),
      h('p', { class: 'caption muted' }, `Holds: ${file.saves.join(', ')}.`),
      h('div', { class: 'btn-col' },
        h('button', { class: 'btn btn-secondary', onClick: async () => { try { await navigator.clipboard.writeText(code); toast('Code copied.'); } catch { toast(`Your code is ${pretty}.`); } } }, 'Copy code'),
        h('button', { class: 'btn btn-primary', onClick: () => s.close() }, 'Done')));
  }).catch((e) => {
    body.replaceChildren(h('p', { class: 'body-text loss' }, SC.errorText(e)), h('div', { class: 'btn-col' }, h('button', { class: 'btn btn-secondary', onClick: () => s.close() }, 'Close')));
  });
}

// v0.34.0: type a code from another device.
function enterCodeSheet() {
  const input = h('input', { class: 'save-code-input', type: 'text', inputmode: 'text', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', maxlength: '8', placeholder: 'ABC 123', 'aria-label': 'Save code',
    onInput: () => { const c = SC.cleanCode(input.value); btn.disabled = !SC.looksLikeCode(c); msg.textContent = ''; },
    onKeydown: (e) => { if (e.key === 'Enter' && !btn.disabled) btn.click(); } });
  const msg = h('p', { class: 'caption loss', role: 'status' });
  const btn = h('button', { class: 'btn btn-primary', disabled: true, onClick: async () => {
    btn.disabled = true; btn.textContent = 'Getting your saves…';
    try {
      const parsed = await SC.takeCode(input.value);
      if (!parsed) { msg.textContent = 'That code didn\'t work. It may be mistyped, already used, or older than 24 hours.'; btn.textContent = 'Get my saves'; btn.disabled = false; return; }
      if (parsed.app !== 't7p-arcade' || typeof parsed.data !== 'object') { msg.textContent = 'That code isn\'t a T7P Arcade save.'; btn.textContent = 'Get my saves'; return; }
      s.close();
      const ok = await applyBackup(parsed);
      if (!ok) {
        // The code is used up once claimed, so park the saves under a new one.
        try { const { code } = await SC.makeCode(parsed); toast(`Not restored. Your saves are safe under a new code: ${code.slice(0, 3)} ${code.slice(3)}`, { duration: 12000 }); }
        catch { toast('Not restored.'); }
      }
    } catch (e) { msg.textContent = SC.errorText(e); btn.textContent = 'Get my saves'; btn.disabled = false; }
  } }, 'Get my saves');
  const s = sheet({ title: 'ENTER A SAVE CODE', content: h('div', { class: 'save-pick-wrap' },
    h('p', { class: 'body-text' }, 'On the device that has your saves: Settings, Send or back up saves, Get a code. Then type it here.'),
    input, msg, h('div', { class: 'btn-col' }, btn)) });
  setTimeout(() => input.focus(), 50);
}

// Add the saves in the file (keep the rest of this device), or replace everything.
async function restoreChoice(parsed, when) {
  const here = await store.all();
  const clash = Object.keys(parsed.data).filter((k) => /^(dynasty:slot|fusion:slot)/.test(k) && k in here);
  const names = (parsed.saves && parsed.saves.length) ? parsed.saves.join(', ') : 'everything in the backup';
  return new Promise((resolve) => {
    let done = false;
    const finish = (v) => { if (done) return; done = true; s.close(); resolve(v); };
    const s = sheet({
      title: 'RESTORE SAVES',
      onClose: () => { if (!done) { done = true; resolve(null); } },
      content: h('div', { class: 'save-pick-wrap' },
        h('p', { class: 'body-text' }, `File from ${when}: ${names}.`),
        clash.length ? h('p', { class: 'body-text loss' }, `This device already has ${clash.length === 1 ? 'a save' : 'saves'} in the same slot. Adding will overwrite ${clash.length === 1 ? 'it' : 'them'}.`) : null,
        h('div', { class: 'btn-col' },
          h('button', { class: 'btn btn-primary', onClick: () => finish('merge') }, 'Add to this device'),
          h('p', { class: 'caption muted' }, 'Keeps everything else on this device.'),
          h('button', { class: 'btn btn-danger', onClick: () => finish('replace') }, 'Replace everything'),
          h('p', { class: 'caption muted' }, 'Deletes what is on this device first. Use this to copy one device onto another exactly.'))),
    });
  });
}

async function eraseAll() {
  const ok = await confirmSheet({
    title: 'ERASE EVERYTHING?',
    message: 'This deletes your codename, icon, settings, records and every save on this device. It cannot be undone. Back up first if you might want them.',
    confirmLabel: 'Erase',
    danger: true,
  });
  if (!ok) return;
  await store.replaceAll({});
  await Promise.all([settings.load(), profile.load(), records.load()]);
  refresh();
  toast('Everything was erased.');
}

async function resetSettings() {
  await settings.update({ ...DEFAULT_SETTINGS });
  refresh();
  toast('Settings reset.');
}
