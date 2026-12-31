// The 30-day forecast on a mountain page: ten daily cards, then odds for days 11 to 30. The two parts
// look different on purpose, so a day three weeks out never reads as sure as tomorrow.
import { ago, esc, fmtDate, metric, snow, snowShort, temp } from './common.js';

const svg = (body) => `<svg class="mf-icon" viewBox="0 0 32 32" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const CLOUD = (y) => `<path fill="#fff" d="M9.5 ${y}h13a5 5 0 0 0 .6-9.96A7 7 0 0 0 9.6 ${y - 8.9 + 0.2}A4.4 4.4 0 0 0 9.5 ${y}Z"/>`;
const FLAKES = '<path d="M11 23v5M8.8 24.2l4.4 2.6M13.2 24.2l-4.4 2.6M21 23v5M18.8 24.2l4.4 2.6M23.2 24.2l-4.4 2.6"/>';
const DROPS = '<path d="m11.5 23-1.5 4.5M17 23l-1.5 4.5M22.5 23 21 27.5"/>';
const ICONS = {
  sunny: svg('<circle cx="16" cy="16" r="6" fill="var(--yellow)"/><path d="M16 3.5v3M16 25.5v3M3.5 16h3M25.5 16h3M7.2 7.2l2.1 2.1M22.7 22.7l2.1 2.1M7.2 24.8l2.1-2.1M22.7 9.3l2.1-2.1"/>'),
  partly: svg(`<circle cx="20.5" cy="10.5" r="5" fill="var(--yellow)"/><path d="M20.5 1.5v1.6M29.5 10.5h-1.6M26.9 4.1l-1.2 1.2M14.1 4.1l1.2 1.2"/>${CLOUD(25)}`),
  cloudy: svg(CLOUD(22)),
  snow: svg(CLOUD(19) + FLAKES),
  rain: svg(CLOUD(19) + DROPS),
  mixed: svg(`${CLOUD(19)}<path d="M11 23v5M8.8 24.2l4.4 2.6M13.2 24.2l-4.4 2.6M22 23l-1.5 4.5"/>`),
  dry: svg('<path d="M8 16h16"/>'),
};

/** Snow for one day. Any measurable snow shows as at least 1, so a dusting never reads as none. */
const daySnow = (cm) => snowShort(metric() ? Math.max(1, cm) : Math.max(2.54, cm));

function dayCard(d, i) {
  const snowy = d.snowCm != null && d.snowCm >= 0.5;
  return `<li class="mf-day${d.snowCm >= 15 ? ' powder' : ''}"><b class="mf-date">${i ? fmtDate(d.date) : 'Today'}</b>${ICONS[d.sky] ?? ''}
      <span class="mf-sky">${esc(d.label)}</span>
      <span class="mf-snow">${snowy ? `${daySnow(d.snowCm)} snow` : ''}</span>
      <span class="mf-temp"><b>${temp(d.hiC)}</b>${d.loC == null ? '' : ` <span class="note">${temp(d.loC)}</span>`}</span></li>`;
}

// 51 runs can't tell 41% from 43%, so odds are shown to the nearest 5.
const near5 = (p) => Math.round(p / 5) * 5;
const PARTS = [['snow', 'Snow'], ['rain', 'Rain'], ['cloud', 'Cloudy or mixed'], ['sun', 'Sunny']];

function oddsDay(d) {
  const bar = PARTS.map(([k]) => (d[k] ? `<i class="mf-${k}" style="flex-grow:${d[k]}"></i>` : '')).join('');
  const range = d.hiC ? `${temp(d.hiC[0]).replace(/°.$/, '')} to ${temp(d.hiC[1])}` : '';
  return `<li><span class="mf-date">${fmtDate(d.date)}</span><span class="mf-bar" aria-hidden="true">${bar}</span>
      <span class="mf-odds"><span><b>${near5(d.snow)}%</b> snow</span> <span>${near5(d.sun)}% sun</span>${d.rain >= 20 ? ` <span>${near5(d.rain)}% rain</span>` : ''}</span>
      <span class="mf-range note">${range}</span></li>`;
}

/** The day most likely to bring snow, but only when it really stands out from the rest. */
function standout(odds) {
  const top = odds.reduce((a, b) => (b.snow > a.snow ? b : a));
  const avg = odds.reduce((t, d) => t + d.snow, 0) / odds.length;
  return top.snow - avg >= 15
    ? `Best odds of snow: <b>${fmtDate(top.date)}</b>, about ${near5(top.snow)}%.`
    : `No day stands out for snow yet. The average day has about a ${near5(avg)}% chance.`;
}

/** The whole section. `links` is the list of outside forecasters. */
export function monthHtml(d, links) {
  const { days = [], odds = [], oddsUpdatedAt } = d.month ?? {};
  const week = days.slice(0, 7).reduce((t, x) => t + (x.snowCm ?? 0), 0);
  const long = odds.length ? `<h3 class="mf-h3">Days ${days.length + 1} to ${days.length + odds.length}: the odds</h3>
        <p class="note">Nobody can forecast a single day this far out. These are the odds of each kind of weather, counted from 51 runs of the European weather center's long-range model. Use them to spot snowier or sunnier stretches, not to pick a day.</p>
        <p>${standout(odds)}</p>
        <p class="mf-key" aria-hidden="true">${PARTS.map(([k, label]) => `<span><i class="mf-${k}"></i>${label}</span>`).join('')}</p>
        <ul class="mf-long">${odds.map(oddsDay).join('')}</ul>
        <p class="note">Temperatures are the likely range for the day's high. Long-range odds updated ${ago(oddsUpdatedAt)}, from ECMWF through Open-Meteo.</p>` : '';
  return `<section class="panel" id="forecast"><h2>${days.length + odds.length || ''}${days.length ? '-day forecast' : 'Forecast'}</h2>
        ${days.length ? `<p><b>${snow(week)}</b> of new snow expected in the next 7 days.</p>
        <ul class="mf-days">${days.map(dayCard).join('')}</ul>
        <p class="note">Mid-mountain model forecast from Open-Meteo, updated 4 times a day. The first few days are the most reliable.</p>` : '<p class="note">No forecast loaded yet.</p>'}
        ${long}
        <h3 class="mf-h3">Compare with other forecasters</h3>
        ${links}
      </section>`;
}
