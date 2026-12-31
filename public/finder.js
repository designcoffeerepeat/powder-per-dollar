// Site header tools on every full-site page:
// - "All mountains" opens a dropdown with a type-ahead search of every resort (opens its details
//   page with the visitor's current trip settings) and a link to the full list;
// - "My mountains" opens a dropdown with the first few saved mountains and a link to the full page;
// - a settings (gear) panel with the home airport, home address, trip dates, currency and units, saved for the
//   next visit. Every page prices trips from the home airport and dates.
import { api, esc, locTag, currency, tempUnit, CURRENCY_KEY, CURRENCY_OPTIONS, TEMP_KEY, TEMP_OPTIONS } from './common.js';
import { ADDRESS_KEY, ADDRESS_MAX, refreshDirections, savedAddress } from './directions.js';
import { saveSetting, signOut, syncSettings } from './settings.js';

/** New York, flying from JFK or LaGuardia. Matches DEFAULT_ORIGIN in src/lib/week.ts. */
export const DEFAULT_HOME = 'JFK-LGA';
/** Default trip length; matches DEFAULT_NIGHTS in src/lib/params.ts. */
export const DEFAULT_NIGHTS = 5;

/** <option>s for a home picker: city groups first, then single airports. */
export function homeOptions(homes) {
  const opt = (h) => `<option value="${esc(h.iata)}">${esc(h.label)}</option>`;
  return `<optgroup label="Cities with several airports">${homes.filter((h) => h.group).map(opt).join('')}</optgroup>`
    + `<optgroup label="Single airport">${homes.filter((h) => !h.group).map(opt).join('')}</optgroup>`;
}

/** Show a home choice in the header settings without firing a change. */
export function setHeaderHome(code) {
  const sel = document.getElementById('home-city');
  if (sel) sel.value = code;
}

/** Save the home airport for every page. */
export function saveHome(code) {
  saveSetting('origin', code);
}

// ---- Trip dates ----
const START_KEY = 'trip-start';
const NIGHTS_KEY = 'trip-nights';
const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: saveSetting,
};
export const todayIso = () => new Date().toISOString().slice(0, 10);
export function addDays(iso, n) {
  return new Date(Date.parse(iso + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
}
/** Default arrival: the Sunday nearest to two weeks out (11 to 17 days ahead). Matches src/lib/params.ts. */
export function defaultStart(today = todayIso()) {
  const target = addDays(today, 14);
  const dow = new Date(target + 'T00:00:00Z').getUTCDay(); // 0 Sun
  return addDays(target, dow <= 3 ? -dow : 7 - dow);
}
const validStart = (s, today = todayIso()) => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && s > today && s <= addDays(today, 180);
const validNights = (n) => Number.isInteger(Number(n)) && Number(n) >= 1 && Number(n) <= 10;

/** Trip dates saved from the header settings or the last search. A start date that has passed is dropped. */
export function savedTrip() {
  const start = store.get(START_KEY);
  const nights = store.get(NIGHTS_KEY);
  return { start: validStart(start) ? start : null, nights: validNights(nights) ? Number(nights) : null };
}
/** Save trip dates (from a search) and show them in the header without firing a change. */
export function saveTrip(start, nights) {
  if (validStart(start)) store.set(START_KEY, start);
  if (validNights(nights)) store.set(NIGHTS_KEY, String(nights));
  const s = document.getElementById('trip-start');
  const n = document.getElementById('trip-nights');
  if (s && validStart(start)) s.value = start;
  if (n && validNights(nights)) n.value = String(nights);
  showTripEnd();
}

/** "Flights not needed" from the last search or trip card: '1' or nothing. */
const NOFLIGHT_KEY = 'trip-noflight';
export const savedNoFlight = () => store.get(NOFLIGHT_KEY) === '1';
export function saveNoFlight(on) {
  store.set(NOFLIGHT_KEY, on ? '1' : '0');
}

/** "I have my own skis or board" from the last search or trip card. */
const OWNGEAR_KEY = 'trip-owngear';
export const savedOwnGear = () => store.get(OWNGEAR_KEY) === '1';
export function saveOwnGear(on) {
  store.set(OWNGEAR_KEY, on ? '1' : '0');
}

/** Group size from the last trip card change or search, 1 to 8; null if never set. */
const GROUP_KEY = 'trip-group';
export function savedGroup() {
  const n = Number(store.get(GROUP_KEY));
  return Number.isInteger(n) && n >= 1 && n <= 8 ? n : null;
}
export function saveGroup(n) {
  if (Number.isInteger(n) && n >= 1 && n <= 8) store.set(GROUP_KEY, String(n));
}

// ---- Ski passes, currency and units: one set of controls in the header settings and on My mountains ----
export const PASS_OPTIONS = { epic: 'Epic', ikon: 'Ikon', indy: 'Indy', mountain_collective: 'Mountain Collective' };
const PASSES_KEY = 'ppd-passes';
/** Passes saved in settings, e.g. ['ikon', 'epic']; [] for no pass; null if never set. */
export function savedPasses() {
  const v = store.get(PASSES_KEY);
  if (v == null) return null;
  return v.split(',').filter((p) => p in PASS_OPTIONS);
}
/** Save passes (from settings or a search) and tick them in every pass picker on the page. */
export function savePasses(list) {
  const clean = [...new Set(list)].filter((p) => p in PASS_OPTIONS);
  store.set(PASSES_KEY, clean.join(','));
  document.querySelectorAll('input[data-pref=pass]').forEach((el) => { el.checked = clean.includes(el.value); });
  return clean;
}

/** Pass, currency and units controls. `id` keeps each copy's inputs separate on the page. */
export function prefsHtml(id) {
  const passes = savedPasses() ?? [];
  const opts = (type, pref, opts, on) => Object.entries(opts).map(([k, v]) =>
    `<label><input type="${type}" autocomplete="off" name="${id}-${pref}" data-pref="${pref}" value="${k}"${on(k) ? ' checked' : ''} /><span>${esc(v)}</span></label>`).join('');
  return `<fieldset class="seg"><legend>Ski passes you have</legend>${opts('checkbox', 'pass', PASS_OPTIONS, (k) => passes.includes(k))}
      <p class="set-note">Pick any you hold. Searches show resorts on those passes, with lift tickets left out of the price.</p></fieldset>
    <fieldset class="seg"><legend>Currency</legend>${opts('radio', 'currency', CURRENCY_OPTIONS, (k) => k === currency())}</fieldset>
    <fieldset class="seg"><legend>Units</legend>${opts('radio', 'temp', TEMP_OPTIONS, (k) => k === tempUnit())}</fieldset>`;
}

/** Wires a prefsHtml() block. Currency and units reload the page. A pass change is announced as a
 * cancelable 'passchange' event; otherwise pages showing a priced trip reload with the new passes. */
export function wirePrefs(root) {
  root.querySelectorAll('input[data-pref=pass]').forEach((el) => el.addEventListener('change', () => {
    const list = savePasses([...root.querySelectorAll('input[data-pref=pass]:checked')].map((x) => x.value));
    if (!window.dispatchEvent(new CustomEvent('passchange', { detail: list, cancelable: true }))) return;
    const q = new URLSearchParams(location.search);
    if (q.has('pass') || q.has('origin') || location.pathname.startsWith('/resort')) {
      if (list.length) q.set('pass', list.join(',')); else q.set('pass', 'none');
      location.search = q.toString();
    }
  }));
  for (const [pref, key] of [['currency', CURRENCY_KEY], ['temp', TEMP_KEY]]) {
    root.querySelectorAll(`input[data-pref=${pref}]`).forEach((el) => el.addEventListener('change', () => {
      store.set(key, el.value);
      location.reload();
    }));
  }
}

// ---- Home address: only for Google Maps directions. Kept out of TRIP_KEYS on purpose, so it never
// ends up in a page address or a shared link. ----
export function addressHtml(id) {
  return `<label class="set-field">Home address (optional)
      <input type="text" id="${id}-address" data-pref="address" value="${esc(savedAddress())}" maxlength="${ADDRESS_MAX}" placeholder="Street, city, state" autocomplete="off" spellcheck="false" aria-describedby="${id}-address-note" />
      <span class="set-note" id="${id}-address-note" role="status">Only used for Google Maps directions to each mountain.</span></label>`;
}
/** Saves a changed address, shows it in every copy of the field and updates the links on the page. */
export function wireAddress(root) {
  const input = root.querySelector('input[data-pref=address]');
  input.addEventListener('change', () => {
    const v = input.value.replace(/\s+/g, ' ').trim();
    store.set(ADDRESS_KEY, v);
    document.querySelectorAll('input[data-pref=address]').forEach((el) => { el.value = v; });
    root.querySelector('.set-field [role=status]').textContent = v ? 'Saved. Directions now start here.' : 'Home address removed.';
    refreshDirections();
  });
}

const TRIP_KEYS = ['origin', 'start', 'nights', 'group', 'pass', 'budget', 'priority', 'regions', 'nocar', 'noflight', 'owngear'];

/** Trip settings to carry over. The homepage sets window.tripQuery to read its search form;
 * anything missing comes from the header settings. Saved passes always win over the page address:
 * they are the ones this person has. */
export function tripQuery() {
  const src = typeof window.tripQuery === 'function' ? window.tripQuery() : new URLSearchParams(location.search);
  const q = new URLSearchParams();
  for (const k of TRIP_KEYS) if (src.get(k)) q.set(k, src.get(k));
  if (!q.get('origin')) q.set('origin', store.get('origin') || DEFAULT_HOME);
  const trip = savedTrip();
  if (!q.get('start') && trip.start) q.set('start', trip.start);
  if (!q.get('nights') && trip.nights) q.set('nights', String(trip.nights));
  const passes = savedPasses();
  if (passes) q.set('pass', passes.length ? passes.join(',') : 'none');
  if (!q.get('group') && savedGroup()) q.set('group', String(savedGroup()));
  if (!q.has('noflight') && savedNoFlight()) q.set('noflight', '1');
  if (!q.has('owngear') && savedOwnGear()) q.set('owngear', '1');
  return q;
}

const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Resorts matching the text, best first: name starts with it, a word in the name,
 * then a word in the town, state or region, then anywhere. */
function match(resorts, text) {
  const t = norm(text.trim());
  if (!t) return resorts;
  const scored = [];
  for (const r of resorts) {
    const name = norm(r.name);
    const rest = norm(`${r.town} ${r.state} ${r.regionLabel}`);
    let s = -1;
    if (name.startsWith(t)) s = 0;
    else if (name.split(/[\s-]+/).some((w) => w.startsWith(t))) s = 1;
    else if (rest.split(/[\s,]+/).some((w) => w.startsWith(t))) s = 2;
    else if (name.includes(t) || rest.includes(t)) s = 3;
    if (s >= 0) scored.push([s, r]);
  }
  return scored.sort((a, b) => a[0] - b[0]).map(([, r]) => r);
}

const GEAR = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>';

/** A button that shows and hides a panel, closing on an outside click or Escape. */
function disclosure(wrap, btn, panel, { onOpen, onClose } = {}) {
  const set = (open) => {
    if (open === !panel.hidden) return;
    panel.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
    wrap.classList.toggle('open', open);
    (open ? onOpen : onClose)?.();
  };
  btn.addEventListener('click', () => set(panel.hidden)); // the click reaches document, so other open panels close
  document.addEventListener('click', (e) => { if (!panel.hidden && !wrap.contains(e.target)) set(false); });
  wrap.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !panel.hidden) { e.stopPropagation(); set(false); btn.focus(); }
  });
  return set;
}

/** Lets keyboard users jump past the header. */
function mountSkip(header) {
  const main = document.querySelector('main');
  if (!main) return;
  main.id ||= 'main';
  const a = document.createElement('a');
  a.className = 'skip-link';
  a.href = `#${main.id}`;
  a.textContent = 'Skip to content';
  a.addEventListener('click', (e) => { e.preventDefault(); main.tabIndex = -1; main.focus(); });
  header.before(a);
}

function mount() {
  const header = document.querySelector('header.site');
  const nav = header?.querySelector('nav');
  if (!header || !nav || header.querySelector('.finder')) return;
  mountSkip(header);
  mountMountains(nav);
  mountMine(nav);
  mountMenu(header);
  mountSettings(header);
}

/** "All mountains" becomes a dropdown: search every resort, or open the full list. */
function mountMountains(nav) {
  const link = nav.querySelector('a[href="/mountains"]');
  const current = link?.getAttribute('aria-current') === 'page';
  const drop = document.createElement('div');
  drop.className = 'nav-drop';
  drop.innerHTML = `
    <button type="button" class="nav-drop-btn${current ? ' current' : ''}" aria-expanded="false" aria-controls="mtn-drop">All mountains</button>
    <div class="nav-drop-panel" id="mtn-drop" hidden>
      <div class="finder">
        <label class="sr-only" for="finder-input">Find a mountain</label>
        <input id="finder-input" type="text" role="combobox" autocomplete="off" spellcheck="false"
          placeholder="Find a mountain" aria-autocomplete="list" aria-expanded="true" aria-controls="finder-list" />
        <ul id="finder-list" role="listbox" aria-label="Mountains"></ul>
      </div>
      <a class="see-all" href="/mountains"${current ? ' aria-current="page"' : ''}>See every mountain with today's conditions</a>
    </div>`;
  if (link) link.replaceWith(drop); else nav.prepend(drop);

  const btn = drop.querySelector('.nav-drop-btn');
  const panel = drop.querySelector('.nav-drop-panel');
  const input = drop.querySelector('input');
  const list = drop.querySelector('ul');
  let resorts = null;
  let shown = [];
  let active = -1;

  const go = (r) => { location.href = `/resort?id=${encodeURIComponent(r.id)}&${tripQuery()}`; };

  function setActive(i) {
    active = i;
    list.querySelectorAll('li[role=option]').forEach((li, j) => li.setAttribute('aria-selected', String(j === i)));
    if (i >= 0) {
      const li = list.children[i];
      input.setAttribute('aria-activedescendant', li.id);
      li.scrollIntoView({ block: 'nearest' });
    } else input.removeAttribute('aria-activedescendant');
  }

  async function render() {
    if (!resorts) {
      list.innerHTML = '<li class="finder-none">Loading mountains...</li>';
      resorts = (await resortsData())?.resorts ?? [];
    }
    shown = match(resorts, input.value);
    list.innerHTML = shown.length
      ? shown.map((r, i) => `<li role="option" id="finder-${esc(r.id)}" aria-selected="false" data-i="${i}"><span class="finder-name">${esc(r.name)}</span>${locTag(r, { link: false })}</li>`).join('')
      : `<li class="finder-none">${resorts.length ? 'No mountain matches' : 'Could not load the mountains'}</li>`;
    setActive(input.value.trim() && shown.length ? 0 : -1);
  }

  const setOpen = disclosure(drop, btn, panel, {
    onOpen: () => { render(); input.focus({ preventScroll: true }); },
    onClose: () => { input.value = ''; setActive(-1); },
  });

  input.addEventListener('input', render);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!shown.length) return;
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setActive((active + step + shown.length) % shown.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const r = shown[active] ?? (input.value.trim() ? shown[0] : null);
      if (r) go(r);
    }
  });
  list.addEventListener('click', (e) => {
    const li = e.target.closest('li[role=option]');
    if (li) go(shown[Number(li.dataset.i)]);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && !/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName)) {
      e.preventDefault();
      document.querySelector('header.site')?.classList.add('nav-open');
      setOpen(true);
    }
  });
}

/** How many saved mountains the "My mountains" dropdown lists. */
const MINE_MAX = 9;

/** "My mountains" dropdown: the first saved mountains, in the order set on /account, and a link to all of them. */
function mountMine(nav) {
  if (nav.querySelector('.nav-mine')) return;
  const current = location.pathname.replace(/\.html$/, '') === '/account';
  const drop = document.createElement('div');
  drop.className = 'nav-drop nav-mine';
  drop.innerHTML = `
    <button type="button" class="nav-drop-btn${current ? ' current' : ''}" aria-expanded="false" aria-controls="mine-drop">My mountains</button>
    <div class="nav-drop-panel" id="mine-drop" hidden><p class="mine-note">Loading your mountains...</p></div>`;
  const cta = nav.querySelector('a.cta');
  if (cta) cta.before(drop); else nav.append(drop);
  const panel = drop.querySelector('.nav-drop-panel');

  disclosure(drop, drop.querySelector('.nav-drop-btn'), panel, { onOpen: () => renderMine(panel, { current }) });
}

/** Fill a panel with the saved mountains, on every open, so ones saved, removed or moved on this page show up. `links` adds account settings and Sign out under them. */
async function renderMine(panel, { current = false, links = false } = {}) {
  const seeAll = (text) => `<a class="see-all" href="/account"${current ? ' aria-current="page"' : ''}>${text}</a>`;
  try {
    const [{ account }, data] = await Promise.all([api('/api/account'), resortsData()]);
    if (!account) {
      panel.innerHTML = `<p class="mine-note">Log in to see your saved mountains here.</p>
        <div class="mine-auth"><a href="/account">Log in</a><a href="/account?mode=signup">Create an account</a></div>`;
      return;
    }
    const foot = links ? `<div class="mine-acct"><p class="mine-note">Signed in as <b>${esc(account.username)}</b></p>
        <div class="mine-auth"><a href="/account#account">Account settings</a><button type="button" class="linkbtn" data-sign-out>Sign out</button></div></div>` : '';
    if (!account.favorites.length) {
      panel.innerHTML = `<p class="mine-note">No saved mountains yet. Press Save on any mountain's page to add it here.</p>${seeAll('Add mountains')}${foot}`;
      return;
    }
    if (!data) throw new Error('No mountain list');
    const byId = new Map(data.resorts.map((r) => [r.id, r]));
    const saved = account.favorites.map((id) => byId.get(id)).filter(Boolean);
    const trip = esc(tripQuery());
    panel.innerHTML = `<ul class="mine-list">${saved.slice(0, MINE_MAX).map((r) =>
      `<li><a href="/resort?id=${encodeURIComponent(r.id)}&amp;${trip}"><span class="finder-name">${esc(r.name)}</span>${locTag(r, { link: false })}</a></li>`).join('')}</ul>
      ${seeAll(saved.length > MINE_MAX ? `View all ${saved.length} of my mountains` : 'View more in My mountains')}${foot}`;
  } catch {
    panel.innerHTML = `<p class="mine-note">Could not load your mountains.</p>${seeAll('Open My mountains')}`;
  }
}

const PERSON = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>';

/** The account button in the section nav (sectionnav.js): saved mountains and account links. `close` shuts its panel. */
export function accountMenu() {
  const wrap = document.createElement('div');
  wrap.className = 'sn-account';
  wrap.innerHTML = `
    <button type="button" class="settings-btn" aria-expanded="false" aria-controls="acct-drop" aria-label="Account and my mountains" title="Account">${PERSON}</button>
    <div class="nav-drop-panel" id="acct-drop" hidden><p class="mine-note">Loading your account...</p></div>`;
  const panel = wrap.querySelector('.nav-drop-panel');
  const setOpen = disclosure(wrap, wrap.querySelector('button'), panel, { onOpen: () => renderMine(panel, { links: true }) });
  panel.addEventListener('click', async (e) => {
    const out = e.target.closest('[data-sign-out]');
    if (!out) return;
    out.disabled = true;
    await signOut();
    location.reload();
  });
  return { el: wrap, close: () => setOpen(false) };
}

/** Small screens fold the nav links into a menu button; on wide screens they show in the header row. */
function mountMenu(header) {
  const nav = header.querySelector('nav');
  if (!nav) return;
  nav.id ||= 'site-nav';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'menu-toggle';
  btn.setAttribute('aria-controls', nav.id);
  btn.setAttribute('aria-expanded', 'false');
  btn.innerHTML = '<span class="sr-only">Menu</span><span class="bars" aria-hidden="true"></span>';
  const set = (open) => { header.classList.toggle('nav-open', open); btn.setAttribute('aria-expanded', String(open)); };
  btn.addEventListener('click', (e) => { e.stopPropagation(); set(!header.classList.contains('nav-open')); });
  document.addEventListener('click', (e) => { if (!header.contains(e.target) || (nav.contains(e.target) && e.target.closest('a'))) set(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !nav.contains(document.activeElement)) set(false); });
  nav.after(btn);
}

/** Leaves-on date under the trip dates, e.g. "Back Fri, Jan 8". */
function showTripEnd() {
  const s = document.getElementById('trip-start');
  const n = document.getElementById('trip-nights');
  const out = document.getElementById('trip-end');
  if (!s || !n || !out) return;
  out.textContent = validStart(s.value) && validNights(n.value)
    ? `Leaving ${new Date(addDays(s.value, Number(n.value)) + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' })}`
    : 'Pick an arrival date from tomorrow up to 6 months out, for 1 to 10 nights.';
}

/** The gear button and its panel: home airport, home address, trip dates, ski passes, currency and units. */
function mountSettings(header) {
  const today = todayIso();
  const trip = savedTrip();
  const url = new URLSearchParams(location.search);
  const start = validStart(url.get('start')) ? url.get('start') : trip.start || defaultStart(today);
  const nights = validNights(url.get('nights')) ? url.get('nights') : trip.nights || DEFAULT_NIGHTS;
  const wrap = document.createElement('div');
  wrap.className = 'settings';
  wrap.innerHTML = `
    <button type="button" class="settings-btn" aria-expanded="false" aria-controls="settings-panel" aria-label="Settings: home airport, home address, trip dates, ski passes, currency and units" title="Settings">${GEAR}</button>
    <div class="settings-panel" id="settings-panel" role="group" aria-label="Settings" hidden>
      <label class="set-field" id="home-pick">Home airport<select id="home-city"></select></label>
      ${addressHtml('set')}
      <fieldset class="set-dates">
        <legend>Trip dates</legend>
        <label>Arrive<input type="date" id="trip-start" value="${esc(start)}" min="${addDays(today, 1)}" max="${addDays(today, 180)}" /></label>
        <label>Nights<input type="number" id="trip-nights" value="${esc(nights)}" min="1" max="10" inputmode="numeric" /></label>
        <p class="set-note" id="trip-end" aria-live="polite"></p>
      </fieldset>
      ${prefsHtml('set')}
      <p class="set-note"><span id="set-where">Saved on this device</span> and used for prices and forecasts across the site.</p>
      <div class="set-account" id="set-account" hidden></div>
    </div>`;
  header.append(wrap);
  const setOpen = disclosure(wrap, wrap.querySelector('.settings-btn'), wrap.querySelector('.settings-panel'));
  // "Add your home address" buttons in the page open the panel at that field.
  document.addEventListener('click', (e) => {
    if (!e.target.closest?.('.add-address')) return;
    e.stopPropagation(); // or the click would count as one outside the panel and close it
    setOpen(true);
    wrap.querySelector('#set-address').focus();
  }, true);
  showTripEnd();
  mountHome(wrap.querySelector('#home-city'));

  const s = wrap.querySelector('#trip-start');
  const n = wrap.querySelector('#trip-nights');
  const changeDates = () => {
    showTripEnd();
    if (!validStart(s.value) || !validNights(n.value)) return;
    store.set(START_KEY, s.value);
    store.set(NIGHTS_KEY, String(Number(n.value)));
    const detail = { start: s.value, nights: Number(n.value) };
    if (!window.dispatchEvent(new CustomEvent('tripchange', { detail, cancelable: true }))) return;
    const q = new URLSearchParams(location.search);
    if (q.has('start') || q.has('origin') || location.pathname.startsWith('/resort')) {
      q.set('start', detail.start);
      q.set('nights', String(detail.nights));
      location.search = q.toString();
    }
  };
  s.addEventListener('change', changeDates);
  n.addEventListener('change', changeDates);
  n.addEventListener('input', showTripEnd);

  wireAddress(wrap.querySelector('.settings-panel'));
  wirePrefs(wrap.querySelector('.settings-panel'));
  mountAccount(wrap.querySelector('#set-account'));
}

/** Account links at the bottom of the settings panel: account settings and Sign out, or Log in. */
async function mountAccount(box) {
  let acct = null;
  try {
    const { account, changed } = await syncSettings();
    if (changed) return location.reload(); // settings from another device: draw the page with them
    acct = account;
  } catch { return; }
  if (acct) document.getElementById('set-where').textContent = 'Saved to your account';
  box.innerHTML = acct
    ? `<p class="set-note">Signed in as <b>${esc(acct.username)}</b></p>
       <div class="set-links"><a href="/account#account">Account settings</a><button type="button" class="linkbtn" id="sign-out">Sign out</button></div>`
    : `<div class="set-links"><a href="/account">Log in</a><a href="/account?mode=signup">Create an account</a></div>`;
  box.hidden = false;
  box.querySelector('#sign-out')?.addEventListener('click', async (e) => {
    e.currentTarget.disabled = true;
    await signOut();
    if (location.pathname.replace(/\.html$/, '') === '/account') location.replace('/account');
    else location.reload();
  });
}

let dataPromise = null;
export const resortsData = () => (dataPromise ??= api('/api/resorts').catch(() => null));

/**
 * The settings panel's home picker. A change is saved and announced as a cancelable 'homechange' event on
 * window; a page that updates itself in place calls preventDefault(). Otherwise, pages whose URL
 * carries trip settings (or the resort page) reload with the new home.
 */
async function mountHome(sel) {
  const d = await resortsData();
  if (!d?.homes) { sel.closest('label').remove(); return; }
  sel.innerHTML = homeOptions(d.homes);
  sel.value = new URLSearchParams(location.search).get('origin') || store.get('origin') || d.defaultHome;
  if (!sel.value) sel.value = d.defaultHome;
  sel.addEventListener('change', () => {
    saveHome(sel.value);
    const ev = new CustomEvent('homechange', { detail: sel.value, cancelable: true });
    if (!window.dispatchEvent(ev)) return;
    const q = new URLSearchParams(location.search);
    if (q.has('origin') || location.pathname.startsWith('/resort')) {
      q.set('origin', sel.value);
      location.search = q.toString();
    }
  });
}

mount();

// The floating trip settings bar, on pages that price or link trips: search results, resorts,
// All mountains and area pages.
if (/^\/(index(\.html)?|resort(\.html)?|mountains(\.html)?)?$/.test(location.pathname)) import('./tripbar.js');
