import { $, PASS_LABELS, ago, api, esc, inches, usd, fmtDate, flightLabel } from './common.js';
import { terrainLine } from './terrain.js';

const form = $('#search');
const results = $('#results');
let lastQuery = null;

async function init() {
  let meta;
  try {
    meta = await api('/api/meta');
  } catch (e) {
    results.innerHTML = `<div class="error">Could not load the site data: ${esc(e.message)}</div>`;
    return;
  }
  const originSel = $('#origin');
  originSel.innerHTML = meta.origins.map((o) => `<option value="${o.iata}">${esc(o.name)} (${o.iata})</option>`).join('');
  $('#regions').insertAdjacentHTML('beforeend', meta.regions.map((r) => `<label><input type="checkbox" name="regions" value="${r.id}" /> ${esc(r.label)}</label>`).join(''));

  const today = meta.today || new Date().toISOString().slice(0, 10);
  const fri = nextFriday(today);
  const start = $('#start');
  start.min = addDays(today, 1);
  start.max = addDays(today, 180);

  // Restore from URL (shareable searches) or from the last visit.
  const q = new URLSearchParams(location.search);
  originSel.value = q.get('origin') || localStorage.getItem('origin') || 'JFK';
  start.value = q.get('start') || fri;
  for (const [k, v] of q) {
    if (k === 'regions') v.split(',').forEach((r) => { const el = form.querySelector(`input[name=regions][value="${r}"]`); if (el) el.checked = true; });
    else if (k === 'nocar') form.nocar.checked = v === '1';
    else if (form[k] && k !== 'origin' && k !== 'start') form[k].value = v;
  }
  if (q.get('origin')) search(q.get('sort') || 'value');
  else results.innerHTML = '<div class="empty">Pick your home airport and dates, then press Find trips.</div>';
  loadStrip();
}

function nextFriday(today) {
  const d = new Date(today + 'T00:00:00Z');
  const ahead = ((5 - d.getUTCDay() + 7) % 7) || 7;
  return addDays(today, ahead);
}
function addDays(iso, n) {
  return new Date(Date.parse(iso + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
}

function queryFromForm(sort) {
  const fd = new FormData(form);
  const q = new URLSearchParams();
  for (const k of ['origin', 'start', 'nights', 'group', 'pass', 'budget', 'flex', 'priority']) {
    const v = fd.get(k);
    if (v) q.set(k, v);
  }
  const regions = fd.getAll('regions');
  if (regions.length) q.set('regions', regions.join(','));
  if (fd.get('nocar')) q.set('nocar', '1');
  if (sort && sort !== 'value') q.set('sort', sort);
  return q;
}

async function search(sort = 'value') {
  const q = queryFromForm(sort);
  lastQuery = q;
  localStorage.setItem('origin', q.get('origin'));
  history.replaceState(null, '', '?' + q);
  document.querySelectorAll('#tabs button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.sort === sort)));
  $('#tabs').hidden = false;
  results.innerHTML = '<div class="empty">Ranking trips...</div>';
  try {
    const data = await api('/api/search?' + q);
    render(data, q);
  } catch (e) {
    results.innerHTML = `<div class="error">${esc(e.message)}</div>`;
  }
}

function bar(label, v) {
  if (v == null) return `<span class="bar" title="${label}: beyond the 16-day forecast">${label} <i style="--w:0%"></i> n/a</span>`;
  return `<span class="bar" title="${label} ${v}/100">${label} <i style="--w:${v}%"></i> ${v}</span>`;
}

function render(data, q) {
  $('#meta').textContent = `${data.results.length} resorts · snow data updated ${ago(data.generatedAt)} · ${data.faresUpdatedAt ? `flight prices from Google Flights, updated ${ago(data.faresUpdatedAt)}; lodging, cars and lifts are estimates` : 'prices are estimates, not live fares'}`;
  if (!data.results.length) {
    results.innerHTML = '<div class="empty">No resorts match. Try a higher budget, another pass or more regions.</div>';
    return;
  }
  results.innerHTML = data.results.map((r) => {
    const detail = new URLSearchParams(q);
    detail.set('start', r.start);
    detail.delete('sort'); detail.delete('flex');
    const passes = r.resort.passes.map((p) => `<span class="badge">${PASS_LABELS[p]}</span>`).join('');
    const flags = [r.belowFloor ? '<span class="badge warn">Thin snow</span>' : '', r.overBudget ? '<span class="badge warn">Over budget</span>' : '', r.snow.details.rainRisk ? '<span class="badge warn">Rain risk</span>' : '', r.cost.peakLabel ? `<span class="badge warn">${esc(r.cost.peakLabel)} pricing</span>` : ''].join('');
    const how = r.cost.mode === 'drive' ? 'drive from home' : r.cost.flight === 0 ? `from ${esc(r.cost.gateway)}` : `fly to ${esc(r.cost.gateway)}`;
    const dateNote = q.get('flex') && q.get('flex') !== 'exact' ? ` · best start ${fmtDate(r.start)}` : '';
    const BOOK_LABELS = { flight: 'Flights', hotel: 'Hotels', home: 'Rentals', car: 'Car' };
    const book = (r.book || []).map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${BOOK_LABELS[l.kind]} on ${esc(l.label)}</a>`).join('');
    return `<article class="card ${r.belowFloor || r.overBudget ? 'dim' : ''}">
      <div class="value"><b>${r.value}</b><span>value</span></div>
      <div>
        <h3><a class="stretch" href="/resort?id=${r.resort.id}&${detail}">${esc(r.resort.name)}</a><span class="badges">${passes}${flags}</span></h3>
        <div class="why">${esc(r.why) || 'No notable snow in the forecast'}${dateNote}</div>
        <div class="bars">Snow ${r.snow.score}: ${bar('Now', r.snow.now)}${bar('Forecast', r.snow.forecast)}${bar('Season', r.snow.season)}</div>
        ${terrainLine(data.terrain?.resorts?.[r.resort.id], data.terrain?.checkedAt)}
      </div>
      <div class="price"><small>${r.cost.flightSource === 'live' ? 'real flight + est. stay' : 'estimated'}</small><b>${usd(r.cost.total)}</b><small>per person, ${how}</small><small>${r.cost.lift === 0 && q.get('pass') ? 'pass covers lifts' : 'incl. lift tickets'}</small>${r.cost.flightSource ? `<small class="src-${r.cost.flightSource}">flight: ${esc(flightLabel(r.cost))}</small>` : ''}</div>
      <div class="book"><span>Book:</span>${book}<a href="/resort?id=${r.resort.id}&${detail}#compare">Compare more sites</a></div>
    </article>`;
  }).join('');
}

async function loadStrip() {
  try {
    const now = await api('/api/now');
    const items = now.stormsComing.filter((r) => r.next7Cm >= 10).slice(0, 5);
    const fresh = now.snowingNow.filter((r) => r.last72hCm >= 5).slice(0, 5);
    $('#strip').innerHTML =
      fresh.map((r) => `<a href="/resort?id=${r.id}"><b>${inches(r.last72hCm)} in.</b> last 3 days · ${esc(r.name)}</a>`).join('') +
      items.map((r) => `<a href="/resort?id=${r.id}"><b>${inches(r.next7Cm)} in.</b> next 7 days · ${esc(r.name)}</a>`).join('');
  } catch {
    /* strip is optional */
  }
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  search('value');
});
document.querySelectorAll('#tabs button').forEach((b) => b.addEventListener('click', () => search(b.dataset.sort)));
init();
