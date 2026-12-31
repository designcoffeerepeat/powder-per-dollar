// Floating section nav on a mountain page: a row of links under the mountain's name that sticks to
// the top of the screen while the page scrolls (the trip settings bar, tripbar.js, has the bottom).
// On wide screens it then fills the width, with the mountain's name on the left and an account button on the right.
// It is built from the sections the page has just drawn, so it lists only what this mountain has.
// A new section shows up by itself, named by its heading, once it has an id; LABELS is for shorter names.
import { esc } from './common.js';
import { accountMenu } from './finder.js';

const LABELS = {
  terrain: 'Lifts and trails', 'trail-map': 'Trail map', 'snow-score': 'Snow score', 'trip-cost': 'Trip cost',
  closed: 'Season dates', compare: 'Book', snowfall: 'Snowfall', forecast: 'Forecast', webcams: 'Webcams',
  'run-videos': 'Videos', play: 'Play', 'getting-there': 'Getting there', airports: 'Airports', outlook: 'Outlook',
};
const READ_LINE = 130; // px from the top: a section is current once its top edge passes this

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const arrow = (dir) => `<button type="button" class="sn-more sn-${dir}" tabindex="-1" aria-hidden="true" hidden><svg viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${dir === 'prev' ? 'M8 1.5 3.5 6 8 10.5' : 'M4 1.5 8.5 6 4 10.5'}"/></svg></button>`;

let nav = null, list = null, sections = [];
let account = null; // made once and moved into each redrawn nav
let stuck = false;
let picked = null; // the section just chosen; stays lit until the visitor scrolls by hand
let lit = '';

/** Fill the page's .secnav. `name` is the mountain's. Call it again whenever the sections are redrawn. */
export function sectionNav(root, name) {
  const first = !nav;
  nav = root.querySelector('.secnav');
  sections = [...root.querySelectorAll('section.panel[id]')];
  nav.innerHTML = `<a class="sn-name" href="#main" title="Back to the top">${esc(name)}</a><nav class="sn-row" aria-label="Sections on this page">${arrow('prev')}<ul>${sections.map((s) => `<li><a href="#${esc(s.id)}">${esc(LABELS[s.id] || s.querySelector('h2')?.textContent || s.id)}</a></li>`).join('')}</ul>${arrow('next')}</nav>`;
  account ??= accountMenu();
  nav.append(account.el);
  stuck = false;
  list = nav.querySelector('ul');
  lit = '';
  list.addEventListener('scroll', edges, { passive: true });
  nav.querySelector('.sn-row').addEventListener('click', onClick);
  nav.querySelector('.sn-name').addEventListener('click', toTop);
  stick();
  update();
  edges();
  if (!first) return;
  addEventListener('scroll', later, { passive: true });
  addEventListener('resize', () => { later(); edges(); }, { passive: true });
  for (const ev of ['wheel', 'touchmove', 'keydown', 'mousedown']) {
    addEventListener(ev, (e) => { if (!nav.contains(e.target)) picked = null; }, { passive: true });
  }
  document.fonts?.ready.then(edges);
  // The sections are drawn after the page loads, so a link to one has to be followed here.
  const target = sections.find((s) => '#' + s.id === location.hash);
  if (target) go(target, 'instant');
}

function toTop(e) {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  picked = null;
  history.replaceState(history.state, '', location.pathname + location.search);
  scrollTo({ top: 0, behavior: calm() ? 'instant' : 'smooth' });
}

/** Note when the nav has reached the top, so wide screens can show it as a full-width bar. */
function stick() {
  nav.style.setProperty('--page-w', `${document.documentElement.clientWidth}px`); // 100vw would count the scrollbar
  const now = nav.previousElementSibling.getBoundingClientRect().top <= 0;
  if (now === stuck) return;
  stuck = now;
  nav.classList.toggle('stuck', stuck);
  if (!stuck) account.close();
  lit = ''; // the row's width changed, so bring the current link back into view
  edges();
}

function onClick(e) {
  const more = e.target.closest('.sn-more');
  if (more) {
    const step = list.clientWidth * 0.7 * (more.classList.contains('sn-prev') ? -1 : 1);
    list.scrollBy({ left: step, behavior: calm() ? 'instant' : 'smooth' });
    return;
  }
  const a = e.target.closest('a');
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const target = document.getElementById(a.hash.slice(1));
  if (!target) return;
  e.preventDefault();
  // Replaced, not added, so the browser's Back button still leaves the page in one press.
  history.replaceState(history.state, '', a.hash);
  go(target, calm() ? 'instant' : 'smooth');
}

function go(section, behavior) {
  picked = section;
  section.tabIndex = -1;
  section.focus({ preventScroll: true });
  section.scrollIntoView({ behavior, block: 'start' });
  update();
}

/** The section being read. Two panels side by side are both current, unless one was picked. */
function currentSections() {
  if (picked?.isConnected) return [picked];
  const left = document.documentElement.scrollHeight - innerHeight - scrollY;
  // Near the end of the page the last sections can't reach the top, so the line moves down to meet them.
  const line = Math.max(READ_LINE, innerHeight - left);
  const tops = sections.map((s) => Math.round(s.getBoundingClientRect().top));
  const top = Math.max(...tops.filter((t) => t <= line));
  return sections.filter((_, i) => tops[i] === top);
}

function update() {
  const ids = currentSections().map((s) => s.id);
  if (ids.join() === lit) return;
  lit = ids.join();
  let first = null;
  for (const a of list.querySelectorAll('a')) {
    const on = ids.includes(a.hash.slice(1));
    if (on) { a.setAttribute('aria-current', 'true'); first ??= a; } else a.removeAttribute('aria-current');
  }
  // Keep the current link in view when the row is wider than the screen.
  if (first) list.scrollTo({ left: first.offsetLeft - (list.clientWidth - first.offsetWidth) / 2, behavior: calm() ? 'instant' : 'smooth' });
}

/** Arrows show only on a side that has more links. */
function edges() {
  const max = list.scrollWidth - list.clientWidth;
  nav.querySelector('.sn-prev').hidden = list.scrollLeft < 4;
  nav.querySelector('.sn-next').hidden = list.scrollLeft > max - 4;
}

let waiting = false;
function later() {
  if (waiting) return;
  waiting = true;
  requestAnimationFrame(() => { waiting = false; stick(); update(); });
}
