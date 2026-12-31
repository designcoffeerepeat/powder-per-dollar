import { $, ago, api, errorBox, esc, snow, usd, fmtDate, fmtDay, flightLabel, locTag, localizeSnow, currencySymbol, toUsd, fromUsd, passBadges } from './common.js';
import { terrainHero } from './terrain.js';
import { DEFAULT_HOME, homeOptions, setHeaderHome, savedTrip, saveTrip, savedPasses, savePasses, savedNoFlight, saveNoFlight, savedOwnGear, saveOwnGear, savedGroup, saveGroup, saveHome } from './finder.js';

/** Which parts of a price are real: 'real flight + hotel', 'real flight + est. stay', 'real hotel + est. flight' or 'estimated'. */
function realLabel(c) {
  if (c.flightExcluded) return c.lodgingSource === 'live' || c.lodgingSource === 'resort' ? 'no flights, real hotel' : 'no flights, estimated';
  const f = c.flightSource === 'live';
  const h = c.lodgingSource === 'live' || c.lodgingSource === 'resort';
  return f && h ? 'real flight + hotel' : f ? 'real flight + est. stay' : h ? 'real hotel + est. flight' : 'estimated';
}

const form = $('#search');
const results = $('#results');
let lastQuery = null;
const PAGE = 20; // results shown at a time
let showing = PAGE;

async function init() {
  let meta;
  try {
    meta = await api('/api/meta');
  } catch (e) {
    results.innerHTML = '';
    $('#week-cards').innerHTML = errorBox('Could not load the trip data.', e, ['/mountains', 'See all mountains']);
    return;
  }
  const originSel = $('#origin');
  originSel.innerHTML = homeOptions(meta.origins);
  // Regions grouped by continent, each group with its own "only" shortcut; Select all and Clear cover both.
  const groups = [...new Set(meta.regions.map((r) => r.continent))];
  $('#regions').insertAdjacentHTML('beforeend', groups.map((g) => {
    const list = meta.regions.filter((r) => r.continent === g);
    return `<div class="region-group" data-continent="${esc(g)}"><b>${esc(list[0].continentLabel)}</b>${list.map((r) => `<label><input type="checkbox" name="regions" value="${r.id}" /> ${esc(r.label)}</label>`).join('')}<button type="button" class="linkbtn" data-regions="only" data-continent="${esc(g)}">Only ${esc(list[0].continentLabel)}</button></div>`;
  }).join('')
    + '<span class="region-bulk"><button type="button" class="linkbtn" data-regions="all">Select all</button><button type="button" class="linkbtn" data-regions="none">Clear</button></span>');
  $('#regions').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-regions]');
    if (!btn) return;
    const mode = btn.dataset.regions;
    form.querySelectorAll('input[name=regions]').forEach((el) => {
      el.checked = mode === 'all' || (mode === 'only' && el.closest('.region-group')?.dataset.continent === btn.dataset.continent);
    });
  });

  const today = meta.today || new Date().toISOString().slice(0, 10);
  const defStart = defaultStart(today);
  const start = $('#start');
  start.min = addDays(today, 1);
  start.max = addDays(today, 180);

  // Restore from URL (shareable searches) or from the last visit.
  const q = new URLSearchParams(location.search);
  originSel.value = q.get('origin') || localStorage.getItem('origin') || DEFAULT_HOME;
  if (!originSel.value) originSel.value = DEFAULT_HOME;
  originSel.addEventListener('change', () => setHeaderHome(originSel.value));
  // Dates: the link's, else the ones saved in the header settings, else about two weeks out.
  const trip = savedTrip();
  start.value = q.get('start') || (trip.start && trip.start <= start.max ? trip.start : defStart);
  if (!q.get('nights') && trip.nights) form.nights.value = String(trip.nights);
  if (!q.get('group') && savedGroup()) form.group.value = String(savedGroup());
  // Defaults: all regions. A saved search link with no regions or pass meant all regions and no pass.
  if (!q.get('regions')) form.querySelectorAll('input[name=regions]').forEach((el) => { el.checked = true; });
  // Passes: the ones this person saved, since those are what they hold; if they never picked any,
  // the link's (one or several, comma separated).
  const passes = savedPasses() ?? (q.get('pass') || '').split(',');
  setPasses(passes);
  if (!q.get('origin') && savedNoFlight()) form.noflight.checked = true;
  if (!q.get('origin') && savedOwnGear()) form.owngear.checked = true;
  for (const [k, v] of q) {
    if (k === 'regions') v.split(',').forEach((r) => { const el = form.querySelector(`input[name=regions][value="${r}"]`); if (el) el.checked = true; });
    else if (k === 'nocar') form.nocar.checked = v === '1';
    else if (k === 'noflight') form.noflight.checked = v === '1';
    else if (k === 'owngear') form.owngear.checked = v === '1';
    else if (k === 'pass') { /* handled above */ }
    else if (k === 'budget') form.budget.value = fromUsd(Number(v)) || ''; // links always carry dollars
    else if (form[k] && k !== 'origin' && k !== 'start') form[k].value = v;
  }
  const linked = !!q.get('origin'); // a shared search, "Back to results", or the browser's Back button
  if (!linked) results.innerHTML = '<div class="empty">Pick your home airport and dates, then press Find trips.</div>';
  const above = [loadStrip(), initWeek(meta)];
  if (linked) openResults(q.get('sort') || 'value', above);
}

// Default arrival: the Sunday nearest to two weeks out (11 to 17 days ahead). Matches src/lib/params.ts.
function defaultStart(today) {
  const target = addDays(today, 14);
  const dow = new Date(target + 'T00:00:00Z').getUTCDay(); // 0 Sun
  return addDays(target, dow <= 3 ? -dow : 7 - dow);
}
function addDays(iso, n) {
  return new Date(Date.parse(iso + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
}

function setPasses(list) {
  form.querySelectorAll('input[name=pass]').forEach((el) => { el.checked = list.includes(el.value); });
}

// The header's mountain search opens resorts with whatever is in the search form.
window.tripQuery = () => queryFromForm();

function queryFromForm(sort) {
  const fd = new FormData(form);
  const q = new URLSearchParams();
  const passes = fd.getAll('pass');
  q.set('pass', passes.length ? passes.join(',') : 'none');
  for (const k of ['origin', 'start', 'nights', 'group', 'budget', 'flex', 'priority']) {
    const v = fd.get(k);
    if (v) q.set(k, k === 'budget' ? String(toUsd(Number(v))) : v);
  }
  const regions = fd.getAll('regions');
  const allRegions = form.querySelectorAll('input[name=regions]').length;
  if (regions.length && regions.length < allRegions) q.set('regions', regions.join(','));
  if (fd.get('nocar')) q.set('nocar', '1');
  if (fd.get('noflight')) q.set('noflight', '1');
  if (fd.get('owngear')) q.set('owngear', '1');
  if (sort && sort !== 'value') q.set('sort', sort);
  return q;
}

/** Remember the trip in the form for the next visit. Only for a search the visitor makes: opening a
 * search link or going back to an old search must not replace their saved settings. */
function rememberTrip() {
  const q = queryFromForm();
  saveHome(q.get('origin'));
  saveTrip(q.get('start'), q.get('nights'));
  saveGroup(Number(q.get('group')));
  savePasses(q.get('pass').split(','));
  saveNoFlight(q.get('noflight') === '1');
  saveOwnGear(q.get('owngear') === '1');
}

// Passes ticked in the form are saved right away, like in the header settings.
$('#passes').addEventListener('change', () => savePasses(new FormData(form).getAll('pass')));

const SPOT_KEY = 'ppd-results-spot';
const rankKey = (q) => { const k = new URLSearchParams(q); k.sort(); return k.toString(); };
// Where the visitor was in the results, so coming back from a mountain returns them there.
addEventListener('pagehide', () => {
  if (!lastQuery) return;
  try { sessionStorage.setItem(SPOT_KEY, JSON.stringify({ q: rankKey(lastQuery), y: scrollY, count: showing })); } catch { /* storage blocked */ }
});

/** The page opened on a search: go to its results, or back to where the visitor was in them. */
async function openResults(sort, above) {
  const kind = performance.getEntriesByType('navigation')[0]?.type;
  let spot = null;
  if (kind === 'back_forward' || kind === 'reload') {
    try { spot = JSON.parse(sessionStorage.getItem(SPOT_KEY)); } catch { /* none */ }
    if (spot?.q !== rankKey(queryFromForm(sort))) spot = null;
  }
  if (location.hash && !spot) { search(sort); return; } // a link to a part of the page wins
  history.scrollRestoration = 'manual'; // the browser would restore before the results exist
  let moved = false;
  const onMove = () => { moved = true; };
  const events = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
  events.forEach((n) => addEventListener(n, onMove, { passive: true }));
  // Top 3 and the snow strip sit above the results and grow as they load, so place the page once, when
  // they are in too. A slow one is not waited for.
  const all = Promise.allSettled([search(sort, spot?.count), ...above]);
  await Promise.race([all, new Promise((r) => { setTimeout(r, 2500); })]);
  await new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(r)); }); // let it draw first
  if (!moved) { if (spot) scrollTo(0, spot.y); else $('#tabs').scrollIntoView({ block: 'start' }); }
  events.forEach((n) => removeEventListener(n, onMove));
}

async function search(sort = 'value', count = PAGE) {
  const q = queryFromForm(sort);
  lastQuery = q;
  history.replaceState(null, '', '?' + q);
  document.querySelectorAll('#tabs button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.sort === sort)));
  $('#tabs').hidden = false;
  results.innerHTML = '<div class="empty">Ranking trips...</div>';
  try {
    const data = await api('/api/search?' + q);
    showing = count;
    render(data, q);
  } catch (e) {
    results.innerHTML = e.status === 400 ? `<div class="error" role="alert">${esc(e.message)}</div>` : errorBox('Could not rank trips.', e, ['/mountains', 'See all mountains']);
  }
}

/** Bring the results to the top of the screen after Find trips. The sort tabs sit right above the
 * results, so they are the target. Runs once at the loading state and again when the search is done,
 * in case something above the results changed height; the second one is skipped if the visitor has
 * started scrolling or tapping. */
async function searchAndScroll() {
  const scroll = () => $('#tabs').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  let moved = false;
  const onMove = () => { moved = true; };
  const events = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
  events.forEach((n) => window.addEventListener(n, onMove, { passive: true }));
  if (form.contains(document.activeElement)) document.activeElement.blur(); // closes the phone keyboard
  results.classList.add('loading'); // keeps the page tall enough to scroll to a one-line loading message
  const done = search('value');
  scroll();
  await done;
  results.classList.remove('loading');
  events.forEach((n) => window.removeEventListener(n, onMove));
  if (!moved) scroll();
}

function bar(label, v) {
  if (v == null) return `<span class="bar" title="${label}: beyond the 16-day forecast">${label} <i style="--w:0%"></i> n/a</span>`;
  return `<span class="bar" title="${label} ${v}/100">${label} <i style="--w:${v}%"></i> ${v}</span>`;
}

function render(data, q) {
  $('#meta').textContent = `${data.results.length} resorts. Snow data updated ${ago(data.generatedAt)}. ${data.faresUpdatedAt ? `Flight prices from Google Flights, updated ${ago(data.faresUpdatedAt)}; hotels from Google Hotels where read; cars are estimates` : 'Prices are estimates, not live fares'}`;
  const closed = closedNote(data.closed, q);
  if (!data.results.length) {
    results.innerHTML = closed || '<div class="empty">No resorts match. Try a higher budget, another pass or more regions.</div>';
    return;
  }
  const cards = data.results.map((r) => {
    const detail = new URLSearchParams(q);
    detail.set('start', r.start);
    detail.delete('sort'); detail.delete('flex');
    const passes = passBadges(r.resort);
    const flags = [r.belowFloor ? '<span class="badge warn">Thin snow</span>' : '', r.overBudget ? '<span class="badge warn">Over budget</span>' : '', r.snow.details.rainRisk ? '<span class="badge warn">Rain risk</span>' : '', r.cost.peakLabel ? `<span class="badge warn">${esc(r.cost.peakLabel)} pricing</span>` : ''].join('');
    const how = r.cost.mode === 'drive' ? 'drive from home' : r.cost.flight === 0 ? `from ${esc(r.cost.gateway)}` : `fly ${esc(r.cost.from)} to ${esc(r.cost.gateway)}`;
    const dateNote = q.get('flex') && q.get('flex') !== 'exact' ? `, best start ${fmtDate(r.start)}` : '';
    const BOOK_LABELS = { flight: 'Flights', hotel: 'Hotels', home: 'Rentals', car: 'Car', transfer: 'Transfers' };
    const book = (r.book || []).map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${BOOK_LABELS[l.kind]} on ${esc(l.label)}</a>`).join('');
    return `<article class="card ${r.belowFloor || r.overBudget ? 'dim' : ''}">
      <div class="value"><b>${r.value}</b><span>value</span></div>
      <div>
        <h3><a class="stretch" href="/resort?id=${r.resort.id}&${detail}">${esc(r.resort.name)}</a><span class="badges">${passes}${flags}</span></h3>
        ${terrainHero(data.terrain?.resorts?.[r.resort.id], data.terrain?.checkedAt, { season: r.season })}
        <div class="loc-row">${locTag(r.resort)}</div>
        <div class="why">${esc(localizeSnow(r.why)) || 'No notable snow in the forecast'}${dateNote}</div>
        <div class="bars">Snow ${r.snow.score}: ${bar('Now', r.snow.now)}${bar('Forecast', r.snow.forecast)}${bar('Season', r.snow.season)}</div>
      </div>
      <div class="price"><small>${realLabel(r.cost)}</small><b>${usd(r.cost.total)}</b><small>per person, ${how}</small><small>${r.cost.lift === 0 && q.get('pass') && q.get('pass') !== 'none' ? (r.cost.liftFreeDays === r.cost.liftDays ? 'pass covers lifts' : `pass covers ${r.cost.liftFreeDays} lift days`) : 'incl. lift tickets'}</small>${r.cost.flightSource ? `<small class="src-${r.cost.flightSource}">flight: ${esc(flightLabel(r.cost))}</small>` : ''}</div>
      <div class="book"><span>Book:</span>${book}<a href="/resort?id=${r.resort.id}&${detail}#compare">Compare more sites</a></div>
    </article>`;
  });
  const draw = () => {
    const left = cards.length - showing;
    results.innerHTML = cards.slice(0, showing).join('')
      + (left > 0 ? `<div class="more"><button type="button" id="more">Show ${Math.min(PAGE, left)} more</button><span class="note">${showing} of ${cards.length} resorts shown</span></div>` : '') + closed;
    $('#more')?.addEventListener('click', () => {
      const first = showing;
      showing += PAGE;
      draw();
      results.querySelectorAll('.card h3 a')[first]?.focus({ preventScroll: true });
    });
  };
  draw();
}

/** Southern Hemisphere resorts that fit the search but are between seasons on its dates. */
function closedNote(list, q) {
  if (!list?.length) return '';
  const trip = new URLSearchParams(q);
  trip.delete('sort'); trip.delete('flex');
  const items = list.map((r) => `<a href="/resort?id=${encodeURIComponent(r.id)}&${esc(trip)}">${esc(r.name)}</a> (usually ${fmtDay(r.opens)} to ${fmtDay(r.closes)})`);
  return `<div class="empty closed-note"><b>Closed for the season on your dates:</b> ${items.join(', ')}.</div>`;
}

async function loadStrip() {
  try {
    const now = await api('/api/now');
    const items = now.stormsComing.filter((r) => r.next7Cm >= 10).slice(0, 5);
    const fresh = now.snowingNow.filter((r) => r.last72hCm >= 5).slice(0, 5);
    $('#strip').innerHTML =
      fresh.map((r) => `<a href="/resort?id=${r.id}"><b>${snow(r.last72hCm)}</b> last 3 days at ${esc(r.name)}</a>`).join('') +
      items.map((r) => `<a href="/resort?id=${r.id}"><b>${snow(r.next7Cm)}</b> next 7 days at ${esc(r.name)}</a>`).join('');
  } catch {
    /* strip is optional */
  }
}

// ---- Top 3 this week ----
// Origin: the airport from the visitor's last search; otherwise JFK.
const weekSel = $('#week-origin');

function initWeek(meta) {
  weekSel.innerHTML = homeOptions(meta.origins);
  weekSel.addEventListener('change', () => {
    saveHome(weekSel.value);
    $('#origin').value = weekSel.value;
    setHeaderHome(weekSel.value);
    loadWeek(weekSel.value);
  });
  // The home city picker in the header updates this page in place.
  window.addEventListener('homechange', (e) => {
    e.preventDefault();
    $('#origin').value = e.detail;
    weekSel.value = e.detail;
    loadWeek(e.detail);
    if (lastQuery) search(lastQuery.get('sort') || 'value');
  });
  // So do the passes and trip dates in the header settings.
  window.addEventListener('passchange', (e) => {
    e.preventDefault();
    setPasses(e.detail);
    if (lastQuery) search(lastQuery.get('sort') || 'value');
  });
  window.addEventListener('tripchange', (e) => {
    e.preventDefault();
    $('#start').value = e.detail.start;
    form.nights.value = String(e.detail.nights);
    if (form.flex.value === 'next3weeks') form.flex.value = 'exact';
    if (lastQuery) search(lastQuery.get('sort') || 'value');
  });
  // The floating trip settings bar: fill the search form and search again.
  window.addEventListener('tripsettings', (e) => {
    e.preventDefault();
    const t = e.detail;
    const dates = t.start !== form.start.value || String(t.nights) !== form.nights.value;
    if (t.origin !== $('#origin').value) { weekSel.value = t.origin; loadWeek(t.origin); }
    $('#origin').value = t.origin;
    form.start.value = t.start;
    form.nights.value = String(t.nights);
    form.group.value = String(t.group);
    if (dates && form.flex.value === 'next3weeks') form.flex.value = 'exact';
    setPasses(t.pass);
    form.noflight.checked = t.noflight;
    form.owngear.checked = t.owngear;
    search(lastQuery?.get('sort') || 'value');
  });
  return loadWeek(new URLSearchParams(location.search).get('origin') || localStorage.getItem('origin') || DEFAULT_HOME);
}

async function loadWeek(origin) {
  const box = $('#week-cards');
  try {
    const w = await api(`/api/week?origin=${encodeURIComponent(origin)}`);
    weekSel.value = w.origin;
    $('#week-note').textContent = `Arriving ${fmtDate(w.from)} to ${fmtDate(w.to)}, ${w.nights} night${w.nights === 1 ? '' : 's'}, ${w.group} people`;
    if (!w.picks.length) {
      box.innerHTML = '<div class="empty">No resort has enough snow for a good trip this week. Try the full search below.</div>';
      return;
    }
    box.innerHTML = w.picks.map((r) => weekCard(r, w)).join('');
  } catch (e) {
    box.innerHTML = errorBox("Could not load this week's picks.", e);
  }
}

function weekCard(r, w) {
  const q = new URLSearchParams({ origin: w.origin, start: r.start, nights: String(w.nights), group: String(w.group) });
  const how = r.cost.mode === 'drive' ? 'drive from home' : r.cost.flight === 0 ? `from ${esc(r.cost.gateway)}` : `fly ${esc(r.cost.from ?? w.origin)} to ${esc(r.cost.gateway)}`;
  const snowNow = r.new72hCm >= 3 ? `${snow(r.new72hCm)} last 3 days` : 'no new snow in 3 days';
  const snowNext = r.next7Cm >= 3 ? `${snow(r.next7Cm)} next 7 days` : 'little snow forecast';
  const flight = r.cost.flightSource ? `<small class="src-${r.cost.flightSource}">flight: ${esc(flightLabel(r.cost))}</small>` : '';
  return `<article class="week-card">
    <div class="week-rank">#${r.rank}</div>
    <h3><a class="stretch" href="/resort?id=${r.resort.id}&${q}">${esc(r.resort.name)}</a></h3>
    <div class="loc-row">${locTag(r.resort)}${r.terrain?.open === false ? ' <span class="badge warn">Closed today</span>' : ''}</div>
    <div class="note">${fmtDate(r.start)} to ${fmtDate(r.end)}</div>
    <div class="week-stats">
      <div><b>${r.snow.score}</b><span>snow</span></div>
      <div><b>${usd(r.cost.total)}</b><span>per person</span></div>
      <div><b>${r.value}</b><span>value</span></div>
    </div>
    <div class="why">${esc(snowNow)}, ${esc(snowNext)}</div>
    <div class="note">${how}${r.snow.details.rainRisk ? ', rain risk' : ''}${r.cost.peakLabel ? `, ${esc(r.cost.peakLabel)} pricing` : ''}</div>
    ${flight}
  </article>`;
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  rememberTrip();
  searchAndScroll();
});
document.querySelectorAll('#tabs button').forEach((b) => b.addEventListener('click', () => search(b.dataset.sort)));
// Budget is typed in the chosen currency.
const budgetLabel = form.budget?.closest('label')?.firstChild;
if (budgetLabel && currencySymbol() !== '$') budgetLabel.textContent = `Budget per person (${currencySymbol()})`;
init();
