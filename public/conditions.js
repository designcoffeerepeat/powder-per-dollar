import { esc, fmtDate, inches } from './common.js';

const linkList = (links) =>
  `<ul class="clinks">${links.map((l) => `<li><a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a>${l.note ? ` <span class="note">${esc(l.note)}</span>` : ''}</li>`).join('')}</ul>`;

const fahrenheit = (c) => (c == null ? 'n/a' : `${Math.round(c * 1.8 + 32)}°F`);

/** Next 7 days from the ingested Open-Meteo forecast (mid-mountain). */
function forecastTable(w) {
  const rows = [];
  for (let i = w.todayIndex; i < Math.min(w.dates.length, w.todayIndex + 7); i++) {
    const cm = w.snowCm[i];
    const rain = w.rainMm?.[i] ?? 0;
    const snowCell = cm == null ? 'n/a' : cm < 0.5 ? '0"' : `${Math.max(1, inches(cm))}"`;
    rows.push(`<tr${cm != null && cm >= 15 ? ' class="powder"' : ''}><td>${i === w.todayIndex ? 'Today' : fmtDate(w.dates[i])}</td><td class="num">${snowCell}</td><td class="num">${fahrenheit(w.tmaxC[i])}</td><td>${rain >= 2 ? '<span class="note">rain likely</span>' : ''}</td></tr>`);
  }
  if (!rows.length) return '<p class="note">No forecast loaded yet.</p>';
  const total = w.snowCm.slice(w.todayIndex, w.todayIndex + 7).reduce((a, b) => a + (b ?? 0), 0);
  return `<p><b>${inches(total)} in.</b> of new snow expected in the next 7 days.</p>
    <table><thead><tr><th>Day</th><th class="num">Snow</th><th class="num">High</th><th></th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
}

/** Webcams and snow forecast panels for a resort page. */
export function conditionsHtml(d) {
  const c = d.conditions;
  if (!c) return '';
  return `<div class="grid2">
      <section class="panel" id="forecast"><h2>Snow forecast</h2>
        ${forecastTable(d.weather)}
        <p class="note">Mid-mountain model forecast from Open-Meteo, updated 4 times a day. Compare with forecasters below.</p>
        ${linkList(c.forecasts)}
      </section>
      <section class="panel" id="webcams"><h2>Live webcams</h2>
        <p class="note">See the snow and the crowds for yourself before you book.</p>
        ${linkList(c.webcams)}
      </section>
    </div>`;
}
