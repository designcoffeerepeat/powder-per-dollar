// Official weather warnings above the section nav of a mountain page, from /api/alerts/:id.
// Nothing shows when the weather service has nothing in effect. When we could not check, or have no source
// for the country, the page says so, because an empty space would read as "no warnings".
import { ago, api, esc } from './common.js';

const REFRESH = 4 * 60_000;
const SHOWN = 3; // rows before the rest go behind a button, so the page is not pushed far down
let id = null, box = null, answer = null, checked = 0, drawn = '', slow = false;

/** Start checking for a mountain; call before the page is drawn so the two load side by side. */
export function watchAlerts(resortId) {
  id = resortId;
  check();
  // Europe's feeds can take several seconds; say so, rather than look like there are no warnings.
  setTimeout(() => { slow = true; draw(); }, 1500);
  setInterval(() => { if (!document.hidden) (Date.now() - checked >= REFRESH ? check() : draw()); }, 60_000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { draw(); if (Date.now() - checked >= REFRESH) check(); } });
}

/** Give the warnings their place on the page. Call it again after a redraw. */
export function placeAlerts(el) {
  box = el;
  drawn = '';
  draw();
}

async function check() {
  checked = Date.now();
  let next;
  try { next = await api(`/api/alerts/${encodeURIComponent(id)}`); } catch { next = { status: 'unavailable', source: answer?.source }; }
  // A failed refresh keeps the warnings already on the page; their times still take them off when they end.
  if (next.status === 'unavailable' && answer?.status === 'ok' && live(answer).length) next = { ...answer, stale: true };
  // Weather services are sometimes slow for a moment, so a failed check is tried again sooner.
  if (next.status === 'unavailable') checked = Date.now() - REFRESH + 45_000;
  answer = next;
  draw();
}

const live = (a) => a.alerts.filter((x) => Date.parse(x.until) > Date.now());

/** Times are the mountain's own, e.g. "Fri, Jan 1, 6 PM". */
const stamp = (iso, timeZone) => new Date(iso).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone }).replace(':00', '');
const zone = (iso, timeZone) => new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'short' }).formatToParts(new Date(iso)).find((p) => p.type === 'timeZoneName').value;

function when(a, timeZone) {
  const at = (iso) => stamp(iso, timeZone);
  const later = a.starts && Date.parse(a.starts) > Date.now();
  if (!a.ends) return later ? `From ${at(a.starts)} ${zone(a.starts, timeZone)}` : 'In effect now, no end time given';
  return `${later ? `${at(a.starts)} to` : 'In effect now, until'} ${at(a.ends)} ${zone(a.ends, timeZone)}`;
}

const link = (s, label) => (s?.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(label)} ↗</a>` : '');
const ICON = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5 2.5 20h19L12 3.5Z"/><path d="M12 10v4.5M12 17.2v.1"/></svg>';

/** One row per kind of warning. A service may issue the same one for several periods or areas; Details lists them all. */
function row(group, { timeZone, source }) {
  const [a] = group;
  const body = group.map((x) => `<div class="wx-part">${group.length > 1 ? `<p><b>${esc(when(x, timeZone))}</b></p>` : ''}
      ${x.text ? `<p class="wx-text"${source.language === 'Spanish' ? ' lang="es"' : ''}>${esc(x.text)}</p>` : ''}
      <p class="wx-meta">${[x.area && `Area: ${esc(x.area)}.`, x.issued && `Issued ${esc(stamp(x.issued, timeZone))} ${esc(zone(x.issued, timeZone))}.`].filter(Boolean).join(' ')}</p></div>`).join('');
  return `<li class="wx-${a.level}"><details data-key="${esc(a.title)}"><summary>${ICON}<span class="wx-what"><b>${esc(a.title)}</b><span>${esc(when(a, timeZone))}${group.length > 1 ? `, plus ${group.length - 1} more notice${group.length > 2 ? 's' : ''}` : ''}</span></span><span class="wx-more">Details</span></summary>${body}</details></li>`;
}

function html() {
  if (!answer) return slow ? '<p class="wx-none">Checking for official weather warnings...</p>' : '';
  const s = answer.source;
  const go = s ? link(s, `Check ${s.name}`) : '';
  if (answer.status === 'uncovered') return `<p class="wx-none">We have no reliable source of official weather warnings for this mountain. ${go}</p>`;
  if (answer.status !== 'ok') return `<p class="wx-none">We could not check for official weather warnings just now. ${go}</p>`;
  const list = live(answer);
  if (!list.length) return '';
  const groups = new Map();
  for (const a of list) groups.set(a.title, [...(groups.get(a.title) ?? []), a]);
  const rows = [...groups.values()].map((g) => row(g, answer));
  const more = rows.splice(SHOWN);
  return `<section class="wx" aria-label="Official weather warnings"><ul>${rows.join('')}</ul>${more.length ? `<details class="wx-rest" data-key="more"><summary>${more.length} more warning${more.length > 1 ? 's' : ''}</summary><ul>${more.join('')}</ul></details>` : ''}
    <p class="note">Issued by ${link(s, s.name)}${s.language ? `, in ${esc(s.language)}` : ''}. ${answer.stale ? 'We could not refresh this. Last checked' : 'Checked'} ${ago(answer.checkedAt)}.${s.meteoalarm ? ' Time delays between this website and the www.meteoalarm.org website are possible. For the most up-to-date information, see www.meteoalarm.org.' : ''}</p></section>`;
}

function draw() {
  if (!box) return;
  const next = html();
  if (drawn === next) return;
  const open = new Set([...box.querySelectorAll('details[open]')].map((d) => d.dataset.key));
  box.innerHTML = next;
  drawn = next;
  for (const d of box.querySelectorAll('details')) d.open = open.has(d.dataset.key);
}
