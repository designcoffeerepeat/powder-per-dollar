// Google Maps driving directions to a mountain, from the home address saved in the settings.
// The address only goes into the Google Maps link itself. It is never put in this site's own page
// addresses, shared links or public API requests.
import { esc } from './common.js';

export const ADDRESS_KEY = 'ppd-address';
/** Same limit as src/lib/settings.ts. */
export const ADDRESS_MAX = 200;
export const savedAddress = () => { try { return (localStorage.getItem(ADDRESS_KEY) || '').trim(); } catch { return ''; } };

/** `d` is { to, from } from the API. Without a starting point, Google Maps asks for one. */
export function directionsUrl(d) {
  const q = new URLSearchParams({ api: '1', destination: d.to, travelmode: 'driving' });
  const from = d.from || savedAddress();
  if (from) q.set('origin', from);
  return `https://www.google.com/maps/dir/?${q}`;
}
const label = (d) => (d.from ? `Google Maps directions from ${d.from}` : `Google Maps directions${savedAddress() ? ' from home' : ''}`);

export function directionsLink(d) {
  return `<a class="directions" href="${esc(directionsUrl(d))}" target="_blank" rel="noopener noreferrer" data-to="${esc(d.to)}" data-from="${esc(d.from ?? '')}">${esc(label(d))} ↗</a>`;
}
/** Button that opens the settings panel at the home address, when a link could start from it. */
export function addressPrompt(d) {
  return d.from ? '' : `<button type="button" class="linkbtn add-address"${savedAddress() ? ' hidden' : ''}>Add your home address</button>`;
}

/** Redraws every directions link on the page after the address changes. */
export function refreshDirections() {
  document.querySelectorAll('a.directions').forEach((a) => {
    const d = { to: a.dataset.to, from: a.dataset.from || null };
    a.href = directionsUrl(d);
    a.textContent = `${label(d)} ↗`;
  });
  document.querySelectorAll('.add-address').forEach((b) => { b.hidden = !!savedAddress(); });
}
