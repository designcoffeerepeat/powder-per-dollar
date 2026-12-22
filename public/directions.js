// Google Maps driving directions to a mountain, from the home address saved in the settings.
// The address only goes into the Google Maps link itself. It is never put in this site's own page
// addresses, shared links or public API requests.
import { esc } from './common.js';

export const ADDRESS_KEY = 'ppd-address';
/** Same limit as src/lib/settings.ts. */
export const ADDRESS_MAX = 200;
export const savedAddress = () => { try { return (localStorage.getItem(ADDRESS_KEY) || '').trim(); } catch { return ''; } };

/** `d` is { to, from } from the API. Without a starting point, Google Maps asks for one. */
export function directionsUrl(d, home = savedAddress()) {
  const q = new URLSearchParams({ api: '1', destination: d.to, travelmode: 'driving' });
  const from = d.from || home;
  if (from) q.set('origin', from);
  return `https://www.google.com/maps/dir/?${q}`;
}
/** The address shown on the page: leaves the home address out, so no script that reads links can see it. */
const pageUrl = (d) => directionsUrl(d, '');
/** The starting point is its own span so a narrow screen can drop it where the full label would not fit on one line. */
const labelHtml = (d) => {
  const from = d.from || (savedAddress() ? 'home' : '');
  return `Google Maps directions${from ? `<span class="from"> from ${esc(from)}</span>` : ''} ↗`;
};

export function directionsLink(d) {
  return `<a class="directions" href="${esc(pageUrl(d))}" target="_blank" rel="noopener noreferrer" data-to="${esc(d.to)}" data-from="${esc(d.from ?? '')}">${labelHtml(d)}</a>`;
}
/** Button that opens the settings panel at the home address, when a link could start from it. */
export function addressPrompt(d) {
  return d.from ? '' : `<button type="button" class="linkbtn add-address"${savedAddress() ? ' hidden' : ''}>Add your home address</button>`;
}

/** Redraws every directions link on the page after the address changes. */
export function refreshDirections() {
  document.querySelectorAll('a.directions').forEach((a) => {
    const d = fromLink(a);
    a.href = pageUrl(d);
    a.innerHTML = labelHtml(d);
  });
  document.querySelectorAll('.add-address').forEach((b) => { b.hidden = !!savedAddress(); });
}

const fromLink = (a) => ({ to: a.dataset.to, from: a.dataset.from || null });

// The home address joins the link only at the moment it is opened. Listening on window, in the
// capture phase, puts this ahead of any other script on the page.
if (typeof window !== 'undefined') {
  const open = (e) => {
    const a = e.target.closest?.('a.directions');
    if (!a || e.button > 1) return;
    const d = fromLink(a);
    a.href = pageUrl(d);
    if (d.from || !savedAddress()) return;
    e.preventDefault();
    window.open(directionsUrl(d), '_blank', 'noopener,noreferrer');
  };
  window.addEventListener('click', open, true);
  window.addEventListener('auxclick', open, true);
  // "Open in new tab" and "Copy link" in the right-click menu use the full link.
  window.addEventListener('contextmenu', (e) => {
    const a = e.target.closest?.('a.directions');
    if (a) a.href = directionsUrl(fromLink(a));
  }, true);
}
