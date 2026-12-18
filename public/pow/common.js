export const PASS_LABELS = { epic: 'Epic', ikon: 'Ikon', indy: 'Indy', mountain_collective: 'MC' };
export const $ = (sel, el = document) => el.querySelector(sel);
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const inches = (cm) => Math.round(cm / 2.54);

// Display settings. All prices are stored and computed in US dollars and all snow in centimeters;
// these only change how numbers are shown. Saved per browser and set from the header settings panel.
// EUR_PER_USD is a fixed hand-set rate (Dec 2026); update it with the price data each season.
export const EUR_PER_USD = 0.86;
export const CURRENCY_KEY = 'ppd-currency';
export const TEMP_KEY = 'ppd-temp';
export const CURRENCY_OPTIONS = { usd: 'US dollars ($)', eur: 'Euros (€)' };
export const TEMP_OPTIONS = { f: '°F and inches', c: '°C and centimeters' };
const OLD_UNITS_KEY = 'ppd-units'; // before currency and units were split: us | metric | eu
const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
export function currency() {
  const v = read(CURRENCY_KEY);
  if (v in CURRENCY_OPTIONS) return v;
  return read(OLD_UNITS_KEY) === 'eu' ? 'eur' : 'usd';
}
export function tempUnit() {
  const v = read(TEMP_KEY);
  if (v in TEMP_OPTIONS) return v;
  const old = read(OLD_UNITS_KEY);
  return old === 'metric' || old === 'eu' ? 'c' : 'f';
}
export const metric = () => tempUnit() === 'c';
export const euros = () => currency() === 'eur';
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
  if (o.flightSource === 'live') return `real round-trip fare for your dates, checked ${fmtDate(o.flightChecked)}`;
  if (o.flightSource === 'route') return `estimate from ${o.flightSamples} real fare${o.flightSamples === 1 ? '' : 's'} for other dates on this route`;
  return 'estimate, no real fares for this route yet';
}

/** Color coded tag with the resort's region and state or province, e.g. "Utah · UT". */
// The region pill. By default it links to the area page (All mountains filtered to that region);
// pass { link: false } where it sits inside another control, like the search dropdown.
export function locTag(r, { link = true } = {}) {
  const label = [r.regionLabel, r.state || r.town?.split(',').pop().trim()].filter(Boolean).join(' · ');
  if (!label) return '';
  if (link && r.region) {
    const where = r.regionLabel || label;
    return `<a class="loc loc-${esc(r.region)}" href="${areaUrl(r.region)}" title="${esc(`${r.town ? `${r.town}. ` : ''}See every mountain in ${where}`)}">${esc(label)}</a>`;
  }
  return `<span class="loc loc-${esc(r.region)}" title="${esc(r.town)}">${esc(label)}</span>`;
}

export const areaUrl = (region) => `/pow/mountains?region=${encodeURIComponent(region)}`;
