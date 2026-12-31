export const PASS_LABELS = { epic: 'Epic', ikon: 'Ikon', indy: 'Indy', mountain_collective: 'MC' };
// Shown in place of the plain pass name where the cheaper version of that pass does not work.
const TOP_PASS_LABELS = { epic: 'Full Epic, not Local', ikon: 'Full Ikon, not Base' };
export const passBadges = (m) => m.passes.map((p) => (p === m.topPassOnly ? `<span class="badge top-pass">${TOP_PASS_LABELS[p]}</span>` : `<span class="badge">${PASS_LABELS[p]}</span>`)).join('');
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

// Phones used to get a separate app at /app/ with first-run questions, saved under 'ppd.app.v1'.
// Phones now get this same site, so carry those answers over once into the site's own settings.
// A setting the site already has wins. Runs before any page script reads its settings.
(function carryOverPhoneAppSettings() {
  try {
    const raw = localStorage.getItem('ppd.app.v1');
    if (!raw || localStorage.getItem('ppd.app.carried') === '1') return;
    const s = JSON.parse(raw) || {};
    const put = (k, v) => { if (v != null && localStorage.getItem(k) == null) localStorage.setItem(k, String(v)); };
    if (/^[A-Z]{3}(-[A-Z]{3})*$/.test(s.origin || '')) put('origin', s.origin);
    if (typeof s.pass === 'string') put('ppd-passes', s.pass.split(',').filter((p) => ['epic', 'ikon', 'indy', 'mountain_collective'].includes(p)).join(','));
    if (Number.isInteger(s.nights) && s.nights >= 1 && s.nights <= 10) put('trip-nights', s.nights);
    if (Number.isInteger(s.group) && s.group >= 1 && s.group <= 8) put('trip-group', s.group);
    if (typeof s.noFlight === 'boolean') put('trip-noflight', s.noFlight ? '1' : '0');
    if (typeof s.ownGear === 'boolean') put('trip-owngear', s.ownGear ? '1' : '0');
    localStorage.setItem('ppd.app.carried', '1');
  } catch { /* storage blocked or bad save: keep site defaults */ }
})();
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
/** Elevation or vertical from meters, e.g. '8,123 ft' or '2,476 m'. */
export const elevation = (m, unit = true) => `${Math.round(metric() ? m : m * 3.28084).toLocaleString('en-US')}${unit ? (metric() ? ' m' : ' ft') : ''}`;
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
  let res;
  try { res = await fetch(path); } catch { throw new Error('We could not reach Powdayz. Check your connection.'); }
  const body = await res.json().catch(() => null);
  if (!res.ok || !body) throw Object.assign(new Error(body?.error || 'Powdayz did not answer. This is on our side.'), { status: res.status });
  return body;
}
/** A failed load: what is missing, why, and a way on. `link` is an optional [address, label]. */
export function errorBox(what, e, link) {
  return `<div class="error" role="alert"><p><b>${esc(what)}</b> ${esc(e.message)}</p><p class="error-ways"><button type="button" data-retry>Try again</button>${link ? `<a href="${esc(link[0])}">${esc(link[1])}</a>` : ''}</p></div>`;
}
if (typeof document !== 'undefined') document.addEventListener('click', (e) => { if (e.target.closest?.('[data-retry]')) location.reload(); });
export function fmtDate(iso) {
  return new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
}
/** Month and day only, e.g. 'Jun 18'. */
export const fmtDay = (iso) => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

/** Short label for where a flight price came from. */
export function flightLabel(o) {
  if (!o || !o.flightSource) return '';
  if (o.flightSource === 'live') return `real round-trip fare for your dates, checked ${fmtDate(o.flightChecked)}`;
  if (o.flightSource === 'route') return `estimate from ${o.flightSamples} real fare${o.flightSamples === 1 ? '' : 's'} for other dates on this route`;
  return 'estimate, no real fares for this route yet';
}

/** Color coded tag with the resort's region and state or province, e.g. "Utah, UT". */
// The region pill. By default it links to the area page (All mountains filtered to that region);
// pass { link: false } where it sits inside another control, like the search dropdown.
export function locTag(r, { link = true } = {}) {
  const label = [r.regionLabel, r.state || r.town?.split(',').pop().trim()].filter(Boolean).join(', ');
  if (!label) return '';
  if (link && r.region) {
    const where = r.regionLabel || label;
    return `<a class="loc loc-${esc(r.region)}" href="${areaUrl(r.region)}" title="${esc(`${r.town ? `${r.town}. ` : ''}See every mountain in ${where}`)}">${esc(label)}</a>`;
  }
  return `<span class="loc loc-${esc(r.region)}" title="${esc(r.town)}">${esc(label)}</span>`;
}

export const areaUrl = (region) => `/mountains?region=${encodeURIComponent(region)}`;
