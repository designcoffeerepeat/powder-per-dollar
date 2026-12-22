// Admin only: visitor stats at the top of the admin area. People come from Google Analytics and
// probable bots from the site's own count (src/lib/bots.ts); /api/admin/stats sends both, to mxk only.
import { ago, esc } from './common.js';

const REFRESH = 60_000;
const n = (x) => Number(x ?? 0).toLocaleString('en-US');
const plural = (x, one, many) => `${n(x)} ${x === 1 ? one : many}`;

/** "2026122214" to "2 PM"; "20261222" to "Dec 22". */
const hourName = (h) => { const x = Number(h.slice(8)); return `${x % 12 || 12} ${x < 12 ? 'AM' : 'PM'}`; };
const dayName = (d) => new Date(Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6, 8))).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const pageName = (t) => t.replace(/\s*[·|]\s*Powdayz\s*$/, '') || '(no title)';
const DEVICES = { mobile: 'Phone', desktop: 'Computer', tablet: 'Tablet', 'smart tv': 'TV' };

const figure = (who, value, note) => `<div class="stat-fig ${who}"><dt>${who === 'people' ? 'People' : 'Probable bots'}</dt><dd>${value == null ? '<span class="stat-none">Not available</span>' : n(value)}</dd><p>${note}</p></div>`;

function headline(people, bots) {
  const p = people.error ? null : people;
  const b = bots.error ? null : bots;
  return `<div class="stat-top">
    <section class="stat-card"><h3>On the site now</h3><dl>
      ${figure('people', p?.now5, p ? `in the last 5 minutes, ${n(p.now30)} in the last 30` : 'needs Google Analytics')}
      ${figure('bots', b?.now5, b ? `in the last 5 minutes, ${n(b.now30)} in the last 30` : 'not counted here')}
    </dl></section>
    <section class="stat-card"><h3>Past 24 hours</h3><dl>
      ${figure('people', p?.day.people, p ? `unique people, ${n(p.day.newPeople)} new` : 'needs Google Analytics')}
      ${figure('bots', b?.day, b ? `unique bots, ${n(b.week)} in 7 days` : 'not counted here')}
    </dl></section>
  </div>`;
}

/** One series of bars with a value on hover, focus or tap, and the same numbers in a table below. */
function bars(id, title, note, rows, name, every) {
  const max = Math.max(1, ...rows.map((r) => r.people));
  return `<section class="stat-block wide"><h3>${title}</h3><p class="note">${note}</p>
    <div class="stat-bars" id="${id}" style="--n:${rows.length}">
      <span class="stat-max" aria-hidden="true">${n(max)}</span>
      ${rows.map((r, i) => `<button type="button" class="stat-bar" aria-label="${esc(name(r))}: ${plural(r.people, 'person', 'people')}, ${plural(r.views, 'page view', 'page views')}"><i style="height:${(r.people / max) * 100}%"></i><span class="stat-tip" aria-hidden="true"><b>${plural(r.people, 'person', 'people')}</b>${esc(name(r))}<br>${plural(r.views, 'page view', 'page views')}</span>${(rows.length - 1 - i) % every === 0 ? `<small aria-hidden="true">${esc(name(r))}</small>` : ''}</button>`).join('')}
    </div>
    <details><summary>Show as a table</summary><table><thead><tr><th>${id === 'stat-hours' ? 'Hour' : 'Day'}</th><th class="num">People</th><th class="num">Page views</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${esc(name(r))}</td><td class="num">${n(r.people)}</td><td class="num">${n(r.views)}</td></tr>`).join('')}</tbody></table></details>
  </section>`;
}

const table = (title, head, rows, empty = 'Nothing yet.') => `<section class="stat-block"><h3>${title}</h3>${rows.length
  ? `<table><thead><tr>${head.map((h, i) => `<th${i ? ' class="num"' : ''}>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((v, i) => `<td${i ? ' class="num"' : ''}>${esc(typeof v === 'number' ? n(v) : v)}</td>`).join('')}</tr>`).join('')}</tbody></table>`
  : `<p class="note">${empty}</p>`}</section>`;

function details(people, bots) {
  const parts = [];
  if (!people.error) {
    parts.push(
      '<h3 class="stat-group">People</h3><div class="stat-grid">',
      bars('stat-hours', 'By hour, past 24 hours', `${plural(people.day.visits, 'visit', 'visits')} and ${plural(people.day.views, 'page view', 'page views')}. New York time.`, people.hours, (r) => hourName(r.hour), 6),
      bars('stat-days', 'By day, past 2 weeks', 'Unique people each day.', people.days, (r) => dayName(r.date), 4),
      table('Being viewed now', ['Page', 'People'], people.nowPages.map((r) => [pageName(r.name), r.people]), 'Nobody in the last 30 minutes.'),
      table('Top pages, 24 hours', ['Page', 'People', 'Views'], people.pages.map((r) => [pageName(r.name), r.people, r.views])),
      table('Where they came from, 24 hours', ['Source', 'People'], people.sources.map((r) => [r.name === '(direct)' ? 'Typed or bookmarked' : r.name, r.people])),
      table('Countries, 24 hours', ['Country', 'People'], people.countries.map((r) => [r.name, r.people])),
      table('Devices, 24 hours', ['Device', 'People'], people.devices.map((r) => [DEVICES[r.name] ?? r.name, r.people])),
      '</div>',
    );
  }
  if (!bots.error) {
    parts.push(
      '<h3 class="stat-group">Probable bots</h3><div class="stat-grid">',
      table('Kinds, 24 hours', ['Kind', 'Bots'], bots.kinds.map((r) => [r.label, r.count]), 'No bots seen yet.'),
      table('Which ones, 24 hours', ['Bot', 'Count', 'Last seen'], bots.names.map((r) => [r.name, r.count, ago(r.lastSeen)]), 'No bots seen yet.'),
      '</div>',
    );
  }
  return parts.join('');
}

const about = `<details class="stat-about"><summary>How these are counted</summary><ul>
  <li><b>People</b> are Google Analytics users, counted once per browser. European visitors who did not allow analytics, and anyone who blocks it, are missing, so the real number is higher.</li>
  <li><b>On the site now</b> means active in the last 5 minutes, and Google can take a few minutes to show someone.</li>
  <li><b>Past 24 hours</b> can run 2 to 6 hours behind, because that is how long Google takes to process its standard reports.</li>
  <li><b>Probable bots</b> are an estimate from this site, not a Google number: requests that name a bot or script, come from a rented server, or claim to be a browser but do not act like one. A search engine such as Googlebot counts once.</li>
  <li>Google leaves known bots out of the people count but does not say how many. A bot that runs a full browser can still be counted as a person.</li>
</ul></details>`;

function draw(box, d) {
  // Keep what the admin opened or is reading open across refreshes.
  const open = [...box.querySelectorAll('details')].map((x) => x.open);
  const focused = [...box.querySelectorAll('button')].indexOf(document.activeElement);
  const problems = [d.people.error, d.bots.error].filter(Boolean).map((m) => `<p class="stat-problem">${esc(m)}</p>`).join('');
  box.innerHTML = `${headline(d.people, d.bots)}${problems}<p class="note stat-when">Updated ${esc(new Date(d.checkedAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }))}. Refreshes every minute.</p>${details(d.people, d.bots)}${about}`;
  const now = box.querySelectorAll('details');
  if (now.length === open.length) now.forEach((x, i) => { x.open = open[i]; });
  if (focused >= 0) box.querySelectorAll('button')[focused]?.focus({ preventScroll: true });
}

/** Loads the stats into the box and refreshes them while the page is in view. */
export function showStats(box, send) {
  let at = 0, busy = false;
  const load = async () => {
    if (busy || document.hidden || Date.now() - at < REFRESH - 1000) return;
    busy = true;
    at = Date.now();
    try { draw(box, await send('GET', '/api/admin/stats')); } catch (e) {
      if (!box.querySelector('.stat-top')) box.innerHTML = `<p class="error">${esc(e.message)}</p>`;
      else box.querySelector('.stat-when').textContent = `Could not refresh: ${e.message}`;
    }
    busy = false;
  };
  load();
  setInterval(load, REFRESH);
  document.addEventListener('visibilitychange', load);
}
