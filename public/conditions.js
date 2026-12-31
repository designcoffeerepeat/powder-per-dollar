import { esc, fmtDate, metric, snow, snowShort, temp } from './common.js';

const linkList = (links) =>
  `<ul class="clinks">${links.map((l) => `<li><a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a>${l.note ? ` <span class="note">${esc(l.note)}</span>` : ''}</li>`).join('')}</ul>`;


/** Next 7 days from the ingested Open-Meteo forecast (mid-mountain). */
function forecastTable(w) {
  const rows = [];
  for (let i = w.todayIndex; i < Math.min(w.dates.length, w.todayIndex + 7); i++) {
    const cm = w.snowCm[i];
    const rain = w.rainMm?.[i] ?? 0;
    const snowCell = cm == null ? 'n/a' : cm < 0.5 ? snowShort(0) : snowShort(metric() ? Math.max(1, cm) : Math.max(2.54, cm));
    rows.push(`<tr${cm != null && cm >= 15 ? ' class="powder"' : ''}><td>${i === w.todayIndex ? 'Today' : fmtDate(w.dates[i])}</td><td class="num">${snowCell}</td><td class="num">${temp(w.tmaxC[i])}</td><td>${rain >= 2 ? '<span class="note">rain likely</span>' : ''}</td></tr>`);
  }
  if (!rows.length) return '<p class="note">No forecast loaded yet.</p>';
  const total = w.snowCm.slice(w.todayIndex, w.todayIndex + 7).reduce((a, b) => a + (b ?? 0), 0);
  return `<p><b>${snow(total)}</b> of new snow expected in the next 7 days.</p>
    <table><thead><tr><th>Day</th><th class="num">Snow</th><th class="num">High</th><th></th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
}

/** The resort's own live streams, with YouTube's latest still of the stream where there is a current one. The player loads only when pressed. */
function liveCamsHtml(name, cams) {
  const cards = cams.map((c) => {
    const height = c.elevationFt ? (metric() ? `${Math.round(c.elevationFt * 0.3048).toLocaleString()} m` : `${c.elevationFt.toLocaleString()} ft`) : '';
    return `<li><div class="live-cam-frame"><button type="button" data-cam="${esc(c.embed)}" data-title="${esc(`${name} ${c.name} live cam`)}" aria-label="Play the ${esc(c.name)} live cam">${c.still ? `<img src="${esc(c.still)}" alt="" loading="lazy" width="640" height="480">` : ''}<span class="live-cam-play"><span aria-hidden="true">&#9654;</span> Play live</span></button></div>
        <b>${esc(c.name)}</b>${height ? ` <span class="note">${height}</span>` : ''}</li>`;
  }).join('');
  const host = cams.some((c) => c.embed.includes('camstreamer.com')) ? 'YouTube or CamStreamer' : 'YouTube';
  return `<ul class="live-cams">${cards}</ul>
        <p class="note">These are ${esc(name)}'s own live streams, played by ${host}. ${cams.some((c) => c.still) ? 'The pictures are usually a few minutes old, so press play to see it live. ' : ''}If one is down, try the official cams link below.</p>`;
}

// No still (the stream is down or has a new id): fall back to the plain tile. YouTube answers with a
// 120 px wide gray placeholder, which counts as a load. Neither event bubbles, so capture them.
for (const type of ['load', 'error']) {
  document.addEventListener(type, (e) => {
    if (e.target.matches?.('.live-cam-frame img') && e.target.naturalWidth <= 120) e.target.remove();
  }, true);
}

document.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-cam]');
  if (!btn) return;
  const frame = document.createElement('iframe');
  frame.src = btn.dataset.cam;
  frame.title = btn.dataset.title;
  frame.allow = 'autoplay; fullscreen; encrypted-media; picture-in-picture';
  frame.referrerPolicy = 'strict-origin-when-cross-origin';
  btn.replaceWith(frame);
  frame.focus();
});

/** Webcams and snow forecast panels for a resort page. */
export function conditionsHtml(d) {
  const c = d.conditions;
  if (!c) return '';
  // Players need the full page width, so the two panels stack when a resort has them.
  const cams = d.liveCams ?? [];
  return `<div${cams.length ? '' : ' class="grid2"'}>
      <section class="panel" id="forecast"><h2>Snow forecast</h2>
        ${forecastTable(d.weather)}
        <p class="note">Mid-mountain model forecast from Open-Meteo, updated 4 times a day. Compare with forecasters below.</p>
        ${linkList(c.forecasts)}
      </section>
      <section class="panel" id="webcams"><h2>Live webcams</h2>
        <p class="note">See the snow and the crowds for yourself before you book.</p>
        ${cams.length ? liveCamsHtml(d.resort.name, cams) : ''}
        ${linkList(c.webcams)}
      </section>
    </div>`;
}
