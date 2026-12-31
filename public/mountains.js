// All mountains: every resort with terrain open, recent snow and storms on the way, sortable and filterable.
// Sort and filters live in the URL so a view can be shared.
import { $, ago, api, elevation, errorBox, esc, fmtDate, inches, locTag, snow, passBadges } from './common.js';
import { tripQuery } from './finder.js';
import { terrainHero } from './terrain.js';

const inch = (cm) => (cm == null ? null : inches(cm));

// key: how the sort reads, value(m): the number sorted on (bigger first), show(m): the big number, unit: under it.
const SORTS = {
  open: { label: '% terrain open', value: (m) => m.pctOpen, show: (m) => (m.pctOpen == null ? (m.terrain?.open === false ? 'Closed' : 'n/a') : `${m.pctOpen}%`), unit: 'terrain open' },
  fresh: { label: 'Fresh snow, last 3 days', value: (m) => m.last72hCm, show: (m) => inchText(m.last72hCm), unit: 'last 3 days' },
  last24: { label: 'Snow, last 24 hours', value: (m) => m.last24hCm, show: (m) => inchText(m.last24hCm), unit: 'last 24 hours' },
  week: { label: 'Snow, last 7 days', value: (m) => m.last7dCm, show: (m) => inchText(m.last7dCm), unit: 'last 7 days' },
  next3: { label: 'Snow coming, next 3 days', value: (m) => m.next3dCm, show: (m) => inchText(m.next3dCm), unit: 'next 3 days' },
  next7: { label: 'Snow coming, next 7 days', value: (m) => m.next7dCm, show: (m) => inchText(m.next7dCm), unit: 'next 7 days' },
  next16: { label: 'Snow coming, next 16 days', value: (m) => m.next16dCm, show: (m) => inchText(m.next16dCm), unit: 'next 16 days' },
  storm: { label: 'Biggest storm day ahead', value: (m) => m.storm?.cm ?? 0, show: (m) => (m.storm ? inchText(m.storm.cm) : 'None'), unit: 'biggest day, next 7' },
  base: { label: 'Base depth', value: (m) => m.depthCm, show: (m) => inchText(m.depthCm), unit: 'base depth' },
  season: { label: 'Season snowfall', value: (m) => m.seasonCm, show: (m) => inchText(m.seasonCm), unit: (m) => `since ${m.snowSince}` },
  normal: { label: 'Season vs normal', value: (m) => m.pctOfNormal, show: (m) => (m.pctOfNormal == null ? 'n/a' : `${m.pctOfNormal}%`), unit: 'of normal' },
  vertical: { label: 'Vertical drop', value: (m) => m.verticalM, show: (m) => elevation(m.verticalM), unit: 'vertical' },
  name: { label: 'Name, A to Z', value: () => 0, show: () => '', unit: '' },
};
const DEFAULT_SORT = 'open';
const FIELDS = ['sort', 'region', 'pass', 'q', 'open', 'fresh', 'storm', 'norain'];

function inchText(cm) {
  return cm == null ? 'n/a' : snow(cm);
}

const form = $('#filters');
let data = null;

function stateFromForm() {
  const fd = new FormData(form);
  const s = {};
  for (const k of FIELDS) {
    const v = fd.get(k);
    if (v) s[k] = String(v).trim();
  }
  if (s.sort === DEFAULT_SORT) delete s.sort;
  return s;
}

function apply(s) {
  for (const k of FIELDS) {
    const el = form.elements[k];
    if (el.type === 'checkbox') el.checked = s[k] === '1';
    else el.value = s[k] ?? (k === 'sort' ? DEFAULT_SORT : '');
  }
}

function filtered(s) {
  const q = (s.q || '').toLowerCase();
  return data.mountains.filter((m) =>
    (!s.region || m.region === s.region)
    && (!s.pass || (s.pass === 'none' ? !m.passes.length : s.pass.startsWith('top-') ? m.topPassOnly === s.pass.slice(4) : m.passes.includes(s.pass)))
    && (!q || `${m.name} ${m.town} ${m.regionLabel}`.toLowerCase().includes(q))
    && (!s.open || (m.terrain ? m.terrain.open !== false && (m.pctOpen ?? 1) > 0 : false))
    && (!s.fresh || (m.last72hCm ?? 0) >= 7.5)
    && (!s.storm || m.storm)
    && (!s.norain || !m.rainNext7d));
}

function sorted(list, key) {
  if (key === 'name') return [...list].sort((a, b) => a.name.localeCompare(b.name));
  const v = SORTS[key].value;
  // Bigger first; unknown values last; ties by name.
  return [...list].sort((a, b) => (v(b) ?? -1) - (v(a) ?? -1) || a.name.localeCompare(b.name));
}

function stat(label, value, on) {
  return `<div class="mtn-stat${on ? ' on' : ''}"><b>${esc(value)}</b><span>${esc(label)}</span></div>`;
}

function row(m, i, key, trip) {
  // The terrain block already leads with % open, so only other sorts get the big number on the left.
  const noLead = key === 'name' || key === 'open';
  const lead = noLead ? '' : `<div class="value mtn-lead"><b>${esc(SORTS[key].show(m))}</b><span>${esc(typeof SORTS[key].unit === 'function' ? SORTS[key].unit(m) : SORTS[key].unit)}</span></div>`;
  const passes = passBadges(m);
  const flags = [
    m.storm ? `<span class="badge storm">Storm ${fmtDate(m.storm.date)}: ${snow(m.storm.cm)}</span>` : '',
    m.rainNext7d ? '<span class="badge warn">Rain risk</span>' : '',
  ].join('');
  const terrain = terrainHero(m.terrain, data.terrainCheckedAt, { season: m.season }) || '<div class="note">No lift and trail report yet</div>';
  return `<article class="card mtn${noLead ? ' no-lead' : ''}">
    ${lead}
    <div class="mtn-main">
      <h3><span class="mtn-rank">${i + 1}.</span> <a class="stretch" href="/resort?id=${encodeURIComponent(m.id)}&${trip}">${esc(m.name)}</a><span class="badges">${passes}${flags}</span></h3>
      <div class="loc-row">${locTag(m)}</div>
      ${terrain}
    </div>
    <div class="mtn-stats">
      ${stat('last 3 days', inchText(m.last72hCm), key === 'fresh')}
      ${stat('next 7 days', inchText(m.next7dCm), key === 'next7')}
      ${stat('base', inchText(m.depthCm), key === 'base')}
      ${stat('season vs normal', m.pctOfNormal == null ? 'n/a' : `${m.pctOfNormal}%`, key === 'normal')}
    </div>
  </article>`;
}

const ALL_INTRO = $('#page-intro').textContent;

// With a region picked, the page becomes that area's page: its own title, intro and a way back.
function heading(s) {
  const region = s.region && data.regions.find((r) => r.id === s.region);
  const back = $('#area-back');
  if (!region) {
    $('#page-title').textContent = 'All mountains';
    $('#page-intro').textContent = ALL_INTRO;
    document.title = 'All mountains · Powdayz';
    back.hidden = true;
    return;
  }
  const count = data.mountains.filter((m) => m.region === region.id).length;
  $('#page-title').textContent = `${region.label} mountains`;
  $('#page-intro').textContent = `All ${count} ${count === 1 ? 'resort' : 'resorts'} we track in ${region.label}, with today's terrain open, recent snow and storms on the way.`;
  document.title = `${region.label} mountains · Powdayz`;
  back.hidden = false;
}

function render() {
  const s = stateFromForm();
  heading(s);
  const qs = new URLSearchParams(s).toString();
  history.replaceState(null, '', qs ? `?${qs}` : location.pathname);
  const key = s.sort || DEFAULT_SORT;
  const list = sorted(filtered(s), key);
  const total = data.mountains.length;
  const inArea = s.region ? data.mountains.filter((m) => m.region === s.region).length : total;
  $('#meta').textContent = `${list.length === inArea ? `All ${inArea}` : `${list.length} of ${inArea}`} mountains. Snow data updated ${ago(data.generatedAt)}${data.terrainCheckedAt ? `, lift reports checked ${ago(data.terrainCheckedAt)}` : ''}`;
  const trip = tripQuery();
  $('#list').classList.remove('loading');
  $('#list').innerHTML = list.length
    ? list.map((m, i) => row(m, i, key, trip)).join('')
    : '<div class="empty">No mountains match these filters. Try clearing one.</div>';
}

async function init() {
  $('#sort').innerHTML = Object.entries(SORTS).map(([k, v]) => `<option value="${k}">${esc(v.label)}</option>`).join('');
  try {
    data = await api('/api/mountains');
  } catch (e) {
    $('#list').innerHTML = errorBox('Could not load the mountains.', e);
    $('#list').classList.remove('loading');
    return;
  }
  $('#region').insertAdjacentHTML('beforeend', data.regions.map((r) => `<option value="${r.id}">${esc(r.label)}</option>`).join(''));
  apply(Object.fromEntries(new URLSearchParams(location.search)));
  form.addEventListener('input', render);
  form.addEventListener('submit', (e) => e.preventDefault());
  $('#reset').addEventListener('click', () => { apply({}); render(); });
  // Links carry the home city, so redraw them when it changes.
  window.addEventListener('homechange', (e) => { e.preventDefault(); render(); });
  // The floating trip settings bar saves the trip; the resort links pick it up.
  window.addEventListener('tripsettings', (e) => { e.preventDefault(); render(); });
  render();
}
init();
