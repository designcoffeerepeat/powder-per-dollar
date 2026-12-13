import { $, PASS_LABELS, ago, api, esc, fmtDate, flightLabel, inches, locTag, usd } from './common.js';
import { terrainAge, terrainSummary } from './terrain.js';

const q = new URLSearchParams(location.search);
const id = q.get('id');
q.delete('id');
if (!q.get('origin')) q.set('origin', localStorage.getItem('origin') || 'JFK');
const back = new URLSearchParams(q);
$('#back').href = '/?' + back;

import { conditionsHtml } from './conditions.js';

function chart(w, tripStart, nights) {
  const n = w.dates.length;
  const W = 720, H = 200, padL = 36, padB = 34, padT = 12;
  const max = Math.max(10, ...w.snowCm.map((x) => x ?? 0));
  const bw = (W - padL - 8) / n;
  const y = (cm) => padT + (H - padT - padB) * (1 - cm / max);
  const tripStartIdx = w.dates.indexOf(tripStart);
  let out = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Daily snowfall, past 7 days and 16-day forecast">`;
  if (tripStartIdx >= 0) {
    const x0 = padL + tripStartIdx * bw;
    const x1 = padL + Math.min(n, tripStartIdx + nights) * bw;
    out += `<rect x="${x0}" y="${padT}" width="${x1 - x0}" height="${H - padT - padB}" fill="var(--accent-soft)"/><text x="${x0 + 4}" y="${padT + 12}" font-size="11" fill="var(--accent)">your trip</text>`;
  }
  const todayX = padL + w.todayIndex * bw;
  out += `<line x1="${todayX}" x2="${todayX}" y1="${padT}" y2="${H - padB}" stroke="var(--muted)" stroke-dasharray="3 3"/><text x="${todayX + 3}" y="${H - padB - 4}" font-size="10" fill="var(--muted)">today</text>`;
  for (const t of [0, max / 2, max]) {
    out += `<text x="${padL - 6}" y="${y(t) + 4}" font-size="10" text-anchor="end" fill="var(--muted)">${inches(t)}"</text><line x1="${padL}" x2="${W - 8}" y1="${y(t)}" y2="${y(t)}" stroke="var(--line)"/>`;
  }
  w.dates.forEach((d, i) => {
    const cm = w.snowCm[i] ?? 0;
    const x = padL + i * bw + 2;
    const past = i < w.todayIndex;
    out += `<rect x="${x}" y="${y(cm)}" width="${bw - 4}" height="${Math.max(0, H - padB - y(cm))}" rx="2" fill="var(--snow)" opacity="${past ? 0.55 : 1}"><title>${d}: ${inches(cm)} in. (${Math.round(cm)} cm)</title></rect>`;
    if (i % 3 === 0) out += `<text x="${x + (bw - 4) / 2}" y="${H - padB + 14}" font-size="10" text-anchor="middle" fill="var(--muted)">${d.slice(5).replace('-', '/')}</text>`;
  });
  return out + `<text x="${padL}" y="${H - 4}" font-size="10" fill="var(--muted)">Lighter bars are observed model snowfall; darker bars are forecast. Inches per day at mid-mountain.</text></svg>`;
}

function terrainPanel(t) {
  const meter = (open, total) => (total ? `<span class="bar"><i style="--w:${Math.round((100 * (open ?? 0)) / total)}%"></i></span>` : '');
  const row = (label, open, total) => `<tr><td>${label}</td><td class="num">${open ?? '?'} of ${total ?? '?'}</td><td>${meter(open, total)}</td></tr>`;
  if (!t) return `<section class="panel"><h2>Lifts and trails open today</h2><p class="note">No lift report available for this resort yet.</p></section>`;
  const reported = t.reportedAt ? new Date(t.reportedAt).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : null;
  return `<section class="panel"><h2>Lifts and trails open today</h2>
      <p>${esc(terrainSummary(t) || 'No counts reported')}</p>
      <table class="terrain-table">${row('Lifts', t.liftsOpen, t.liftsTotal)}${row('Trails', t.trailsOpen, t.trailsTotal)}</table>
      <p class="note">${reported ? `Resort report updated ${esc(reported)}${/out of date/.test(terrainAge(t)) ? ', so it may be out of date' : ''}. ` : ''}Checked ${ago(t.checkedAt)} from the <a href="${esc(t.url)}" target="_blank" rel="noopener">resort's report on OnTheSnow</a>. Counts are what the resort reports and can lag on busy mornings.</p>
    </section>`;
}

async function main() {
  let d;
  try {
    d = await api(`/api/resort/${encodeURIComponent(id)}?${q}`);
  } catch (e) {
    $('#main').innerHTML = `<div class="error">${esc(e.message)}</div>`;
    return;
  }
  const r = d.resort, s = d.snow, p = d.params;
  document.title = `${r.name} · Powder per Dollar`;
  const passes = r.passes.map((x) => `<span class="badge">${PASS_LABELS[x]}</span>`).join('') || '<span class="note">No multi-resort pass</span>';
  const best = d.options[0];
  const optRows = d.options.map((o) => `<tr><td>${o.mode === 'drive' ? `Drive your own car from ${esc(p.origin)}` : o.flight === 0 ? `Start at ${esc(o.gateway)} airport` : `Fly ${esc(p.origin)} to ${esc(o.gateway)}`}</td><td class="num">${usd(o.flight)}${o.flightSource ? `<br><span class="note src-${o.flightSource}">${esc(flightLabel(o))}</span>` : ''}</td><td class="num">${usd(o.lodging)} <span class="note">${o.lodgingType}</span></td><td class="num">${usd(o.ground)} <span class="note">${o.groundType}</span></td><td class="num">${usd(o.lift)}</td><td class="num"><b>${usd(o.total)}</b></td></tr>`).join('');
  const climoMonth = d.climatology ? d.climatology[Number(p.start.slice(5, 7)) - 1] : null;
  const gw = d.gateways.map((g) => `<tr><td>${esc(g.name)} (${g.iata})</td><td class="num">${Math.floor(g.driveMin / 60)}h ${g.driveMin % 60}m</td><td class="num">${Math.floor(g.stormMin / 60)}h ${g.stormMin % 60}m</td></tr>`).join('');
  const KINDS = { flight: `Flights${best?.gateway && best.mode === 'fly' ? `, ${esc(p.origin)} to ${esc(best.gateway)}` : ''}`, hotel: 'Hotels', home: 'Vacation rentals', car: `Rental cars${best?.gateway ? ` at ${esc(best.gateway)}` : ''}` };
  const linkGroups = Object.keys(KINDS).map((k) => [k, d.links.filter((l) => l.kind === k)]).filter(([, g]) => g.length);
  const compare = linkGroups.map(([k, g]) => `<div class="compare-row"><h3>${KINDS[k]}</h3><div class="links">${g.map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a>`).join('')}</div></div>`).join('');
  $('#main').innerHTML = `
    <h1>${esc(r.name)} <span class="badges">${passes}</span></h1>
    <div class="loc-row">${locTag(r)}</div>
    <p class="sub">${esc(r.town)} · ${r.baseM.toLocaleString()} to ${r.summitM.toLocaleString()} m · Trip: ${fmtDate(p.start)}, ${p.nights} nights, ${p.group} ${p.group === 1 ? 'person' : 'people'}</p>
    <div class="grid2">
      <section class="panel"><h2>Snow score: ${s.score} / 100</h2>
        <table>
          <tr><td>Now (fresh snow and base)</td><td class="num">${s.now}</td><td class="note">${inches(s.details.new72hCm)} in. last 72 h${s.details.depthCm != null ? `, ${inches(s.details.depthCm)} in. modeled depth` : ''}</td></tr>
          <tr><td>Forecast for your trip</td><td class="num">${s.forecast ?? 'n/a'}</td><td class="note">${s.details.tripSnowCm != null ? `${inches(s.details.tripSnowCm)} in. expected${s.details.rainRisk ? ', rain risk' : ''}` : 'Beyond the 16-day forecast'}</td></tr>
          <tr><td>Season</td><td class="num">${s.season}</td><td class="note">${s.details.pctOfNormal != null ? `${s.details.pctOfNormal}% of normal to date` : 'No climatology yet'}${s.details.mode === 'far' && climoMonth != null ? `; this month averages ${inches(climoMonth)} in.` : ''}</td></tr>
        </table>
        <p class="note">Weights for a trip this far out: now ${s.weights[0]}, forecast ${s.weights[1]}, season ${s.weights[2]}. Updated ${ago(d.generatedAt)}.</p>
      </section>
      <section class="panel"><h2>Trip cost: ${best ? usd(best.total) : 'n/a'} per person</h2>
        <p class="note">${best?.flightSource === 'live' ? `Flight is a real Google Flights fare checked ${fmtDate(best.flightChecked)}.` : best?.flightSource === 'route' ? `Flight is based on ${best.flightSamples} real Google Flights fares for this route, adjusted for your dates.` : best?.flightSource === 'model' ? 'Flight is an estimate: we have no real fares for this route yet.' : ''} Lodging, car and lift prices are estimates.</p>
        <p class="note">${esc(r.carNote)} Car: ${r.carNeeded === 'no' ? 'not needed' : r.carNeeded}.${best?.peakLabel ? ` ${esc(best.peakLabel)} pricing applied.` : ''}</p>
        <p><a href="#compare">Book or compare prices on ${new Set(d.links.map((l) => l.label)).size} sites</a></p>
      </section>
    </div>
    <section class="panel" id="compare"><h2>Book and compare prices</h2>
      <p class="note">Each link opens that site's search with your route, dates (${fmtDate(p.start)} to ${fmtDate(new Date(Date.parse(p.start + 'T00:00:00Z') + p.nights * 864e5).toISOString().slice(0, 10))}) and group of ${p.group} filled in, sorted by lowest price where the site allows it. We earn nothing from these links.</p>
      ${compare}
    </section>
    <section class="panel chart"><h2>Daily snowfall</h2>${chart(d.weather, p.start, p.nights)}</section>
    ${terrainPanel(d.terrain)}
    ${conditionsHtml(d)}
    <section class="panel"><h2>Ways to get there (per person)</h2>
      <table><thead><tr><th>Route</th><th class="num">Flight</th><th class="num">Lodging</th><th class="num">Ground</th><th class="num">Lifts</th><th class="num">Total</th></tr></thead><tbody>${optRows}</tbody></table>
      <p class="note">Flight prices are the cheapest round-trip economy fare per person on Google Flights. "Checked" means we read that exact fare for your dates; "based on real fares" means your dates were not read yet, so we use this route's recent real fares adjusted for holidays and short notice. Fares change daily, so confirm with the Google Flights or Kayak link above. Lodging, ground and lift prices are estimates. Lifts are zero when your pass covers this resort.</p>
    </section>
    <div class="grid2">
      <section class="panel"><h2>Airports</h2><table><thead><tr><th>Airport</th><th class="num">Normal drive</th><th class="num">Storm day</th></tr></thead><tbody>${gw}</tbody></table></section>
      <section class="panel"><h2>Season outlook</h2><p>${esc(d.outlook.summary)}</p><p class="note">${esc(d.outlook.phase)}, updated ${esc(d.outlook.updated)}. Source: NOAA CPC and WMO ENSO updates.</p></section>
    </div>`;
}
main();
