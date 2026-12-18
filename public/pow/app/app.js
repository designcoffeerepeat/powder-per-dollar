// Phone app: a short first-run interview, then one control (which weeks you can go)
// and one answer (the #1 trip for those weeks). Settings live in localStorage on the device.
import { api, esc, fmtDate, snow, snowShort, usd } from '/pow/common.js';

const KEY = 'ppd.app.v1';
const root = document.getElementById('root');

const PASSES = [
  { id: 'ikon', label: 'Ikon' },
  { id: 'epic', label: 'Epic' },
  { id: 'indy', label: 'Indy' },
  { id: 'mountain_collective', label: 'Mountain Collective' },
  { id: 'none', label: 'No pass' },
];
const LENGTHS = [
  { nights: 1, label: 'Overnight', sub: '1 night' },
  { nights: 3, label: 'Long weekend', sub: '3 nights' },
  { nights: 5, label: 'Most of a week', sub: '5 nights' },
  { nights: 7, label: 'Full week', sub: '7 nights' },
];
const PASS_NAME = Object.fromEntries(PASSES.map((p) => [p.id, p.label]));
// state.pass is a comma list of held passes ('ikon,epic') or 'none'. Older saves hold one id, which still reads fine.
const SITE_PASSES_KEY = 'ppd-passes'; // the full site's pass setting, kept in step
const passList = (v) => String(v || '').split(',').filter((x) => x && x !== 'none' && PASS_NAME[x]);
const passValue = (list) => (list.length ? list.join(',') : 'none');
const passWords = (v) => {
  const l = passList(v).map((x) => PASS_NAME[x]);
  return !l.length ? 'no pass' : l.length === 1 ? `${l[0]} pass` : `${l.slice(0, -1).join(', ')} and ${l.at(-1)} passes`;
};
function sitePasses() {
  try {
    const v = localStorage.getItem(SITE_PASSES_KEY);
    return v == null ? null : passValue(passList(v));
  } catch {
    return null;
  }
}
const WEEKS_SHOWN = 20;

let meta = null;
let state = load();
let pickSeq = 0;

function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
}
function save() {
  localStorage.setItem(KEY, JSON.stringify(state));
}

const addDays = (iso, n) => new Date(Date.parse(iso + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const weekOf = (iso) => addDays(iso, -new Date(iso + 'T00:00:00Z').getUTCDay());
const localToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const short = (iso) => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const weekLabel = (w) => {
  const end = addDays(w, 6);
  return w.slice(5, 7) === end.slice(5, 7) ? `${short(w)} to ${Number(end.slice(8))}` : `${short(w)} to ${short(end)}`;
};
const today = () => meta?.today || localToday();

// ---------- Boot ----------

async function boot() {
  try {
    meta = await api('/pow/api/meta');
  } catch (e) {
    root.innerHTML = `<div class="screen"><div class="error">Could not load ski data: ${esc(e.message)}</div></div>`;
    return;
  }
  // Drop weeks that are over.
  if (state.weeks) state.weeks = state.weeks.filter((w) => addDays(w, 6) > today());
  if (state.setupDone) showMain();
  else showSetup(0);
  registerSW();
}

// ---------- First-run interview ----------

const STEPS = ['pass', 'home', 'group', 'length'];

async function showSetup(step) {
  const draft = { pass: state.pass ?? sitePasses() ?? undefined, origin: state.origin, group: state.group ?? 2, nights: state.nights ?? 5, noFlight: state.noFlight ?? false, ownGear: state.ownGear ?? false, ...(showSetup.draft || {}) };
  showSetup.draft = draft;
  const dots = STEPS.map((_, i) => `<i class="${i === step ? 'on' : i < step ? 'done' : ''}"></i>`).join('');
  const back = step > 0 ? '<button type="button" class="ghost" data-back>Back</button>' : state.setupDone ? '<button type="button" class="ghost" data-cancel>Cancel</button>' : '<span></span>';
  let body = '';
  if (STEPS[step] === 'pass') {
    const held = passList(draft.pass);
    const on = (id) => (id === 'none' ? draft.pass === 'none' : held.includes(id));
    body = `<h1>Which ski passes do you have?</h1>
      <p class="lede">Pick all that you hold. We'll only show resorts they cover, and leave lift tickets out of the price.</p>
      <div class="choices">${PASSES.map((p) => `<button type="button" class="choice${on(p.id) ? ' on' : ''}" data-pass="${p.id}" aria-pressed="${on(p.id)}">${esc(p.label)}</button>`).join('')}</div>
      <button type="button" class="primary" data-next${draft.pass == null ? ' disabled' : ''}>Next</button>`;
  } else if (STEPS[step] === 'home') {
    if (!draft.origin) draft.origin = 'JFK-LGA'; // New York, JFK or LaGuardia
    body = `<h1>Where do you live?</h1>
      <p class="lede">Pick the airport you'd fly from. If a resort is close enough, we'll price a drive instead.</p>
      <label class="field"><span>Home airport</span>
        <select id="origin">${meta.origins.map((o) => `<option value="${o.iata}"${o.iata === draft.origin ? ' selected' : ''}>${esc(o.label ?? `${o.name} (${o.iata})`)}</option>`).join('')}</select>
      </label>
      <label class="check"><input type="checkbox" id="noflight"${draft.noFlight ? ' checked' : ''} /> <span>I don't need flights<small>Driving, or already have them. We'll leave flights out of the price.</small></span></label>
      <button type="button" class="primary" data-next>Next</button>`;
  } else if (STEPS[step] === 'group') {
    body = `<h1>How many people usually go?</h1>
      <p class="lede">Prices are per person, with rooms and cars split across the group.</p>
      <div class="stepper"><button type="button" class="round" data-group="-1" aria-label="Fewer people">&minus;</button><output id="group">${draft.group}</output><button type="button" class="round" data-group="1" aria-label="More people">+</button></div>
      <p class="center muted" id="group-word">${draft.group === 1 ? 'Just me' : `${draft.group} people`}</p>
      <label class="check"><input type="checkbox" id="owngear"${draft.ownGear ? ' checked' : ''} /> <span>I have my own skis or board<small>We'll leave ski rentals out of the price.</small></span></label>
      <button type="button" class="primary" data-next>Next</button>`;
  } else {
    body = `<h1>How long are your trips?</h1>
      <p class="lede">We'll find the best arrival day inside each week you pick.</p>
      <div class="choices">${LENGTHS.map((l) => `<button type="button" class="choice${draft.nights === l.nights ? ' on' : ''}" data-nights="${l.nights}">${esc(l.label)}<small>${esc(l.sub)}</small></button>`).join('')}</div>`;
  }
  root.innerHTML = `<div class="screen setup">
    <div class="topbar">${back}<div class="dots" aria-label="Step ${step + 1} of ${STEPS.length}">${dots}</div><span></span></div>
    <div class="setup-body">${body}</div>
  </div>`;

  const next = () => (step + 1 < STEPS.length ? showSetup(step + 1) : finishSetup());
  root.querySelector('[data-back]')?.addEventListener('click', () => showSetup(step - 1));
  root.querySelector('[data-cancel]')?.addEventListener('click', () => { showSetup.draft = null; showMain(); });
  root.querySelectorAll('[data-pass]').forEach((b) => b.addEventListener('click', () => {
    const id = b.dataset.pass;
    const held = passList(draft.pass);
    draft.pass = id === 'none' ? 'none' : passValue(held.includes(id) ? held.filter((x) => x !== id) : [...held, id]);
    if (id !== 'none' && draft.pass === 'none') draft.pass = undefined; // unticked the last one: nothing chosen yet
    root.querySelectorAll('[data-pass]').forEach((x) => {
      const isOn = x.dataset.pass === 'none' ? draft.pass === 'none' : passList(draft.pass).includes(x.dataset.pass);
      x.classList.toggle('on', isOn);
      x.setAttribute('aria-pressed', String(isOn));
    });
    root.querySelector('[data-next]').disabled = draft.pass == null;
  }));
  root.querySelectorAll('[data-nights]').forEach((b) => b.addEventListener('click', () => { draft.nights = Number(b.dataset.nights); next(); }));
  root.querySelector('#origin')?.addEventListener('change', (e) => { draft.origin = e.target.value; });
  root.querySelector('#owngear')?.addEventListener('change', (e) => { draft.ownGear = e.target.checked; });
  root.querySelector('#noflight')?.addEventListener('change', (e) => { draft.noFlight = e.target.checked; });
  root.querySelectorAll('[data-group]').forEach((b) => b.addEventListener('click', () => {
    draft.group = Math.max(1, Math.min(8, draft.group + Number(b.dataset.group)));
    root.querySelector('#group').textContent = draft.group;
    root.querySelector('#group-word').textContent = draft.group === 1 ? 'Just me' : `${draft.group} people`;
  }));
  root.querySelector('[data-next]')?.addEventListener('click', next);
}

function finishSetup() {
  const d = showSetup.draft;
  showSetup.draft = null;
  state = { ...state, pass: passValue(passList(d.pass)), origin: d.origin, group: d.group, nights: d.nights, noFlight: !!d.noFlight, ownGear: !!d.ownGear, setupDone: true };
  if (!state.weeks?.length) state.weeks = [weekOf(addDays(today(), 14))]; // a starting point: two weeks out
  save();
  try { localStorage.setItem(SITE_PASSES_KEY, passList(state.pass).join(',')); } catch { /* storage blocked */ }
  showMain();
}

// ---------- Main screen: weeks in, #1 trip out ----------

function showMain() {
  const passText = passWords(state.pass);
  const home = meta.origins.find((o) => o.iata === state.origin);
  root.innerHTML = `<div class="screen main">
    <header class="bar">
      <div><div class="brand">Powdayz</div><div class="who">${esc(home?.name ?? state.origin)} · ${esc(passText)} · ${state.group} ${state.group === 1 ? 'person' : 'people'} · ${state.nights} night${state.nights === 1 ? '' : 's'}${state.noFlight ? ' · no flights' : ''}${state.ownGear ? ' · own skis' : ''}</div></div>
      <button type="button" class="ghost icon" id="edit" aria-label="Change your answers">Edit</button>
    </header>
    ${installHint()}
    <details class="weeks" id="weeks"${state.weeks?.length ? '' : ' open'}>
      <summary><span class="label">When can you go?</span><span class="chosen" id="chosen"></span></summary>
      <p class="hint">Tap the weeks you could go. We'll pick the single best trip.</p>
      <div class="cal" id="cal"></div>
      <button type="button" class="primary" id="done-weeks">Done</button>
    </details>
    <section id="pick" aria-live="polite"></section>
    <footer class="foot" id="foot"></footer>
  </div>`;
  root.querySelector('#edit').addEventListener('click', () => showSetup(0));
  root.querySelector('#done-weeks').addEventListener('click', () => { root.querySelector('#weeks').open = false; });
  root.querySelector('.install button')?.addEventListener('click', () => { localStorage.setItem('ppd.installHint', 'dismissed'); root.querySelector('.install').remove(); });
  renderCalendar();
  loadPick();
}

function renderCalendar() {
  const t = today();
  const first = weekOf(addDays(t, 1));
  const weeks = Array.from({ length: WEEKS_SHOWN }, (_, i) => addDays(first, 7 * i));
  const chosen = new Set(state.weeks || []);
  // Group weeks into months by the month of each day; a week that spans two months shows in both.
  const months = [];
  for (const w of weeks) {
    for (let d = 0; d < 7; d++) {
      const day = addDays(w, d);
      const m = day.slice(0, 7);
      let month = months.find((x) => x.m === m);
      if (!month) months.push((month = { m, weeks: [] }));
      if (!month.weeks.includes(w)) month.weeks.push(w);
    }
  }
  const head = ['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d) => `<span>${d}</span>`).join('');
  root.querySelector('#cal').innerHTML = months.map(({ m, weeks: ws }) => {
    const name = new Date(m + '-15T12:00:00Z').toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
    const rows = ws.map((w) => {
      const days = Array.from({ length: 7 }, (_, d) => {
        const day = addDays(w, d);
        const cls = day.slice(0, 7) !== m ? 'out' : day <= t ? 'past' : '';
        return `<span class="${cls}">${day.slice(0, 7) === m ? Number(day.slice(8)) : ''}</span>`;
      }).join('');
      return `<button type="button" class="wk${chosen.has(w) ? ' on' : ''}" data-week="${w}" aria-pressed="${chosen.has(w)}" aria-label="Week of ${weekLabel(w)}">${days}</button>`;
    }).join('');
    return `<div class="month"><div class="mname">${esc(name)}</div><div class="dow">${head}</div>${rows}</div>`;
  }).join('');
  root.querySelectorAll('.wk').forEach((b) => b.addEventListener('click', () => toggleWeek(b.dataset.week)));
  renderChosen();
}

function toggleWeek(w) {
  const set = new Set(state.weeks || []);
  set.has(w) ? set.delete(w) : set.add(w);
  state.weeks = [...set].sort();
  save();
  root.querySelectorAll(`.wk[data-week="${w}"]`).forEach((b) => {
    b.classList.toggle('on', set.has(w));
    b.setAttribute('aria-pressed', String(set.has(w)));
  });
  renderChosen();
  clearTimeout(toggleWeek.t);
  toggleWeek.t = setTimeout(loadPick, 350);
}

function renderChosen() {
  const ws = state.weeks || [];
  root.querySelector('#chosen').textContent = !ws.length ? 'Pick weeks' : ws.length <= 2 ? ws.map(weekLabel).join(', ') : `${ws.length} weeks, from ${short(ws[0])}`;
}

// ---------- The pick ----------

async function loadPick() {
  const box = root.querySelector('#pick');
  const ws = state.weeks || [];
  if (!ws.length) {
    box.innerHTML = '<div class="empty">Pick at least one week above and your best trip shows up here.</div>';
    return;
  }
  const seq = ++pickSeq;
  box.classList.add('busy');
  if (!box.firstElementChild) box.innerHTML = '<div class="empty">Finding your best trip...</div>';
  const q = new URLSearchParams({ origin: state.origin, pass: state.pass, group: String(state.group), nights: String(state.nights), weeks: ws.join(',') });
  if (state.noFlight) q.set('noflight', '1');
  if (state.ownGear) q.set('owngear', '1');
  try {
    const data = await api('/pow/api/pick?' + q);
    if (seq !== pickSeq) return;
    box.innerHTML = renderPick(data, q);
    root.querySelector('#foot').innerHTML = footer(data);
  } catch (e) {
    if (seq !== pickSeq) return;
    box.innerHTML = `<div class="error">Could not find trips: ${esc(e.message)}</div>`;
  } finally {
    if (seq === pickSeq) box.classList.remove('busy');
  }
}

const hrs = (min) => (min < 60 ? `${min} min` : `${Math.round(min / 6) / 10} h`.replace('.0 h', ' h'));

/** Plain reasons to book, strongest first. */
function reasons(p, data) {
  const d = p.snow.details;
  const out = [];
  // Snow
  if (d.tripSnowCm != null && d.tripSnowCm >= 8) out.push({ k: 'snow', t: `${snow(d.tripSnowCm)} of new snow forecast around your dates` });
  if (p.new72hCm >= 8) out.push({ k: 'snow', t: `${snow(p.new72hCm)} fell in the last 3 days` });
  if (d.pctOfNormal != null && d.pctOfNormal >= 90) out.push({ k: 'snow', t: `Season snowfall is ${d.pctOfNormal}% of normal` });
  if (d.depthCm != null && d.depthCm >= 75) out.push({ k: 'snow', t: `${snow(d.depthCm)} base` });
  if (d.mode === 'far') out.push({ k: 'info', t: 'Too far out for a forecast, so this pick leans on the season so far and normal snowfall for the month' });
  // Terrain
  if (p.terrain && p.terrain.open !== false && p.terrain.trailsTotal && p.terrain.trailsOpen != null) {
    const pct = Math.round((100 * p.terrain.trailsOpen) / p.terrain.trailsTotal);
    if (pct >= 40) out.push({ k: 'terrain', t: `${pct}% of terrain open now${p.terrain.liftsOpen != null ? `, ${p.terrain.liftsOpen} lifts spinning` : ''}` });
  }
  // Getting there
  const c = p.cost;
  if (c.mode === 'drive') out.push({ k: 'drive', t: `No flight needed: about a ${hrs(c.transferMin)} drive from home` });
  else if (c.flight > 0) {
    const src = c.flightSource === 'live' ? 'real Google Flights fare' : c.flightSource === 'route' ? 'estimate from real fares for other dates' : 'estimate';
    out.push({ k: 'travel', t: `Round trip ${esc(c.from ?? state.origin)} to ${esc(c.gateway)} for ${usd(c.flight)} (${src}), then ${hrs(c.transferMin)} to the slopes${c.groundType === 'shuttle' ? ' by shuttle' : ''}` });
  }
  else if (c.flightExcluded) out.push({ k: 'travel', t: `Flights left out of the price. From ${esc(c.gateway)} airport it's ${hrs(c.transferMin)} to the slopes${c.groundType === 'shuttle' ? ' by shuttle' : ''}` });
  out.push({ k: 'stay', t: `${c.lodgingType === 'rental' ? 'Vacation rental' : 'Hotel'} about ${usd(c.lodging)} per person for ${data.nights} night${data.nights === 1 ? '' : 's'}` });
  if (c.liftFreeDays > 0 && state.pass !== 'none') out.push({ k: 'pass', t: c.liftFreeDays >= c.liftDays ? `Your ${PASS_NAME[c.liftPass] ?? ''} pass covers the lift tickets` : `Your ${PASS_NAME[c.liftPass] ?? ''} pass covers ${c.liftFreeDays} of ${c.liftDays} ski days` });
  if (p.beat > 0) out.push({ k: 'rank', t: `Best snow for the money out of ${p.beat + 1} resorts${state.pass !== 'none' ? ` on your ${passList(state.pass).length > 1 ? 'passes' : 'pass'}` : ''} for ${data.weeks.length === 1 ? 'that week' : 'those weeks'}` });
  return out;
}

const ICONS = { snow: '❄', terrain: '▲', travel: '✈', drive: '➜', stay: '⌂', pass: '✓', rank: '★', info: 'i' };

function renderPick(data, q) {
  const p = data.best;
  if (!p) return '<div class="empty">No resort on your pass has a trip in those weeks. Try other weeks, or change your pass with Edit.</div>';
  const c = p.cost;
  const detail = new URLSearchParams({ id: p.resort.id, origin: q.get('origin'), start: p.start, nights: q.get('nights'), group: q.get('group'), pass: q.get('pass'), ...(q.get('noflight') ? { noflight: '1' } : {}), ...(q.get('owngear') ? { owngear: '1' } : {}) });
  const warn = [p.snow.details.rainRisk ? 'Rain is possible on some days.' : '', c.peakLabel ? `Peak prices for ${c.peakLabel === 'Holidays' ? 'the holidays' : c.peakLabel}.` : '', data.thin ? 'Snow is thin everywhere on your pass for these weeks; this is the best of a weak set.' : ''].filter(Boolean).join(' ');
  const multi = data.weeks.length > 1 ? `<span class="tag">Best of your ${data.weeks.length} weeks</span>` : '';
  const forecast = p.days.filter((d) => d.snowCm != null);
  const maxCm = Math.max(5, ...forecast.map((d) => d.snowCm));
  const chart = forecast.length ? `<div class="daily" aria-label="Snow forecast for your trip days">${p.days.map((d) => d.snowCm == null
    ? `<div class="day na"><i style="--h:0%"></i><b>?</b><span>${new Date(d.date + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'narrow', timeZone: 'UTC' })}</span></div>`
    : `<div class="day"><i style="--h:${Math.round((100 * d.snowCm) / maxCm)}%"></i><b>${snowShort(d.snowCm)}</b><span>${new Date(d.date + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'narrow', timeZone: 'UTC' })}</span></div>`).join('')}</div>` : '';
  const primary = (kind) => p.links.find((l) => l.kind === kind && l.primary) || p.links.find((l) => l.kind === kind);
  const btn = (kind, label) => {
    const l = primary(kind);
    return l ? `<a class="book-btn" href="${esc(l.url)}" target="_blank" rel="noopener">${label}<small>${esc(l.label)}</small></a>` : '';
  };
  const more = p.links.map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc({ flight: 'Flights', hotel: 'Hotels', home: 'Rentals', car: 'Car', transfer: 'Transfers' }[l.kind])} on ${esc(l.label)}</a>`).join('');
  const groundLabel = c.groundType === 'own car' ? 'Driving' : c.groundType === 'shuttle' ? 'Shuttle' : 'Rental car';
  const rows = [
    c.mode === 'fly' && c.flight > 0 ? ['Flight', c.flight] : null,
    [c.lodgingType === 'rental' ? 'Rental' : 'Hotel', c.lodging],
    [groundLabel, c.ground],
    ['Lift tickets', c.lift],
    state.ownGear ? null : ['Ski rentals (est.)', c.rentals],
    ['Food and drink (est.)', c.food],
  ].filter(Boolean);
  const runners = data.runnersUp.map((r) => `<a class="runner" href="/pow/resort?${new URLSearchParams({ id: r.resort.id, origin: q.get('origin'), start: r.start, nights: q.get('nights'), group: q.get('group'), pass: q.get('pass'), ...(q.get('noflight') ? { noflight: '1' } : {}), ...(q.get('owngear') ? { owngear: '1' } : {}) })}">
      <span><b>${esc(r.resort.name)}</b><small>${esc(r.resort.regionLabel)} · ${short(r.start)} to ${short(r.end)}</small></span>
      <span class="r-price">${usd(r.cost.total)}<small>snow ${r.snow.score}</small></span>
    </a>`).join('');

  return `<article class="best">
    <div class="eyebrow"><span class="rank">#1</span> Your best trip ${multi}</div>
    <h2>${esc(p.resort.name)}</h2>
    <div class="where">${esc(p.resort.town)} · ${esc(p.resort.regionLabel)}</div>
    <div class="when">${fmtDate(p.start)} to ${fmtDate(p.end)} · ${data.nights} night${data.nights === 1 ? '' : 's'}</div>
    <div class="stats">
      <div><b>${p.snow.score}</b><span>snow score</span></div>
      <div><b>${usd(c.total)}</b><span>per person</span></div>
      <div><b>${p.snow.details.tripSnowCm != null ? snowShort(p.snow.details.tripSnowCm) : snowShort(p.new72hCm)}</b><span>${p.snow.details.tripSnowCm != null ? 'forecast' : 'last 3 days'}</span></div>
    </div>
    <h3>Why go</h3>
    <ul class="reasons">${reasons(p, data).map((r) => `<li class="r-${r.k}"><i aria-hidden="true">${ICONS[r.k]}</i><span>${r.t}</span></li>`).join('')}</ul>
    ${warn ? `<p class="warn">${esc(warn)}</p>` : ''}
    ${chart ? `<h3>Snow on your days</h3>${chart}` : ''}
    <h3>Book it</h3>
    <div class="book-grid">${btn('flight', 'Flights')}${btn('hotel', 'Hotel')}${btn('home', 'Rentals')}${btn('car', 'Car')}</div>
    <details class="more"><summary>More booking sites</summary><div class="more-links">${more}</div></details>
    <details class="more"><summary>Price breakdown, ${usd(c.total)} per person</summary>
      <table class="costs">${rows.map(([k, v]) => `<tr><td>${k}</td><td>${v === 0 ? (k === 'Lift tickets' ? 'Covered' : usd(0)) : usd(v)}</td></tr>`).join('')}
        <tr class="total"><td>Total per person</td><td>${usd(c.total)}</td></tr>
        ${data.group > 1 ? `<tr><td>For ${data.group} people</td><td>${usd(c.total * data.group)}</td></tr>` : ''}</table>
      <p class="muted small">${{ live: 'Flight is a real Google Flights fare.', route: 'Flight is an estimate from real fares for other dates.', model: 'Flight is an estimate.' }[c.flightSource] || ''} ${c.lodgingSource && c.lodgingSource !== 'model' ? 'Hotel is from real Google Hotels prices.' : 'Lodging is an estimate.'} Car prices are estimates. Check the booking sites before you buy.</p>
    </details>
    <a class="full" href="/pow/resort?${detail}">Full forecast, webcams and details</a>
  </article>
  ${runners ? `<h3 class="also">Also good</h3><div class="runners">${runners}</div>` : ''}`;
}

function footer(data) {
  const age = (iso) => {
    if (!iso) return 'not yet';
    const h = Math.round((Date.now() - Date.parse(iso)) / 36e5);
    return h < 1 ? 'just now' : h < 48 ? `${h} h ago` : `${Math.round(h / 24)} days ago`;
  };
  return `Snow updated ${age(data.generatedAt)}${data.faresUpdatedAt ? ` · flights ${age(data.faresUpdatedAt)}` : ''}. <a href="/pow/?full=1">Full site</a> · <a href="/pow/about">How it works</a> · <a href="/pow/terms">Terms</a> · <a href="/pow/privacy">Privacy</a>`;
}

// ---------- Install hint (iPhone Safari has no install prompt) ----------

function installHint() {
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  if (!ios || standalone || localStorage.getItem('ppd.installHint')) return '';
  return `<div class="install"><span>Add this to your Home Screen: tap <b>Share</b>, then <b>Add to Home Screen</b>.</span><button type="button" class="ghost" aria-label="Dismiss">✕</button></div>`;
}

function registerSW() {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/pow/app/sw.js', { scope: '/pow/app/' }).catch(() => {});
}

boot();
