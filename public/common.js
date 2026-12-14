export const PASS_LABELS = { epic: 'Epic', ikon: 'Ikon', indy: 'Indy', mountain_collective: 'MC' };
export const $ = (sel, el = document) => el.querySelector(sel);
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const inches = (cm) => Math.round(cm / 2.54);

// Display units. All prices are stored and computed in US dollars and all snow in centimeters;
// these only change how numbers are shown. Saved per browser.
// EUR_PER_USD is a fixed hand-set rate (Dec 2026); update it with the price data each season.
export const EUR_PER_USD = 0.86;
const PREF_KEY = 'ppd-units';
export const UNIT_OPTIONS = { us: 'US ($, in, °F)', metric: 'Metric ($, cm, °C)', eu: 'Europe (€, cm, °C)' };
export function units() {
  try { const u = localStorage.getItem(PREF_KEY); if (u in UNIT_OPTIONS) return u; } catch { /* storage blocked */ }
  return 'us';
}
export const metric = () => units() !== 'us';
export const euros = () => units() === 'eu';
/** Price from US dollars in the chosen currency, e.g. '$1,240' or '€1,066'. */
export const usd = (n) => (euros() ? '€' + Math.round(n * EUR_PER_USD).toLocaleString('en-US') : '$' + Math.round(n).toLocaleString('en-US'));
export const money = usd;
export const currencySymbol = () => (euros() ? '€' : '$');
/** Typed amount in the chosen currency back to US dollars (for the budget filter). */
export const toUsd = (n) => (euros() ? Math.round(n / EUR_PER_USD) : n);
export const fromUsd = (n) => (euros() ? Math.round(n * EUR_PER_USD) : n);
/** Snow amount, e.g. '12 in.' or '30 cm'. */
export const snow = (cm) => (metric() ? `${Math.round(cm)} cm` : `${inches(cm)} in.`);
/** Short snow amount for tight spots, e.g. '12"' or '30cm'. */
export const snowShort = (cm) => (metric() ? `${Math.round(cm)}cm` : `${inches(cm)}"`);
export const temp = (c) => (c == null ? 'n/a' : metric() ? `${Math.round(c)}°C` : `${Math.round(c * 1.8 + 32)}°F`);
/** Server text such as '8 in. forecast around your trip' in the chosen units. */
export const localizeSnow = (text) => (metric() ? String(text ?? '').replace(/(\d+) in\./g, (_, n) => `${Math.round(n * 2.54)} cm`) : text);

export const UNIT_SHORT = { us: '$ · in · °F', metric: '$ · cm · °C', eu: '€ · cm · °C' };
/** Adds a compact units menu to the end of the site header; reloads the page when changed. */
export function unitsPicker() {
  const header = document.querySelector('header.site');
  if (!header || document.getElementById('units')) return;
  const cur = units();
  const menu = document.createElement('details');
  menu.id = 'units';
  menu.className = 'units-menu';
  menu.innerHTML = `<summary aria-label="Units and currency: ${UNIT_OPTIONS[cur]}" title="Units and currency">${UNIT_SHORT[cur]}</summary>
    <div class="units-list" role="group" aria-label="Units and currency">${Object.entries(UNIT_OPTIONS).map(([k, v]) =>
      `<button type="button" value="${k}" aria-pressed="${k === cur}">${v}</button>`).join('')}</div>`;
  menu.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
    if (b.value === cur) { menu.open = false; return; }
    try { localStorage.setItem(PREF_KEY, b.value); } catch { /* ignore */ }
    location.reload();
  }));
  closeOnOutside(menu);
  header.append(menu);
}
/** Closes an open <details> dropdown on an outside click or Escape. */
export function closeOnOutside(d) {
  document.addEventListener('click', (e) => { if (d.open && !d.contains(e.target)) d.open = false; });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && d.open) { d.open = false; d.querySelector('summary').focus(); }
  });
}
export function ago(iso) {
  if (!iso) return 'never';
  const min = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  return h < 48 ? `${h} h ago` : `${Math.round(h / 24)} days ago`;
}
export async function api(path) {
  const res = await fetch(path);
  const body = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
  if (!res.ok) throw new Error(body.error || `HTTP ${res.status}`);
  return body;
}
export function fmtDate(iso) {
  return new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
}

/** Short label for where a flight price came from. */
export function flightLabel(o) {
  if (!o || !o.flightSource) return '';
  if (o.flightSource === 'live') return `Google Flights fare, checked ${fmtDate(o.flightChecked)}`;
  if (o.flightSource === 'route') return `based on ${o.flightSamples} real fare${o.flightSamples === 1 ? '' : 's'} for this route`;
  return 'estimate, no real fares for this route yet';
}

/** Color coded tag with the resort's region and state or province, e.g. "Utah · UT". */
export function locTag(r) {
  const label = [r.regionLabel, r.state || r.town?.split(',').pop().trim()].filter(Boolean).join(' · ');
  if (!label) return '';
  return `<span class="loc loc-${esc(r.region)}" title="${esc(r.town)}">${esc(label)}</span>`;
}
