// Google Analytics 4 page views. Rules this file keeps:
// - Nothing loads from Google without a Measurement ID, away from the live address (so local runs,
//   previews and the workers.dev copy are never counted), after a "no", or with Global Privacy Control on.
// - Visitors in European time zones are asked first. Everyone can turn it on or off at /privacy.
// - One view per page load. Filters and searches that only rewrite the address are not new views.
// - Page addresses are trimmed before they are sent: no home airport, dates, group size or passes.
//   The home address and username are never sent.
// In the Google Analytics stream, keep "Enhanced measurement" off: it reads raw page and link
// addresses by itself, which would go around the trimming here.

/** From Google Analytics: Admin > Data streams > the web stream. Empty means analytics is off. */
export const MEASUREMENT_ID = 'G-HYP0RMWNY3';
export const LIVE_HOST = 'pow.mx-k.com';
/** This browser's answer: 'yes', 'no' or not set. */
const CHOICE_KEY = 'ppd-analytics';
const TITLE_WAIT = 4000; // ms

/** Only these stay in an address: which resort or area it is, and campaign tags on links to the site. */
const keepParam = (path, k) => (path === '/resort' && k === 'id') || (path === '/mountains' && k === 'region') || /^utm_[a-z_]+$/.test(k);

/** A page address on this site with everything personal taken out. */
export function cleanUrl(href) {
  const u = new URL(href);
  const path = u.pathname.replace(/(\/index)?\.html$/, '') || '/';
  const q = new URLSearchParams([...u.searchParams].filter(([k]) => keepParam(path, k))).toString();
  return u.origin + path + (q ? `?${q}` : '');
}

/** Where the visitor came from: trimmed for this site, and only the site name for any other. */
export function cleanReferrer(referrer, origin) {
  if (!referrer) return '';
  try {
    const u = new URL(referrer);
    return u.origin === origin ? cleanUrl(referrer) : `${u.origin}/`;
  } catch { return ''; }
}

/** Whether to ask before measuring: European time zones, and browsers that hide theirs. */
export function mustAsk(timeZone) {
  return !timeZone || /^(UTC|GMT|Etc\/.*|Europe\/.*|Arctic\/Longyearbyen|Atlantic\/(Azores|Canary|Faroe|Faeroe|Madeira|Reykjavik)|Africa\/Ceuta|Asia\/(Nicosia|Famagusta))$/.test(timeZone);
}

/** 'on', 'off' or 'ask'. */
export function decide({ choice, gpc, timeZone }) {
  if (choice === 'yes') return 'on';
  if (choice === 'no' || gpc) return 'off';
  return mustAsk(timeZone) ? 'ask' : 'on';
}

const available = () => /^G-[A-Z0-9]+$/.test(MEASUREMENT_ID) && location.hostname === LIVE_HOST;
const readChoice = () => { try { return localStorage.getItem(CHOICE_KEY); } catch { return null; } };
function state() {
  let timeZone = '';
  try { timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { /* ask */ }
  return decide({ choice: readChoice(), gpc: navigator.globalPrivacyControl === true, timeZone });
}

/** Resort and area pages get their name once their data loads; wait for it so reports can tell them apart. */
function titleReady() {
  const { pathname, search } = location;
  if (!/^\/resort(\.html)?$/.test(pathname) && !new URLSearchParams(search).get('region')) return Promise.resolve();
  const first = document.querySelector('title')?.textContent;
  return new Promise((done) => {
    const seen = new MutationObserver(() => { if (document.title !== first) finish(); });
    const timer = setTimeout(finish, TITLE_WAIT);
    function finish() { seen.disconnect(); clearTimeout(timer); done(); }
    seen.observe(document.head, { childList: true, subtree: true, characterData: true });
  });
}

let started = false;
function start() {
  window[`ga-disable-${MEASUREMENT_ID}`] = false;
  if (started) return;
  started = true;
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); } // Google's tag needs the arguments object itself
  gtag('consent', 'default', { analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
  // These go in 'set', before 'js'. Google's tag ignores them in 'config' (checked Dec 2026): it then
  // sends the full page address and an extra page view.
  gtag('set', {
    send_page_view: false,
    page_location: cleanUrl(location.href),
    page_referrer: cleanReferrer(document.referrer, location.origin),
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    cookie_domain: LIVE_HOST, // not all of mx-k.com, which has other sites
    cookie_flags: 'SameSite=Lax;Secure',
  });
  gtag('js', new Date());
  gtag('config', MEASUREMENT_ID);
  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${MEASUREMENT_ID}`;
  document.head.append(s);
  titleReady().then(() => gtag('event', 'page_view', { page_title: document.title }));
}

function stop() {
  window[`ga-disable-${MEASUREMENT_ID}`] = true;
  for (const name of ['_ga', `_ga_${MEASUREMENT_ID.slice(2)}`]) {
    for (const domain of ['', `; domain=${LIVE_HOST}`]) document.cookie = `${name}=; path=/; max-age=0${domain}`;
  }
}

function choose(answer) {
  try { localStorage.setItem(CHOICE_KEY, answer); } catch { /* storage blocked: applies to this page only */ }
  document.querySelector('.ask-analytics')?.remove();
  if (answer === 'yes') start(); else stop();
  drawControl(answer === 'yes');
}

function ask() {
  const box = document.createElement('section');
  box.className = 'ask-analytics';
  box.setAttribute('aria-label', 'Analytics choice');
  box.innerHTML = `<p>Can we count your visit with Google Analytics? It uses cookies and helps us see which pages are useful. <a href="/privacy#analytics">Privacy</a></p>
    <div><button type="button" data-answer="no">No thanks</button><button type="button" data-answer="yes">Allow</button></div>`;
  box.addEventListener('click', (e) => {
    const answer = e.target.closest('button')?.dataset.answer;
    if (answer) choose(answer);
  });
  document.body.append(box);
}

/** The on/off switch on the privacy page. */
function drawControl(on) {
  const box = document.getElementById('analytics-choice');
  if (!box) return;
  box.innerHTML = available()
    ? `<p role="status">Google Analytics is <b>${on ? 'on' : 'off'}</b> in this browser.</p><button type="button">Turn it ${on ? 'off' : 'on'}</button>`
    : '<p>Google Analytics is not running at this address.</p>';
  box.querySelector('button')?.addEventListener('click', () => choose(on ? 'no' : 'yes'));
}

if (typeof document !== 'undefined') {
  const now = available() ? state() : 'off';
  if (now === 'on') start();
  if (now === 'ask') ask();
  drawControl(now === 'on');
}
