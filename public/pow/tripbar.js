// Floating trip settings: once the visitor scrolls past the top of a trip page (search results,
// a resort, All mountains or an area page), a small bar sticks to the bottom of the screen with the
// current trip (home, dates, nights, people). It opens a panel (a bottom sheet on phones) to change
// the home airport, dates, nights, people, passes, flights and gear without scrolling back up.
//
// Pressing Update trip saves the settings like the header settings do, then fires a cancelable
// 'tripsettings' event on window with { origin, start, nights, group, pass, noflight, owngear }.
// Pages that update in place call preventDefault(); otherwise a page whose link carries trip
// settings (or a resort page) reloads with the new ones.
import { esc } from './common.js';
import {
  DEFAULT_NIGHTS, PASS_OPTIONS, addDays, defaultStart, homeOptions, resortsData, saveGroup, saveNoFlight,
  saveOwnGear, savePasses, saveTrip, setHeaderHome, todayIso, tripQuery,
} from './finder.js';

const SHOW_AFTER = 360; // px scrolled before the bar appears
const MIN_NIGHTS = 1, MAX_NIGHTS = 10, MIN_GROUP = 1, MAX_GROUP = 8;

const shortDate = (iso) => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const longDate = (iso) => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

/** The trip the page is showing now, with defaults filled in. */
function current() {
  const q = tripQuery();
  const today = todayIso();
  const start = q.get('start') && q.get('start') > today ? q.get('start') : defaultStart(today);
  const pass = (q.get('pass') || '').split(',').filter((p) => p in PASS_OPTIONS);
  return {
    origin: q.get('origin'),
    start,
    nights: clamp(Number(q.get('nights')) || DEFAULT_NIGHTS, MIN_NIGHTS, MAX_NIGHTS),
    group: clamp(Number(q.get('group')) || 1, MIN_GROUP, MAX_GROUP),
    pass,
    noflight: q.get('noflight') === '1',
    owngear: q.get('owngear') === '1',
  };
}

let homes = [];
const homeName = (code) => homes.find((h) => h.iata === code)?.name || code;

function summaryHtml(t) {
  const people = `${t.group} ${t.group === 1 ? 'person' : 'people'}`;
  const nights = `${t.nights} night${t.nights === 1 ? '' : 's'}`;
  // Two groups so a phone shows them as two tidy lines.
  return `<span class="tb-line"><span>From <b>${esc(homeName(t.origin))}</b></span><span>${esc(people)}</span></span>`
    + `<span class="tb-line"><span>${esc(shortDate(t.start))} to ${esc(shortDate(addDays(t.start, t.nights)))}</span><span>${esc(nights)}</span></span>`;
}

const stepper = (name, label, value, min, max) => `
  <div class="tb-field tb-step">
    <label for="tb-${name}">${label}</label>
    <div class="stepper">
      <button type="button" data-step="-1" data-for="${name}" aria-label="Fewer ${label.toLowerCase()}">&minus;</button>
      <input type="number" id="tb-${name}" name="${name}" value="${value}" min="${min}" max="${max}" inputmode="numeric" required />
      <button type="button" data-step="1" data-for="${name}" aria-label="More ${label.toLowerCase()}">+</button>
    </div>
  </div>`;

function panelHtml(t) {
  const today = todayIso();
  const passes = Object.entries(PASS_OPTIONS).map(([k, v]) =>
    `<label><input type="checkbox" name="pass" value="${k}"${t.pass.includes(k) ? ' checked' : ''} /><span>${esc(v)}</span></label>`).join('');
  return `
    <div class="tb-head"><h2 id="tb-title">Trip settings</h2><button type="button" class="tb-close" aria-label="Close trip settings">&times;</button></div>
    <div class="tb-field tb-home"><label for="tb-origin">Home airport</label><select id="tb-origin" name="origin">${homes.length ? homeOptions(homes) : `<option value="${esc(t.origin)}">${esc(t.origin)}</option>`}</select></div>
    <div class="tb-field tb-start"><label for="tb-start">Arrive</label><input type="date" id="tb-start" name="start" value="${esc(t.start)}" min="${addDays(today, 1)}" max="${addDays(today, 180)}" required /></div>
    ${stepper('nights', 'Nights', t.nights, MIN_NIGHTS, MAX_NIGHTS)}
    ${stepper('group', 'People', t.group, MIN_GROUP, MAX_GROUP)}
    <p class="tb-note tb-leave" aria-live="polite"></p>
    <fieldset class="seg tb-passes"><legend>Ski passes you have</legend>${passes}</fieldset>
    <div class="tb-checks">
      <label><input type="checkbox" name="noflight" value="1"${t.noflight ? ' checked' : ''} /> Flights not needed</label>
      <label><input type="checkbox" name="owngear" value="1"${t.owngear ? ' checked' : ''} /> I have my own skis or board</label>
    </div>
    <div class="tb-actions"><button type="submit" class="tb-apply">Update trip</button></div>`;
}

/** Where the page keeps its own full trip form; the bar stays out of the way while it is on screen. */
const ownForms = () => [...document.querySelectorAll('form#search, details.trip-form[open]')];
const onScreen = (el) => {
  const r = el.getBoundingClientRect();
  return r.bottom > 120 && r.top < innerHeight - 120; // more than a sliver of it shows
};

function mount() {
  const wrap = document.createElement('div');
  wrap.className = 'tripbar';
  wrap.hidden = true;
  wrap.innerHTML = `
    <div class="tb-backdrop" hidden></div>
    <form class="tb-panel" id="tb-panel" role="dialog" aria-modal="false" aria-labelledby="tb-title" novalidate hidden></form>
    <button type="button" class="tb-bar" aria-expanded="false" aria-controls="tb-panel">
      <span class="tb-sum"></span><span class="tb-edit">Edit trip</span>
    </button>`;
  document.body.append(wrap);
  document.body.classList.add('tripbar-page'); // room under the footer for the bar
  const bar = wrap.querySelector('.tb-bar');
  const sum = wrap.querySelector('.tb-sum');
  const panel = wrap.querySelector('.tb-panel');
  const backdrop = wrap.querySelector('.tb-backdrop');

  const refresh = () => {
    const t = current();
    sum.innerHTML = summaryHtml(t);
    bar.setAttribute('aria-label', `Edit trip: ${[...sum.querySelectorAll('.tb-line > span')].map((x) => x.textContent).join(', ')}`);
  };

  const isOpen = () => !panel.hidden;
  const leaveNote = () => {
    const f = panel.elements;
    const s = f.start.value, n = Number(f.nights.value);
    panel.querySelector('.tb-leave').textContent = s && n >= MIN_NIGHTS && n <= MAX_NIGHTS
      ? `${longDate(s)} to ${longDate(addDays(s, n))}`
      : 'Pick an arrival date from tomorrow up to 6 months out, for 1 to 10 nights.';
  };
  const setOpen = (open) => {
    if (open === isOpen()) return;
    if (open) {
      const t = current();
      panel.innerHTML = panelHtml(t);
      panel.elements.origin.value = t.origin;
      leaveNote();
    }
    panel.hidden = !open;
    backdrop.hidden = !open;
    wrap.classList.toggle('open', open);
    document.documentElement.classList.toggle('tb-locked', open);
    bar.setAttribute('aria-expanded', String(open));
    if (open) panel.querySelector('select, input')?.focus({ preventScroll: true });
    else { bar.focus({ preventScroll: true }); update(); }
  };

  bar.addEventListener('click', () => setOpen(!isOpen()));
  backdrop.addEventListener('click', () => setOpen(false));
  panel.addEventListener('click', (e) => {
    if (e.target.closest('.tb-close')) return setOpen(false);
    const step = e.target.closest('button[data-step]');
    if (!step) return;
    const input = panel.elements[step.dataset.for];
    input.value = String(clamp((Number(input.value) || 0) + Number(step.dataset.step), Number(input.min), Number(input.max)));
    leaveNote();
  });
  panel.addEventListener('input', leaveNote);
  wrap.addEventListener('keydown', (e) => { if (e.key === 'Escape' && isOpen()) { e.stopPropagation(); setOpen(false); } });
  document.addEventListener('click', (e) => { if (isOpen() && !wrap.contains(e.target)) setOpen(false); });

  panel.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = panel.elements;
    const today = todayIso();
    const nights = Number(f.nights.value), group = Number(f.group.value);
    const ok = f.start.value > today && f.start.value <= addDays(today, 180)
      && Number.isInteger(nights) && nights >= MIN_NIGHTS && nights <= MAX_NIGHTS
      && Number.isInteger(group) && group >= MIN_GROUP && group <= MAX_GROUP;
    if (!ok) {
      panel.querySelector('.tb-leave').textContent = 'Pick an arrival date from tomorrow up to 6 months out, 1 to 10 nights and 1 to 8 people.';
      return;
    }
    const t = {
      origin: f.origin.value,
      start: f.start.value,
      nights,
      group,
      pass: [...panel.querySelectorAll('input[name=pass]:checked')].map((x) => x.value),
      noflight: f.noflight.checked,
      owngear: f.owngear.checked,
    };
    save(t);
    setOpen(false);
    const handled = !window.dispatchEvent(new CustomEvent('tripsettings', { detail: t, cancelable: true }));
    refresh(); // after the page has taken the new settings
    if (handled) return;
    const q = new URLSearchParams(location.search);
    if (q.has('origin') || q.has('start') || location.pathname.startsWith('/pow/resort')) {
      location.search = withTrip(q, t).toString();
    }
  });

  // Show once scrolled down, unless the page's own trip form is on screen.
  let shown = false;
  function update() {
    const want = isOpen() || (scrollY > SHOW_AFTER && !ownForms().some(onScreen));
    if (want === shown) return;
    shown = want;
    if (want) refresh();
    wrap.hidden = !want;
  }
  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { ticking = false; update(); });
  };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll, { passive: true });
  // Settings changed elsewhere on the page (header gear, the resort's trip form, a new search).
  for (const ev of ['homechange', 'tripchange', 'passchange']) addEventListener(ev, () => setTimeout(refresh));
  update();

  resortsData().then((d) => { if (d?.homes) { homes = d.homes; refresh(); } });
}

/** Save the trip on this device, the same keys the header settings and searches use. */
function save(t) {
  try { localStorage.setItem('origin', t.origin); } catch { /* storage blocked */ }
  setHeaderHome(t.origin);
  saveTrip(t.start, t.nights);
  saveGroup(t.group);
  savePasses(t.pass);
  saveNoFlight(t.noflight);
  saveOwnGear(t.owngear);
}

/** Set the trip keys of a query string. */
export function withTrip(q, t) {
  q.set('origin', t.origin);
  q.set('start', t.start);
  q.set('nights', String(t.nights));
  q.set('group', String(t.group));
  q.set('pass', t.pass.length ? t.pass.join(',') : 'none');
  if (t.noflight) q.set('noflight', '1'); else q.delete('noflight');
  if (t.owngear) q.set('owngear', '1'); else q.delete('owngear');
  return q;
}

mount();
