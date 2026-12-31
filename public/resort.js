import { $, ago, api, elevation, errorBox, esc, fmtDate, fmtDay, flightLabel, locTag, metric, snow, snowShort, usd, passBadges } from './common.js';
import { placeAlerts, watchAlerts } from './alerts.js';
import { addressPrompt, directionsLink } from './directions.js';
import { GAMES } from './games.js';
import { saveSetting } from './settings.js';
import { sectionNav } from './sectionnav.js';
import { terrainHero } from './terrain.js';
import { DEFAULT_HOME, PASS_OPTIONS, addDays, homeOptions, savedGroup, savedNoFlight, savedOwnGear, saveOwnGear, savedTrip, savedPasses, saveGroup, saveNoFlight, savePasses, saveHome, saveTrip, setHeaderHome, todayIso } from './finder.js';

const q = new URLSearchParams(location.search);
const id = q.get('id');
q.delete('id');
if (!q.get('origin')) q.set('origin', localStorage.getItem('origin') || DEFAULT_HOME);
// Without dates in the link, use the trip dates from the header settings.
const trip = savedTrip();
if (!q.get('start') && trip.start) q.set('start', trip.start);
if (!q.get('nights') && trip.nights) q.set('nights', String(trip.nights));
const passes = savedPasses();
// Saved passes win over the link's: they are the ones this person has.
if (passes) q.set('pass', passes.length ? passes.join(',') : 'none');
if (!q.get('group') && savedGroup()) q.set('group', String(savedGroup()));
if (!q.has('noflight') && savedNoFlight()) q.set('noflight', '1');
if (!q.has('owngear') && savedOwnGear()) q.set('owngear', '1');
const back = new URLSearchParams(q);
$('#back').href = '/?' + back;

import { conditionsHtml } from './conditions.js';

const SMALL = matchMedia('(max-width: 760px)');
function chart(w, tripStart, nights) {
  const n = w.dates.length;
  // Phones get a narrower drawing, so the labels stay readable instead of shrinking with the chart.
  const small = SMALL.matches;
  const W = small ? 300 : 720, H = small ? 200 : 190, padL = 36, padB = 22, padT = 20;
  const max = Math.max(10, ...w.snowCm.map((x) => x ?? 0));
  const bw = (W - padL - 8) / n;
  const y = (cm) => padT + (H - padT - padB) * (1 - cm / max);
  const tripStartIdx = w.dates.indexOf(tripStart);
  let out = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Daily snowfall, past 7 days and 16-day forecast">`;
  if (tripStartIdx >= 0) {
    const x0 = padL + tripStartIdx * bw;
    const x1 = padL + Math.min(n, tripStartIdx + nights) * bw;
    out += `<rect x="${x0}" y="${padT}" width="${x1 - x0}" height="${H - padT - padB}" fill="var(--accent-soft)"/><text x="${x0 + 4}" y="${padT + 12}" font-size="12" fill="var(--accent)">your trip</text>`;
  }
  const todayX = padL + w.todayIndex * bw;
  out += `<line x1="${todayX}" x2="${todayX}" y1="${padT}" y2="${H - padB}" stroke="var(--muted)" stroke-dasharray="3 3"/><text x="${todayX + 3}" y="13" font-size="12" fill="var(--muted)">today</text>`;
  for (const t of [0, max / 2, max]) {
    out += `<text x="${padL - 6}" y="${y(t) + 4}" font-size="12" text-anchor="end" fill="var(--muted)">${snowShort(t)}</text><line x1="${padL}" x2="${W - 8}" y1="${y(t)}" y2="${y(t)}" stroke="var(--line)"/>`;
  }
  w.dates.forEach((d, i) => {
    const cm = w.snowCm[i] ?? 0;
    const x = padL + i * bw + 2;
    const past = i < w.todayIndex;
    const unsure = i >= w.todayIndex + 10; // past day 10 the forecast section shows odds instead
    out += `<rect x="${x}" y="${y(cm)}" width="${bw - 4}" height="${Math.max(0, H - padB - y(cm))}" rx="2" fill="var(--snow)" opacity="${past ? 0.55 : unsure ? 0.22 : 1}"><title>${d}: ${snow(cm)}</title></rect>`;
    if (i % (small ? 5 : 3) === 0) out += `<text x="${x + (bw - 4) / 2}" y="${H - padB + 14}" font-size="12" text-anchor="middle" fill="var(--muted)">${d.slice(5).replace('-', '/')}</text>`;
  });
  return out + `</svg><p class="note">${metric() ? 'Centimeters' : 'Inches'} per day at mid-mountain. Bars left of today are what the model says fell. Black bars are the forecast, and the faintest, past day 10, are one rough guess.</p>`;
}

function terrainTop(t, season) {
  if (season?.closedNow) {
    return `<section class="panel terrain-top" id="terrain">${terrainHero(t, null, { big: true, season })}
      <p class="note">Winter here is the opposite of ours. The ski season usually runs ${fmtDay(season.opens)} to ${fmtDay(season.closes)}, depending on snow; the resort confirms dates each year. Lift and trail counts are from <a href="${esc(t?.url || 'https://www.onthesnow.com/')}" target="_blank" rel="noopener">OnTheSnow</a>.</p>
    </section>`;
  }
  if (!t) return '';
  const reported = t.reportedAt ? new Date(t.reportedAt).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : null;
  return `<section class="panel terrain-top" id="terrain">${terrainHero(t, t.checkedAt, { big: true })}
      <p class="note">${reported ? `Resort report updated ${esc(reported)}. ` : ''}Percent is trails open out of all trails, from the <a href="${esc(t.url)}" target="_blank" rel="noopener">resort's report on OnTheSnow</a>. Counts can lag on busy mornings.</p>
    </section>`;
}


/** The resort's own live trail map, which marks open trails and lifts, plus map links on every resort. */
function trailMapHtml(r, m) {
  if (!m) return '';
  const links = `<div class="links">${(m.links || []).map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)} ↗</a>`).join('')}</div>`;
  if (!m.embed) return `<section class="panel" id="trail-map"><h2>Trail maps</h2>
      <p class="note">${esc(r.name)} does not publish a live map we can show here, so these open its trail map and today's lift and trail report.</p>
      ${links}
    </section>`;
  return `<section class="panel" id="trail-map"><h2>Trail map: what's open now</h2>
      <p class="note">Only trails that are open right now are drawn, colored by difficulty: green circle, blue square, black diamond. Closed trails are left off, and a lift shows up when it is running.</p>
      <div class="trail-map-frame"><iframe src="${esc(m.embed)}" title="${esc(r.name)} live trail map" loading="lazy" referrerpolicy="no-referrer" allow="fullscreen"></iframe></div>
      <p class="note">This is ${esc(r.name)}'s own live map${m.provider ? ` (by ${esc(m.provider)})` : ''}, so trail status updates as soon as the resort updates it.</p>
      ${links}
    </section>`;
}

const DAY = (n) => `${n} day${n === 1 ? '' : 's'}`;

/** Cost lines the user unchecked, kept with the other settings so every resort page leaves out the same parts. */
const COST_OFF_KEY = 'trip-cost-off';
function costOff() {
  try { return new Set(JSON.parse(localStorage.getItem(COST_OFF_KEY) || '[]')); } catch { return new Set(); }
}
function saveCostOff(set) {
  saveSetting(COST_OFF_KEY, JSON.stringify([...set]));
}

/** One line of the cost breakdown, with a checkbox to count it or leave it out of the total. */
function costLine(key, label, amount, src, kind, extra = '', title = '', covered = false) {
  const on = !covered && !costOff().has(key);
  return `<li data-key="${key}" data-amt="${amount}"${covered ? ' data-covered' : ''}${on ? '' : ' class="off"'}><label${title ? ` title="${esc(title)}"` : ''}><input type="checkbox"${on ? ' checked' : ''} aria-label="Count ${esc(label)} in the total" /><span>${label}</span></label><b>${usd(amount)}</b><small class="src src-${kind}">${src}</small>${extra}</li>`;
}

/** Heading total for the checked lines only. */
function costTotal(card) {
  const lis = [...card.querySelectorAll('.cost-lines li')];
  const on = lis.filter((li) => li.querySelector('input').checked);
  const total = on.reduce((t, li) => t + Number(li.dataset.amt), 0);
  const left = lis.length - on.length;
  return `Trip cost: ${usd(total)} per person${left ? ` <span class="cost-left">(${left} ${left === 1 ? 'part' : 'parts'} left out)</span>` : ''}`;
}

/** Checking or unchecking a line updates the total and is remembered for other resorts. */
function wireCostToggles() {
  const card = $('.trip-cost');
  const list = card?.querySelector('.cost-lines');
  if (!list) return;
  const h2 = card.querySelector('h2');
  h2.innerHTML = costTotal(card);
  list.addEventListener('change', (e) => {
    const li = e.target.closest('li');
    if (!li) return;
    // Lines your pass covers, and an optional rental car, start unchecked here only; ticking them doesn't change other resorts.
    const off = costOff();
    if ('covered' in li.dataset) { /* not remembered */ } else if (e.target.checked) off.delete(li.dataset.key); else off.add(li.dataset.key);
    saveCostOff(off);
    li.classList.toggle('off', !e.target.checked);
    h2.innerHTML = costTotal(card);
  });
}

/** "Trip cost" card: the cheapest way to go, split into its parts, with the trip settings to change. */
function costCard(d, best) {
  const r = d.resort, p = d.params;
  if (!best) return `<section class="panel trip-cost" id="trip-cost"><h2>Trip cost: n/a</h2>${tripForm(p, r)}</section>`;
  const route = best.mode === 'drive' ? 'Driving your own car from home' : best.flightExcluded ? `Flights not included, arriving at ${esc(best.gateway)}` : best.flight === 0 ? `Starting at ${esc(best.gateway)} airport` : `Flying ${esc(best.from)} to ${esc(best.gateway)}`;
  const flightSrc = best.flightSource === 'model' ? 'estimate, no real fares for this route yet' : esc(flightLabel(best));
  const stay = best.lodgingType === 'rental' ? 'vacation rental shared by the group' : `hotel, ${p.group === 1 ? '1 room' : '2 people a room'}`;
  const lodgingSrc = best.lodgingSource === 'live'
    ? `real Google Hotels prices for your dates, checked ${fmtDate(best.lodgingChecked)}: middle hotel ${usd(best.lodgingNightly)} a night with taxes; ${stay}`
    : best.lodgingSource === 'resort'
      ? `based on ${best.lodgingSamples} real Google Hotels searches here, adjusted for your dates: about ${usd(best.lodgingNightly)} a night; ${stay}`
      : `estimate: ${stay}, ${p.nights} night${p.nights === 1 ? '' : 's'}${best.peakLabel ? `, ${esc(best.peakLabel)} pricing` : ''}`;
  const groundLabel = best.groundType === 'rental car' ? 'Rental car' : best.groundType === 'shuttle' ? 'Shuttle' : 'Gas';
  const groundSrc = best.groundType === 'rental car' ? `estimate: ${p.nights + 1} days at ${esc(best.gateway)}, about ${usd(best.carDailyUsd)} a day${p.group > 1 ? `, split ${p.group} ways` : ''}` : best.groundType === 'shuttle' ? `estimate: round trip from ${esc(best.gateway)}` : `estimate: gas for the round trip, about ${metric() ? '8 cents a km' : '13 cents a mile'}${p.group > 1 ? `, split ${p.group} ways` : ''}`;
  const nameOf = (x) => (x === r.topPassOnly ? `full ${PASS_OPTIONS[x]}` : PASS_OPTIONS[x]);
  const passName = best.liftPass ? nameOf(best.liftPass) : null;
  const paid = best.liftDays - best.liftFreeDays;
  const dayPrice = best.liftSource === 'live' ? `the resort's posted ${usd(best.liftDayUsd)} day ticket (checked ${fmtDate(best.liftChecked)})` : `about ${usd(best.liftDayUsd)} a day, an estimate`;
  // Your pass covers every ski day here: show what tickets would cost, unchecked, so the total leaves them out.
  const liftCovered = !!passName && paid === 0 && best.liftDays > 0;
  const liftSrc = liftCovered
    ? `your ${esc(passName)} pass covers all ${DAY(best.liftDays)}, so lift tickets are left out. Day tickets here are ${dayPrice}`
    : passName
    ? (paid ? `your ${esc(passName)} pass covers ${DAY(best.liftFreeDays)}; ${DAY(paid)} ${best.liftPass === 'mountain_collective' ? 'at half the window price' : `at ${dayPrice}`}` : `your ${esc(passName)} pass covers all ${DAY(best.liftDays)}`)
    : `${DAY(best.liftDays)} at ${dayPrice}${r.passes.length ? `. Covered by ${r.passes.map(nameOf).join(', ')}` : ''}`;
  const linkTo = (kinds) => d.links.filter((l) => kinds.includes(l.kind)).map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a>`).join('');
  const stayLinks = `<span class="cost-links"><span>Hotels:</span>${linkTo(['hotel'])}<span>Rentals:</span>${linkTo(['home'])}</span>`;
  const lines = [
    best.mode === 'fly' && best.flight > 0 ? costLine('flight', 'Flight', best.flight, flightSrc, best.flightSource) : best.flightExcluded ? costLine('flight', 'Flight', 0, 'not included: you said flights aren\'t needed', 'pass') : '',
    costLine('lodging', 'Lodging', best.lodging, lodgingSrc, best.lodgingSource, stayLinks),
    costLine('ground', groundLabel, best.ground, groundSrc, 'model'),
    best.groundType === 'shuttle' && best.carRental ? costLine('car', 'Rental car', best.carRental, `optional: ${DAY(p.nights + 1)} at ${esc(best.gateway)}, about ${usd(best.carDailyUsd)} a day${p.group > 1 ? `, split ${p.group} ways` : ''}. The shuttle above gets you there; tick this to add a car too`, 'model', '', '', true) : '',
    costLine('lift', 'Lift tickets', liftCovered ? Math.round((best.liftDayUsd * best.liftDays) / 5) * 5 : best.lift, liftSrc, passName ? 'pass' : best.liftSource, '', '', liftCovered),
    costLine('rentals', 'Ski rentals', best.rentals, p.ownGear ? 'none: you have your own skis or board' : `estimate: ${DAY(best.liftDays)} at an independent shop in the area, about ${usd(best.rentalShopDay)} a day booked ahead (the resort's own shop is about ${usd(best.rentalResortDay)})`, p.ownGear ? 'pass' : 'model', p.ownGear ? '' : `<span class="cost-links"><a href="https://www.google.com/maps/search/${encodeURIComponent(`ski rental near ${r.name}, ${r.town.split(',').pop().trim()}`)}" target="_blank" rel="noopener">Find ski rental shops nearby</a></span>`),
    costLine('food', 'Food and drink', best.food, `estimate: about ${usd(Math.round(best.food / Math.max(p.nights, 1)))} a day for breakfast, lunch on the mountain, dinner in town and a drink, at ${esc(r.town.split(',')[0])} prices`, 'model'),
  ].join('');
  return `<section class="panel trip-cost" id="trip-cost"><h2>Trip cost: ${usd(best.total)} per person</h2>
        <p class="note">${route}, ${fmtDate(p.start)} to ${fmtDate(addDays(p.start, p.nights))}, ${p.group} ${p.group === 1 ? 'person' : 'people'}.${d.options.length > 1 ? ` Cheapest of ${d.options.length} ways to go; all are compared below.` : ''}</p>
        <p class="note cost-tip">Uncheck anything you already have covered and the total updates.</p>
        <ul class="cost-lines">${lines}</ul>
        <p class="note">${esc(r.carNote)} Car: ${r.carNeeded === 'no' ? 'not needed' : r.carNeeded}.</p>
        ${tripForm(p, r)}
        <p><a href="#compare">Book or compare prices on ${new Set(d.links.map((l) => l.label)).size} sites</a></p>
      </section>`;
}

/** Trip settings inside the cost card. Changes are saved like the header settings and reprice in place. */
function tripForm(p, r) {
  const today = todayIso();
  const passes = Object.entries(PASS_OPTIONS).map(([k, v]) => `<label><input type="checkbox" name="pass" value="${k}"${p.pass.includes(k) ? ' checked' : ''} /><span>${esc(v)}${r.passes.includes(k) ? '' : ' <i>not here</i>'}</span></label>`).join('');
  return `<details class="trip-form"${tripFormOpen ? ' open' : ''}><summary>Change trip: dates, home airport, people, passes, flights, gear</summary>
      <form id="trip-form">
        <label class="tf-home">Home airport<select name="origin" aria-label="Home airport"><option value="${esc(p.origin)}">${esc(p.origin)}</option></select></label>
        <label>Arrive<input type="date" name="start" value="${esc(p.start)}" min="${addDays(today, 1)}" max="${addDays(today, 180)}" required /></label>
        <label>Nights<input type="number" name="nights" value="${p.nights}" min="1" max="10" inputmode="numeric" required /></label>
        <label>People<input type="number" name="group" value="${p.group}" min="1" max="8" inputmode="numeric" required /></label>
        <label class="tf-check"><input type="checkbox" name="noflight" value="1"${p.noFlight ? ' checked' : ''} /> Flights not needed <span>(driving, or already have them)</span></label>
        <label class="tf-check"><input type="checkbox" name="owngear" value="1"${p.ownGear ? ' checked' : ''} /> I have my own skis or board <span>(no rentals)</span></label>
        <fieldset class="seg tf-passes"><legend>Ski passes you have</legend>${passes}</fieldset>
        <p class="set-note tf-status" role="status"></p>
      </form>
    </details>`;
}

/** In place of prices when the mountain is between seasons on the trip's dates. */
function closedCard(d) {
  const s = d.season, r = d.resort, p = d.params;
  const go = new URLSearchParams(q);
  if (s.nextStart) go.set('start', s.nextStart);
  return `<section class="panel trip-cost closed-trip" id="closed"><h2>Closed on your dates</h2>
        <p>${esc(r.name)} does not run on ${fmtDate(p.start)}. Its season is usually ${fmtDay(s.opens)} to ${fmtDay(s.closes)}, so there is no trip price or snow score for these dates.</p>
        ${s.nextStart ? `<p><a class="btn-dark" href="/resort?id=${encodeURIComponent(r.id)}&${esc(go)}">See prices for ${fmtDate(s.nextStart)}</a></p>` : '<p class="note">Trips can be priced up to 6 months ahead, so check back closer to opening day.</p>'}
        <p class="note">${esc(r.carNote)}</p>
        ${tripForm(p, r)}
      </section>`;
}
let tripFormOpen = false;

/** Fill the home airport list and reprice the page when a trip setting changes. */
async function wireTripForm() {
  const form = $('#trip-form');
  if (!form) return;
  form.closest('details').addEventListener('toggle', (e) => { tripFormOpen = e.target.open; });
  api('/api/resorts').then((d) => {
    if (!d?.homes) return;
    const sel = form.elements.origin;
    const cur = sel.value;
    sel.innerHTML = homeOptions(d.homes);
    sel.value = cur;
  }).catch(() => {});
  form.addEventListener('change', async () => {
    const f = form.elements;
    const status = form.querySelector('.tf-status');
    if (!form.checkValidity()) { status.textContent = 'Pick an arrival date from tomorrow up to 6 months out, 1 to 10 nights and 1 to 8 people.'; return; }
    const list = [...form.querySelectorAll('input[name=pass]:checked')].map((x) => x.value);
    q.set('origin', f.origin.value);
    q.set('start', f.start.value);
    q.set('nights', f.nights.value);
    q.set('group', f.group.value);
    q.set('pass', list.length ? list.join(',') : 'none');
    if (f.noflight.checked) q.set('noflight', '1'); else q.delete('noflight');
    if (f.owngear.checked) q.set('owngear', '1'); else q.delete('owngear');
    saveHome(f.origin.value);
    setHeaderHome(f.origin.value);
    saveTrip(f.start.value, Number(f.nights.value));
    saveGroup(Number(f.group.value));
    savePasses(list);
    saveNoFlight(f.noflight.checked);
    saveOwnGear(f.owngear.checked);
    history.replaceState(null, '', '/resort?' + new URLSearchParams([['id', id], ...q]));
    $('#back').href = '/?' + q;
    status.textContent = 'Updating prices...';
    const at = document.activeElement;
    const field = form.contains(at) ? [at.name, at.type === 'checkbox' ? at.value : null] : null;
    await main();
    // The page was redrawn: carry on from the same field, unless the visitor has moved on.
    const next = $('#trip-form');
    if (!next) return;
    next.querySelector('.tf-status').textContent = 'Prices updated.';
    if (field && document.activeElement === document.body) next.querySelector(`[name="${field[0]}"]${field[1] ? `[value="${field[1]}"]` : ''}`)?.focus({ preventScroll: true });
  });
}

// The floating trip settings bar (tripbar.js) has already saved the trip; reprice in place.
window.addEventListener('tripsettings', (e) => {
  e.preventDefault();
  const t = e.detail;
  q.set('origin', t.origin);
  q.set('start', t.start);
  q.set('nights', String(t.nights));
  q.set('group', String(t.group));
  q.set('pass', t.pass.length ? t.pass.join(',') : 'none');
  if (t.noflight) q.set('noflight', '1'); else q.delete('noflight');
  if (t.owngear) q.set('owngear', '1'); else q.delete('owngear');
  history.replaceState(null, '', '/resort?' + new URLSearchParams([['id', id], ...q]));
  $('#back').href = '/?' + q;
  main();
});

let shown = null; // the answer on the page, to redraw the chart when the screen turns
SMALL.addEventListener('change', () => { if (shown && $('#snow-chart')) $('#snow-chart').innerHTML = chart(shown.weather, shown.params.start, shown.params.nights); });

async function main() {
  let d;
  try {
    d = await api(`/api/resort/${encodeURIComponent(id)}?${q}`);
  } catch (e) {
    $('#main').innerHTML = e.status === 404
      ? '<h1>We do not track that mountain</h1><p>The link may be old or mistyped. <a href="/mountains">See all mountains</a></p>'
      : `<h1>Mountain page</h1>${errorBox('Could not load this mountain.', e, ['/mountains', 'See all mountains'])}`;
    $('#main').classList.remove('loading');
    return;
  }
  shown = d;
  const r = d.resort, s = d.snow, p = d.params;
  document.title = `${r.name} · Powdayz`;
  const passes = passBadges(r) || '<span class="note">No multi-resort pass</span>';
  const best = d.options[0];
  const optRows = d.options.map((o) => `<tr><td>${o.mode === 'drive' ? `Drive your own car from home` : o.flight === 0 ? `Start at ${esc(o.gateway)} airport` : `Fly ${esc(o.from)} to ${esc(o.gateway)}`}</td><td class="num">${o.flightExcluded ? '<span class="note">not included</span>' : usd(o.flight)}${o.flightSource ? `<br><span class="note src-${o.flightSource}">${esc(flightLabel(o))}</span>` : ''}</td><td class="num">${usd(o.lodging)} <span class="note">${o.lodgingType}</span></td><td class="num">${usd(o.ground)} <span class="note">${o.groundType}</span></td><td class="num">${usd(o.lift)}</td><td class="num">${usd(o.food + o.rentals)}</td><td class="num"><b>${usd(o.total)}</b></td></tr>`).join('');
  const climoMonth = d.climatology ? d.climatology[Number(p.start.slice(5, 7)) - 1] : null;
  const gw = d.gateways.map((g) => `<tr><td>${esc(g.name)} (${g.iata})</td><td class="num">${Math.floor(g.driveMin / 60)}h ${g.driveMin % 60}m</td><td class="num">${Math.floor(g.stormMin / 60)}h ${g.stormMin % 60}m</td></tr>`).join('');
  const KINDS = { flight: `Flights${best?.gateway && best.mode === 'fly' ? `, ${esc(best.from)} to ${esc(best.gateway)}` : ''}`, hotel: 'Hotels', home: 'Vacation rentals', car: `Rental cars${best?.gateway ? ` at ${esc(best.gateway)}` : ''}`, transfer: `Trains, buses and transfers${best?.gateway ? ` from ${esc(best.gateway)}` : ''}` };
  const linkGroups = Object.keys(KINDS).map((k) => [k, d.links.filter((l) => l.kind === k)]).filter(([, g]) => g.length);
  const compare = linkGroups.map(([k, g]) => `<div class="compare-row"><h3>${KINDS[k]}</h3><div class="links">${g.map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a>`).join('')}</div></div>`).join('');
  const closed = d.season?.closedForTrip;
  const seasonNote = s.details.pctOfNormal != null ? `${s.details.pctOfNormal}% of normal to date` : d.season?.closedNow ? 'Next season has not started' : 'No climatology yet';
  $('#main').innerHTML = `
    <h1>${esc(r.name)} <span class="badges">${passes}</span></h1>
    <div class="loc-row">${locTag(r)}</div>
    ${r.passNote ? `<p class="note pass-note">${esc(r.passNote)}</p>` : ''}
    <div class="sub facts">
      <p class="dot-row"><span>${esc(r.town)}</span> <span>${elevation(r.baseM, false)} to ${elevation(r.summitM)}</span> <span>Trip: ${fmtDate(p.start)}, ${p.nights} night${p.nights === 1 ? '' : 's'}, ${p.group} ${p.group === 1 ? 'person' : 'people'}</span></p>
      <p class="dot-row">${r.website ? `<span><a href="${esc(r.website)}" target="_blank" rel="noopener">Official website ↗</a></span> ` : ''}${r.mountainReport ? `<span><a href="${esc(r.mountainReport)}" target="_blank" rel="noopener">Mountain Report ↗</a></span> ` : ''}<span>${directionsLink(d.directions)}</span>${GAMES[r.id] ? ` <span><a href="${GAMES[r.id].url}">Play the Mountain</a></span>` : ''}</p>
    </div>
    <div id="wx" aria-live="polite"></div>
    <div class="sn-mark"></div>
    <div class="secnav"></div>
    ${terrainTop(d.terrain, d.season)}
    ${trailMapHtml(r, d.trailMap)}
    ${closed ? closedCard(d) : `<div class="grid2">
      <section class="panel" id="snow-score"><h2>Snow score: ${s.score} / 100</h2>
        <table>
          <tr><td>Now (fresh snow and base)</td><td class="num">${s.now}</td><td class="note">${snow(s.details.new72hCm)} last 72 h${s.details.depthCm != null ? `, ${snow(s.details.depthCm)} modeled depth` : ', no base reading'}</td></tr>
          <tr><td>Forecast for your trip</td><td class="num">${s.forecast ?? 'n/a'}</td><td class="note">${s.details.tripSnowCm != null ? `${snow(s.details.tripSnowCm)} expected${s.details.rainRisk ? ', rain risk' : ''}` : 'Beyond the 16-day forecast'}</td></tr>
          <tr><td>Season</td><td class="num">${s.season}</td><td class="note">${seasonNote}${s.details.mode === 'far' && climoMonth != null ? `; this month averages ${snow(climoMonth)}` : ''}</td></tr>
        </table>
        <p class="note">Weights for a trip this far out: now ${s.weights[0]}, forecast ${s.weights[1]}, season ${s.weights[2]}. Updated ${ago(d.generatedAt)}.</p>
      </section>
      ${costCard(d, best)}
    </div>
    <section class="panel" id="compare"><h2>Book and compare prices</h2>
      <p class="note">Each link opens that site's search with your route, dates (${fmtDate(p.start)} to ${fmtDate(new Date(Date.parse(p.start + 'T00:00:00Z') + p.nights * 864e5).toISOString().slice(0, 10))}) and group of ${p.group} filled in, sorted by lowest price where the site allows it. We earn nothing from these links.</p>
      ${compare}
    </section>`}
    <section class="panel chart" id="snowfall"><h2>Daily snowfall</h2><div id="snow-chart">${chart(d.weather, p.start, p.nights)}</div></section>
    ${conditionsHtml(d)}
    ${runVideosHtml(r, d.runVideos)}
    ${gameHtml(r)}
    ${closed ? '' : `<section class="panel" id="getting-there"><h2>Ways to get there (per person)</h2>
      <div class="links directions-row">${directionsLink(d.directions)}${addressPrompt(d.directions)}</div>
      <table><thead><tr><th>Route</th><th class="num">Flight</th><th class="num">Lodging</th><th class="num">Ground</th><th class="num">Lifts</th><th class="num">Food, rentals</th><th class="num">Total</th></tr></thead><tbody>${optRows}</tbody></table>
      <p class="note">Flight prices are the cheapest round-trip economy fare per person on Google Flights. "Checked" means we read that exact fare for your dates; "Estimate from real fares for other dates" means your dates were not read, so we adjust this route's recent fares for holidays and short notice: treat it as an estimate. Fares change daily, so confirm with the Google Flights or Kayak link above. Hotel prices are the middle of the hotels Google Hotels lists for the town, 2 people a room, when we have them; lift tickets are the resort's posted day price where OnTheSnow lists it. Rental cars, shuttles, food and ski rentals are estimates. Epic and Ikon cover every day here; Indy and Mountain Collective cover 2 days.</p>
    </section>`}
    <div class="grid2">
      <section class="panel" id="airports"><h2>Airports</h2><table><thead><tr><th>Airport</th><th class="num">Normal drive</th><th class="num">Storm day</th></tr></thead><tbody>${gw}</tbody></table></section>
      <section class="panel" id="outlook"><h2>Season outlook</h2><p>${esc(d.outlook.summary)}</p><p class="note">${esc(d.outlook.phase)}, updated ${esc(d.outlook.updated)}. Source: NOAA CPC and WMO ENSO updates.</p></section>
    </div>`;
  $('#main').classList.remove('loading');
  placeAlerts($('#wx'));
  sectionNav($('#main'), r.name);
  saveButton(r);
  wireCostToggles();
  wireTripForm();
}

/** The best top to bottom run videos on YouTube. They open on YouTube; nothing loads from YouTube until clicked except the thumbnails. */
function runVideosHtml(r, vids) {
  const search = `https://www.youtube.com/results?search_query=${encodeURIComponent(`${r.name} top to bottom`)}`;
  if (!vids?.length) {
    return `<section class="panel" id="run-videos"><h2>Top to bottom runs</h2><p class="note">We have not found a good top to bottom video for ${esc(r.name)} yet. <a href="${esc(search)}" target="_blank" rel="noopener">Search YouTube ↗</a></p></section>`;
  }
  const cards = vids.map((v) => `<a class="run-video" href="https://www.youtube.com/watch?v=${encodeURIComponent(v.id)}" target="_blank" rel="noopener">
      <img src="https://i.ytimg.com/vi/${encodeURIComponent(v.id)}/mqdefault.jpg" alt="" loading="lazy" width="320" height="180">
      <span class="run-video-title">${esc(v.title)}</span>
      <span class="note">${esc(v.channel)} on YouTube ↗</span>
    </a>`).join('');
  return `<section class="panel" id="run-videos"><h2>Top to bottom runs</h2>
      <p class="note">See the whole mountain, summit to base, before you go. The most watched full run videos on YouTube. <a href="${esc(search)}" target="_blank" rel="noopener">More on YouTube ↗</a></p>
      <div class="run-videos">${cards}</div>
    </section>`;
}

/** Mountains with their own game on the site (GAMES in games.js). `shot` is a screenshot of the game being played. */
function gameHtml(r) {
  const g = GAMES[r.id];
  if (!g) return '';
  return `<section class="panel" id="play"><h2>Play the Mountain</h2>
      <p class="note">Ski or snowboard ${esc(g.name)} in your browser, on its real terrain, trails and lifts. Free, with nothing to install.</p>
      <a class="play-shot" href="${g.url}"><img src="${g.shot}" alt="${esc(g.alt)}" loading="lazy" width="1600" height="900"><span class="btn-dark">Play the Mountain</span></a>
    </section>`;
}

/** "Save to My mountains" next to the name. Logged out, it goes to the log in page and saves after. */
async function saveButton(r) {
  const h1 = $('#main h1');
  let acct = null;
  try {
    acct = (await (await fetch('/api/account', { credentials: 'same-origin' })).json()).account;
  } catch { /* still offer the link */ }
  if (!acct) {
    h1.insertAdjacentHTML('beforeend', `<a class="save-mtn" href="/account?save=${encodeURIComponent(r.id)}">&#9734; Save</a>`);
    return;
  }
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'save-mtn';
  const draw = () => {
    const on = acct.favorites.includes(r.id);
    btn.setAttribute('aria-pressed', String(on));
    btn.innerHTML = on ? '&#9733; Saved' : '&#9734; Save';
    btn.title = on ? 'In My mountains. Press to remove.' : 'Save to My mountains';
  };
  btn.addEventListener('click', async () => {
    const on = acct.favorites.includes(r.id);
    btn.disabled = true;
    try {
      const res = await fetch(`/api/account/favorites/${encodeURIComponent(r.id)}`, { method: on ? 'DELETE' : 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin' });
      const out = await res.json();
      if (res.ok) acct = out.account;
      else btn.title = out.error || 'Could not save';
    } finally {
      btn.disabled = false;
      draw();
    }
  });
  draw();
  h1.append(btn);
}
if (id) watchAlerts(id);
main();
