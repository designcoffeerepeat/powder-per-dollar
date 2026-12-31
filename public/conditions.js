import { esc, metric } from './common.js';
import { monthHtml } from './month.js';

const linkList = (links) =>
  `<ul class="clinks">${links.map((l) => `<li><a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a>${l.note ? ` <span class="note">${esc(l.note)}</span>` : ''}</li>`).join('')}</ul>`;


/** The resort's own live streams, with YouTube's latest still of the stream where there is a current one. The player loads only when pressed. */
function liveCamsHtml(name, cams) {
  const cards = cams.map((c) => {
    const height = c.elevationFt ? (metric() ? `${Math.round(c.elevationFt * 0.3048).toLocaleString()} m` : `${c.elevationFt.toLocaleString()} ft`) : '';
    return `<li><div class="live-cam-frame"><button type="button" data-cam="${esc(c.embed)}" data-title="${esc(`${name} ${c.name} live cam`)}" aria-label="Play the ${esc(c.name)} live cam">${c.still ? `<img src="${esc(c.still)}" alt="" loading="lazy" width="640" height="480">` : ''}<span class="live-cam-play"><span aria-hidden="true">&#9654;</span> Play live</span></button></div>
        <b>${esc(c.name)}</b>${height ? ` <span class="note">${height}</span>` : ''}</li>`;
  }).join('');
  const host = cams.some((c) => c.embed.includes('camstreamer.com')) ? 'YouTube or CamStreamer' : 'YouTube';
  return `<ul class="live-cams">${cards}</ul>
        <p class="note">These are ${esc(name)}'s own live streams, played by ${host}. ${cams.some((c) => c.still) ? 'The pictures are usually a few minutes old, so press play to see it live. ' : ''}If one is down, try the official cams link below.</p>`;
}

// No still (the stream is down or has a new id): fall back to the plain tile. YouTube answers with a
// 120 px wide gray placeholder, which counts as a load. Neither event bubbles, so capture them.
for (const type of ['load', 'error']) {
  document.addEventListener(type, (e) => {
    if (e.target.matches?.('.live-cam-frame img') && e.target.naturalWidth <= 120) e.target.remove();
  }, true);
}

document.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-cam]');
  if (!btn) return;
  const frame = document.createElement('iframe');
  frame.src = btn.dataset.cam;
  frame.title = btn.dataset.title;
  frame.allow = 'autoplay; fullscreen; encrypted-media; picture-in-picture';
  frame.referrerPolicy = 'strict-origin-when-cross-origin';
  btn.replaceWith(frame);
  frame.focus();
});

/** The 30-day forecast and webcam panels for a resort page. */
export function conditionsHtml(d) {
  const c = d.conditions;
  if (!c) return '';
  const cams = d.liveCams ?? [];
  return `${monthHtml(d, linkList(c.forecasts))}
      <section class="panel" id="webcams"><h2>Live webcams</h2>
        <p class="note">See the snow and the crowds for yourself before you book.</p>
        ${cams.length ? liveCamsHtml(d.resort.name, cams) : ''}
        ${linkList(c.webcams)}
      </section>`;
}
