// Account area: log in or sign up, then a card grid of your saved mountains with terrain open,
// the next days of weather, webcams, forecasts and each resort's own website. The admin (mxk)
// also gets visitor stats (stats.js) and a list of every account with a delete button.
import { $, ago, api, errorBox, esc, fmtDate, fmtDay, locTag, metric, snow, snowShort, temp, passBadges } from './common.js';
import { directionsLink } from './directions.js';
import { addressHtml, tripQuery, prefsHtml, wireAddress, wirePrefs } from './finder.js';
import { accountGone, signOut, syncSettings } from './settings.js';
import { showStats } from './stats.js';
import { terrainHero } from './terrain.js';

const main = $('#main');
const shown = () => main.classList.remove('loading');
let me = null; // the logged in account
let info = { maxAccounts: 100, admin: 'mxk' };
let resorts = []; // every mountain, for the add box

/** JSON request to the account API; throws with the server's message. */
async function send(method, path, body) {
  const res = await fetch(path, { method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body), credentials: 'same-origin' });
  const out = await res.json().catch(() => null);
  if (!res.ok || !out) throw new Error(out?.error || 'Powdayz did not answer. This is on our side, so please try again in a minute.');
  return out;
}

const params = new URLSearchParams(location.search);
/** A mountain to save right after logging in, from a resort page's Save button. */
const pendingSave = params.get('save');

// ---------- Logged out: log in or create an account ----------

function authView(mode = 'login', message = '') {
  const signup = mode === 'signup';
  const saving = pendingSave && resorts.find((r) => r.id === pendingSave);
  shown();
  main.innerHTML = `
    <div class="sec-head"><h1 class="hl">My mountains</h1><p>${saving ? `Log in or create an account to save <b>${esc(saving.name)}</b>.` : 'Save your favorite mountains and see terrain open, the forecast, webcams and each resort\'s website in one place.'}</p></div>
    <section class="panel auth-panel">
      <div class="tabs auth-tabs" role="tablist">
        <button type="button" role="tab" data-mode="login" aria-pressed="${!signup}" aria-selected="${!signup}">Log in</button>
        <button type="button" role="tab" data-mode="signup" aria-pressed="${signup}" aria-selected="${signup}">Create account</button>
      </div>
      <form class="auth-form" id="auth" novalidate>
        <label>Username<input name="username" autocomplete="username" autocapitalize="none" spellcheck="false" required minlength="3" maxlength="24" /></label>
        <label>Password<input name="password" type="password" autocomplete="${signup ? 'new-password' : 'current-password'}" required minlength="${signup ? 10 : 1}" maxlength="200" /></label>
        ${signup ? `<div class="field"><div class="label-row"><label for="accessCode">Access code</label><span class="hint-wrap"><button type="button" class="label-hint" aria-describedby="access-tip" aria-expanded="false">contact MxK</button><span class="hint-tip" id="access-tip" role="tooltip">This site is in beta. Access is only available to select users. Contact the admin for access.</span></span></div><input id="accessCode" name="accessCode" autocomplete="off" autocapitalize="none" spellcheck="false" required maxlength="200" /></div>
        <p class="note">Usernames are 3 to 24 letters, numbers, dots, dashes or underscores. Passwords need at least 10 characters. You need an access code from the Powdayz admin to create an account. Powdayz has room for ${info.maxAccounts} accounts. We do not ask for your email, so write your password down: there is no reset link.</p>` : ''}
        <p class="form-msg" role="alert">${esc(message)}</p>
        <button type="submit">${signup ? 'Create account' : 'Log in'}</button>
      </form>
    </section>`;
  main.querySelectorAll('.auth-tabs button').forEach((b) => b.addEventListener('click', () => authView(b.dataset.mode)));
  const form = $('#auth');
  const hint = form.querySelector('.hint-wrap');
  if (hint) {
    const btn = hint.querySelector('button');
    const setOpen = (open) => { hint.classList.toggle('open', open); btn.setAttribute('aria-expanded', String(open)); };
    btn.addEventListener('click', () => setOpen(!hint.classList.contains('open')));
    btn.addEventListener('keydown', (e) => { if (e.key === 'Escape') { setOpen(false); hint.classList.add('dismissed'); } });
    btn.addEventListener('blur', () => { setOpen(false); hint.classList.remove('dismissed'); });
    hint.addEventListener('mouseleave', () => hint.classList.remove('dismissed'));
  }
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = form.querySelector('button[type=submit]');
    btn.disabled = true;
    const body = { username: form.username.value, password: form.password.value };
    if (signup) body.accessCode = form.accessCode.value;
    try {
      me = (await send('POST', `/api/account/${signup ? 'signup' : 'login'}`, body)).account;
      await savePending();
      await syncSettings().catch(() => {}); // bring in the account's settings, or save this browser's to a new account
      location.replace(`/account${location.hash}`);
      if (location.hash) location.reload(); // a # address alone does not load the page again
    } catch (err) {
      form.querySelector('.form-msg').textContent = err.message;
      btn.disabled = false;
    }
  });
  form.username.focus();
}

async function savePending() {
  if (pendingSave && !me.favorites.includes(pendingSave)) {
    try { me = (await send('POST', `/api/account/favorites/${encodeURIComponent(pendingSave)}`)).account; } catch { /* unknown id: ignore */ }
  }
}

async function afterLogin() {
  await savePending();
  if (pendingSave) history.replaceState(null, '', location.pathname);
  await homeView();
  showAccountSection();
}

/** The settings panel's "Account settings" link opens /account#account; the admin can use /account#stats. */
function showAccountSection() {
  if (['#account', '#stats'].includes(location.hash)) document.getElementById(location.hash.slice(1))?.scrollIntoView({ block: 'start' });
}
window.addEventListener('hashchange', showAccountSection);

// ---------- Logged in: saved mountains ----------

const dayName = (iso, i) => (i === 0 ? 'Today' : fmtDate(iso).split(',')[0]);

/** One or two plain sentences on how the mountain looks right now and this week. */
function summary(m) {
  if (m.season?.closedNow) return `Closed for the season. It usually runs ${fmtDay(m.season.opens)} to ${fmtDay(m.season.closes)}.`;
  if (m.last72hCm == null) return 'No snow data for this mountain yet.';
  const some = (cm) => cm != null && !/^0 /.test(snow(cm)); // rounds to at least 1 in. (or 1 cm)
  const today = m.forecast[0]?.date;
  const storm = m.storm && m.storm.date !== today ? m.storm : null; // today's snow is already in "last 3 days"
  const parts = [];
  parts.push(some(m.last72hCm) ? `${snow(m.last72hCm)} of new snow in the last 3 days.` : 'No new snow in the last 3 days.');
  if (some(m.next7dCm)) {
    parts.push(`${snow(m.next7dCm)} expected over the next 7 days${storm ? `, most of it ${fmtDate(storm.date).split(',')[0]} (${snow(storm.cm)})` : ''}.`);
  } else parts.push('Dry week ahead.');
  if (m.rainNext7d) parts.push('Rain is possible.');
  const base = [m.depthCm != null ? `Base ${snow(m.depthCm)}` : '', m.pctOfNormal != null ? `season at ${m.pctOfNormal}% of normal` : ''].filter(Boolean).join(', ');
  if (base) parts.push(base + '.');
  return parts.join(' ');
}

function forecastStrip(m) {
  if (!m.forecast.length) return '<p class="note">No forecast loaded yet.</p>';
  return `<ol class="fav-days" aria-label="Next ${m.forecast.length} days at mid-mountain">${m.forecast.map((d, i) => {
    const cm = d.snowCm ?? 0;
    const shown = d.snowCm == null ? 'n/a' : cm < 0.5 ? snowShort(0) : snowShort(metric() ? Math.max(1, cm) : Math.max(2.54, cm));
    return `<li class="${cm >= 15 ? 'powder' : ''}"><span>${esc(dayName(d.date, i))}</span><b>${shown}</b><small>${temp(d.tmaxC)}${(d.rainMm ?? 0) >= 2 ? ', rain' : ''}</small></li>`;
  }).join('')}</ol>`;
}

const chip = (l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener"${l.note ? ` title="${esc(l.note)}"` : ''}>${esc(l.label)}</a>`;

function card(m, checkedAt, trip) {
  const passes = passBadges(m);
  const page = `/resort?id=${encodeURIComponent(m.id)}&${trip}`;
  const n = esc(m.name);
  return `<article class="fav-card" data-id="${esc(m.id)}" data-name="${n}">
    <div class="fav-head">
      <h3><a href="${page}">${n}</a></h3>
      <div class="fav-tools">
        <span class="fav-drag" draggable="true" title="Drag to move" aria-hidden="true"></span>
        <button type="button" class="fav-move" data-move="-1" aria-label="Move ${n} earlier" title="Move earlier"></button>
        <button type="button" class="fav-move" data-move="1" aria-label="Move ${n} later" title="Move later"></button>
        <button type="button" class="fav-remove" data-remove="${esc(m.id)}" aria-label="Remove ${n} from my mountains" title="Remove">&times;</button>
      </div>
    </div>
    <div class="loc-row">${locTag(m)} <span class="badges">${passes}${m.storm ? `<span class="badge storm">Storm ${esc(fmtDate(m.storm.date).split(',')[0])}</span>` : ''}${m.rainNext7d ? '<span class="badge warn">Rain risk</span>' : ''}</span></div>
    <p class="fav-summary">${esc(summary(m))}</p>
    <div class="fav-sec"><h4>Terrain open</h4>${terrainHero(m.terrain, checkedAt, { season: m.season }) || '<p class="note">No lift and trail report yet.</p>'}</div>
    <div class="fav-sec"><h4>Upcoming weather</h4>${forecastStrip(m)}</div>
    <div class="fav-sec"><h4>Webcams</h4><div class="fav-links">${m.webcams.map(chip).join('') || '<span class="note">None listed</span>'}</div></div>
    <div class="fav-sec"><h4>Forecasts</h4><div class="fav-links">${m.forecasts.map(chip).join('')}</div></div>
    <div class="fav-foot">
      <a class="fav-site" href="${esc(m.website)}" target="_blank" rel="noopener">Official website</a>
      ${directionsLink(m.directions)}
      <a href="${page}">Full details and trip prices</a>
    </div>
  </article>`;
}

async function renderCards() {
  const grid = $('#fav-grid');
  if (!me.favorites.length) {
    grid.innerHTML = '<div class="empty">You have not saved any mountains yet. Add one above, or press Save on any mountain\'s page.</div>';
    $('#fav-meta').textContent = '';
    return;
  }
  grid.setAttribute('aria-busy', 'true');
  try {
    const d = await api(`/api/cards?ids=${me.favorites.map(encodeURIComponent).join(',')}`);
    const trip = tripQuery();
    grid.innerHTML = d.cards.map((m) => card(m, d.terrainCheckedAt, trip)).join('');
    $('#fav-meta').textContent = `${d.cards.length} saved. Snow data updated ${ago(d.generatedAt)}${d.terrainCheckedAt ? `, lift reports checked ${ago(d.terrainCheckedAt)}` : ''}`;
  } catch (e) {
    grid.innerHTML = errorBox('Could not load your mountains.', e);
  }
  grid.removeAttribute('aria-busy');
}

function addBox() {
  const saved = new Set(me.favorites);
  return `<form class="fav-add" id="fav-add">
    <label for="fav-input">Add a mountain</label>
    <div class="fav-add-row">
      <input id="fav-input" list="fav-options" placeholder="Start typing, e.g. Zermatt" autocomplete="off" />
      <datalist id="fav-options">${resorts.filter((r) => !saved.has(r.id)).map((r) => `<option value="${esc(r.name)}">${esc(r.regionLabel)}</option>`).join('')}</datalist>
      <button type="submit">Add</button>
    </div>
    <p class="form-msg" role="alert"></p>
  </form>`;
}

async function homeView() {
  shown();
  main.innerHTML = `
    <div class="sec-head"><h1 class="hl">My mountains</h1><p>Hi ${esc(me.username)}. Your saved mountains with terrain open, the next 5 days of weather, webcams and each resort's website.${me.admin ? ' <a href="#stats">See visitor stats</a>' : ''}</p></div>
    ${addBox()}
    <p class="meta mtn-meta"><span id="fav-meta"></span> <span class="fav-hint">Drag a card by its grip, or use the arrows, to change the order.</span> <span id="fav-status" class="sr-only" role="status"></span></p>
    <div class="fav-grid" id="fav-grid"><div class="empty">Loading your mountains...</div></div>
    <div class="grid2 acct-settings">
      <section class="panel" id="account"><h2>Account</h2>
        <p>Logged in as <b>${esc(me.username)}</b>${me.admin ? ' (admin)' : ''} since ${esc(new Date(me.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }))}.</p>
        <div class="acct-prefs" id="acct-prefs">${addressHtml('acct')}${prefsHtml('acct')}</div>
        <p class="note">Also in the settings (gear) menu at the top of every page. Saved to your account, so they are the same on every device you log in on.</p>
        <button type="button" id="logout">Log out</button>
      </section>
      <section class="panel"><h2>Change password</h2>
        <form class="auth-form" id="pw">
          <label>Current password<input name="current" type="password" autocomplete="current-password" required /></label>
          <label>New password<input name="password" type="password" autocomplete="new-password" required minlength="10" /></label>
          <p class="form-msg" role="alert"></p>
          <button type="submit">Change password</button>
        </form>
      </section>
    </div>
    ${me.admin ? '<section class="panel" id="stats"><h2>Admin: visitors</h2><div id="admin-stats"><p class="note">Loading visitor stats...</p></div></section><section class="panel" id="admin"><h2>Admin: accounts</h2><div id="admin-list"><p class="note">Loading accounts...</p></div></section>' : `
    <section class="panel danger"><h2>Delete my account</h2>
      <form class="auth-form inline" id="del">
        <p class="note">This removes your account, saved mountains and saved settings for good.</p>
        <label>Password<input name="password" type="password" autocomplete="current-password" required /></label>
        <p class="form-msg" role="alert"></p>
        <button type="submit">Delete my account</button>
      </form>
    </section>`}`;

  wireReorder($('#fav-grid'));

  $('#fav-grid').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-remove]');
    if (!b) return;
    b.disabled = true;
    const before = [...me.favorites];
    try {
      me = (await send('DELETE', `/api/account/favorites/${encodeURIComponent(b.dataset.remove)}`)).account;
      const gone = b.closest('.fav-card');
      $('#fav-grid .fav-undo')?.remove(); // only the latest removal can be undone
      gone.insertAdjacentHTML('afterend', `<div class="fav-undo" role="status"><span>${esc(gone.dataset.name)} removed.</span><button type="button" data-undo>Undo</button></div>`);
      const row = gone.nextElementSibling;
      gone.remove();
      row.querySelector('button').addEventListener('click', () => undoRemove(row, b.dataset.remove, before));
      row.querySelector('button').focus();
      $('#fav-add').outerHTML = addBox();
      wireAddBox();
    } catch (err) { b.disabled = false; alertIn(b.closest('.fav-card'), err.message); }
  });

  wireAddress($('#acct-prefs'));
  wirePrefs($('#acct-prefs'));

  $('#logout').addEventListener('click', async () => {
    await signOut();
    location.replace('/account');
  });

  const pw = $('#pw');
  pw.addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = pw.querySelector('.form-msg');
    try {
      await send('POST', '/api/account/password', { current: pw.current.value, password: pw.password.value });
      pw.reset();
      msg.textContent = 'Password changed. Other devices are logged out.';
    } catch (err) { msg.textContent = err.message; }
  });

  const del = $('#del');
  if (del) del.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = del.querySelector('button');
    if (btn.dataset.armed !== '1') { btn.dataset.armed = '1'; btn.textContent = 'Press again to delete for good'; return; }
    try {
      await send('DELETE', '/api/account', { password: del.password.value });
      accountGone();
      me = null;
      authView('signup', 'Your account was deleted.');
    } catch (err) { del.querySelector('.form-msg').textContent = err.message; btn.dataset.armed = ''; btn.textContent = 'Delete my account'; }
  });

  wireAddBox();
  if (me.admin) {
    showStats($('#admin-stats'), send);
    loadAdmin();
  }
  await renderCards();
}

/** The add box is redrawn after each change, so its submit handler is wired again here. */
function wireAddBox() {
  const add = $('#fav-add');
  if (add.dataset.wired) return;
  add.dataset.wired = '1';
  add.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = add.querySelector('input').value.trim().toLowerCase();
    const r = resorts.find((x) => x.name.toLowerCase() === text) ?? (text ? resorts.find((x) => x.name.toLowerCase().startsWith(text)) : null);
    const msg = add.querySelector('.form-msg');
    if (!r) { msg.textContent = 'Pick a mountain from the list.'; return; }
    if (me.favorites.includes(r.id)) { msg.textContent = `${r.name} is already saved.`; return; }
    try {
      me = (await send('POST', `/api/account/favorites/${encodeURIComponent(r.id)}`)).account;
      add.outerHTML = addBox();
      wireAddBox();
      await renderCards();
      $('#fav-input').focus();
    } catch (err) { msg.textContent = err.message; }
  });
}

// ---------- Rearranging cards ----------
// Drag a card by its grip (mouse), or use the arrow buttons (keyboard, phones). The new order is saved.

let saveTimer = null;
function saveOrder(grid) {
  const ids = [...grid.querySelectorAll('.fav-card')].map((c) => c.dataset.id);
  me = { ...me, favorites: ids };
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    try {
      me = (await send('PUT', '/api/account/favorites', { ids })).account;
      $('#fav-status').textContent = 'Order saved.';
    } catch (err) {
      $('#fav-status').textContent = `Could not save the order: ${err.message}`;
    }
  }, 400);
}

function wireReorder(grid) {
  let dragged = null;
  grid.addEventListener('click', (e) => {
    const b = e.target.closest('[data-move]');
    if (!b) return;
    const cardEl = b.closest('.fav-card');
    const step = Number(b.dataset.move);
    const other = step < 0 ? cardEl.previousElementSibling : cardEl.nextElementSibling;
    if (!other?.classList.contains('fav-card')) return;
    if (step < 0) other.before(cardEl); else other.after(cardEl);
    b.focus();
    const pos = [...grid.children].indexOf(cardEl) + 1;
    $('#fav-status').textContent = `${cardEl.dataset.name} moved to position ${pos}.`;
    saveOrder(grid);
  });
  // Only the grip is draggable, so text and links in the card still work normally.
  grid.addEventListener('dragstart', (e) => {
    if (!e.target.closest?.('.fav-drag')) return;
    dragged = e.target.closest('.fav-card');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', dragged.dataset.id);
    e.dataTransfer.setDragImage(dragged, 40, 40);
    requestAnimationFrame(() => dragged?.classList.add('dragging'));
  });
  grid.addEventListener('dragover', (e) => {
    if (!dragged) return;
    e.preventDefault();
    const over = e.target.closest('.fav-card');
    if (!over || over === dragged) return;
    const r = over.getBoundingClientRect();
    const sameRow = Math.abs(r.top - dragged.getBoundingClientRect().top) < r.height / 2;
    const after = sameRow ? e.clientX > r.left + r.width / 2 : e.clientY > r.top + r.height / 2;
    if (after) over.after(dragged); else over.before(dragged);
  });
  grid.addEventListener('drop', (e) => { if (dragged) e.preventDefault(); });
  grid.addEventListener('dragend', () => {
    if (!dragged) return;
    dragged.classList.remove('dragging');
    dragged = null;
    saveOrder(grid);
  });
}

/** Save a just removed mountain again, in its old place. */
async function undoRemove(row, id, before) {
  const btn = row.querySelector('button');
  btn.disabled = true;
  try {
    me = (await send('POST', `/api/account/favorites/${encodeURIComponent(id)}`)).account;
    const ids = [...before.filter((x) => me.favorites.includes(x)), ...me.favorites.filter((x) => !before.includes(x))];
    me = (await send('PUT', '/api/account/favorites', { ids })).account;
    $('#fav-add').outerHTML = addBox();
    wireAddBox();
    await renderCards();
    $(`#fav-grid [data-remove="${id}"]`)?.focus();
  } catch (err) { btn.disabled = false; alertIn(row, err.message); }
}

function alertIn(el, text) {
  let p = el.querySelector('.form-msg');
  if (!p) { p = document.createElement('p'); p.className = 'form-msg'; p.setAttribute('role', 'alert'); el.append(p); }
  p.textContent = text;
}

// ---------- Admin ----------

function adminTable(d) {
  const rows = d.accounts.map((a) => `<tr><td>${esc(a.username)}${a.admin ? ' <span class="badge">admin</span>' : ''}</td><td>${esc(new Date(a.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }))}</td><td class="num">${a.saved}</td>
    <td class="num">${a.admin ? '' : `<button type="button" class="small-btn" data-del="${esc(a.username)}">Delete</button>`}</td></tr>`).join('');
  return `<p><b>${d.accounts.length} of ${d.max}</b> accounts used.</p>
    <table class="admin-table"><thead><tr><th>Username</th><th>Created</th><th class="num">Saved</th><th class="num"><span class="sr-only">Actions</span></th></tr></thead><tbody>${rows}</tbody></table>
    <p class="form-msg" role="alert"></p>`;
}

async function loadAdmin() {
  const box = $('#admin-list');
  const draw = (d) => {
    box.innerHTML = adminTable(d);
  };
  try { draw(await send('GET', '/api/admin/accounts')); } catch (e) { box.innerHTML = `<p class="error">${esc(e.message)}</p>`; return; }
  box.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-del]');
    if (!b) return;
    // First press asks, second press deletes. No pop-up dialogs.
    if (b.dataset.armed !== '1') {
      box.querySelectorAll('[data-armed="1"]').forEach((x) => { x.dataset.armed = ''; x.textContent = 'Delete'; });
      b.dataset.armed = '1';
      b.textContent = `Delete ${b.dataset.del}?`;
      return;
    }
    b.disabled = true;
    try { draw(await send('DELETE', `/api/admin/accounts/${encodeURIComponent(b.dataset.del)}`)); } catch (err) { box.querySelector('.form-msg').textContent = err.message; b.disabled = false; }
  });
}

// ---------- Start ----------

async function init() {
  try {
    const [acct, list] = await Promise.all([send('GET', '/api/account'), api('/api/resorts')]);
    info = acct;
    me = acct.account;
    resorts = list.resorts;
  } catch (e) {
    shown();
    main.innerHTML = errorBox('Could not load your account.', e, ['/mountains', 'See all mountains']);
    return;
  }
  if (me) await afterLogin();
  else authView(params.get('mode') === 'signup' ? 'signup' : 'login');
}
init();
