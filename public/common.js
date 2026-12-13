export const PASS_LABELS = { epic: 'Epic', ikon: 'Ikon', indy: 'Indy', mountain_collective: 'MC' };
export const $ = (sel, el = document) => el.querySelector(sel);
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const usd = (n) => '$' + Math.round(n).toLocaleString('en-US');
export const inches = (cm) => Math.round(cm / 2.54);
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
