// Site header tools on every full-site page:
// - a home city picker ("From"), saved for the next visit, that every page prices trips from;
// - a mountain search: a type-ahead dropdown of every resort that opens its details page
//   with the visitor's current trip settings.
import { api, esc, locTag } from './common.js';

/** New York, flying from JFK or LaGuardia. Matches DEFAULT_ORIGIN in src/lib/week.ts. */
export const DEFAULT_HOME = 'JFK-LGA';

/** <option>s for a home picker: city groups first, then single airports. */
export function homeOptions(homes) {
  const opt = (h) => `<option value="${esc(h.iata)}">${esc(h.label)}</option>`;
  return `<optgroup label="Cities with several airports">${homes.filter((h) => h.group).map(opt).join('')}</optgroup>`
    + `<optgroup label="Single airport">${homes.filter((h) => !h.group).map(opt).join('')}</optgroup>`;
}

/** Show a home choice in the header picker without firing a change. */
export function setHeaderHome(code) {
  const sel = document.getElementById('home-city');
  if (sel) sel.value = code;
}

const TRIP_KEYS = ['origin', 'start', 'nights', 'group', 'pass', 'budget', 'priority', 'regions', 'nocar'];

/** Trip settings to carry over. The homepage sets window.tripQuery to read its search form. */
export function tripQuery() {
  const src = typeof window.tripQuery === 'function' ? window.tripQuery() : new URLSearchParams(location.search);
  const q = new URLSearchParams();
  for (const k of TRIP_KEYS) if (src.get(k)) q.set(k, src.get(k));
  if (!q.get('origin')) q.set('origin', localStorage.getItem('origin') || DEFAULT_HOME);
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

function mount() {
  const header = document.querySelector('header.site');
  if (!header || header.querySelector('.finder')) return;
  header.querySelector('.logo').insertAdjacentHTML('afterend', `
    <div class="finder">
      <label class="sr-only" for="finder-input">Find a mountain</label>
      <input id="finder-input" type="text" role="combobox" autocomplete="off" spellcheck="false"
        placeholder="Find a mountain" aria-autocomplete="list" aria-expanded="false" aria-controls="finder-list" />
      <button type="button" class="finder-toggle" tabindex="-1" aria-label="Show all mountains"></button>
      <ul id="finder-list" role="listbox" aria-label="Mountains" hidden></ul>
    </div>
    <label class="home-pick">From <select id="home-city" aria-label="Home city or airport"></select></label>`);
  mountHome(header.querySelector('#home-city'));
  accountLink(header);
  mountMenu(header);
  const box = header.querySelector('.finder');
  const input = box.querySelector('input');
  const list = box.querySelector('ul');
  let resorts = null;
  let shown = [];
  let active = -1;

  async function load() {
    if (resorts) return resorts;
    resorts = (await resortsData())?.resorts ?? [];
    return resorts;
  }

  function go(r) {
    location.href = `/resort?id=${encodeURIComponent(r.id)}&${tripQuery()}`;
  }

  function setActive(i) {
    active = i;
    list.querySelectorAll('li[role=option]').forEach((li, j) => li.setAttribute('aria-selected', String(j === i)));
    if (i >= 0) {
      const li = list.children[i];
      input.setAttribute('aria-activedescendant', li.id);
      li.scrollIntoView({ block: 'nearest' });
    } else input.removeAttribute('aria-activedescendant');
  }

  async function open() {
    await load();
    shown = match(resorts, input.value);
    list.innerHTML = shown.length
      ? shown.map((r, i) => `<li role="option" id="finder-${esc(r.id)}" aria-selected="false" data-i="${i}"><span class="finder-name">${esc(r.name)}</span>${locTag(r)}</li>`).join('')
      : `<li class="finder-none">${resorts.length ? 'No mountain matches' : 'Could not load the mountains'}</li>`;
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    setActive(input.value.trim() && shown.length ? 0 : -1);
  }

  function close() {
    list.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    setActive(-1);
  }

  input.addEventListener('focus', open);
  input.addEventListener('input', open);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (list.hidden) return open();
      if (!shown.length) return;
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setActive((active + step + shown.length) % shown.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const r = shown[active] ?? (input.value.trim() ? shown[0] : null);
      if (r) go(r);
    } else if (e.key === 'Escape') {
      if (!list.hidden) close();
      else input.value = '';
    }
  });
  // mousedown, not click, so the choice lands before the input loses focus.
  list.addEventListener('mousedown', (e) => {
    const li = e.target.closest('li[role=option]');
    e.preventDefault();
    if (li) go(shown[Number(li.dataset.i)]);
  });
  box.querySelector('.finder-toggle').addEventListener('mousedown', (e) => {
    e.preventDefault();
    if (list.hidden) { input.focus(); open(); } else close();
  });
  input.addEventListener('blur', close);
  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && !/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName)) {
      e.preventDefault();
      input.focus();
    }
  });
}

/** "My mountains" link to the account area, on every page with the header tools. */
function accountLink(header) {
  const nav = header.querySelector('nav');
  if (!nav || nav.querySelector('a[href="/account"]')) return;
  const a = document.createElement('a');
  a.href = '/account';
  a.textContent = 'My mountains';
  if (location.pathname.replace(/\.html$/, '') === '/account') a.setAttribute('aria-current', 'page');
  const cta = nav.querySelector('a.cta');
  if (cta) cta.before(a); else nav.append(a);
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
  document.addEventListener('click', (e) => { if (!header.contains(e.target) || nav.contains(e.target)) set(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') set(false); });
  nav.before(btn);
}

let dataPromise = null;
const resortsData = () => (dataPromise ??= api('/api/resorts').catch(() => null));

/**
 * The header's home picker. A change is saved and announced as a cancelable 'homechange' event on
 * window; a page that updates itself in place calls preventDefault(). Otherwise, pages whose URL
 * carries trip settings (or the resort page) reload with the new home.
 */
async function mountHome(sel) {
  const d = await resortsData();
  if (!d?.homes) { sel.closest('label').remove(); return; }
  sel.innerHTML = homeOptions(d.homes);
  sel.value = new URLSearchParams(location.search).get('origin') || localStorage.getItem('origin') || d.defaultHome;
  if (!sel.value) sel.value = d.defaultHome;
  sel.addEventListener('change', () => {
    localStorage.setItem('origin', sel.value);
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
