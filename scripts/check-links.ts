// Open every booking link for a sample trip in a real browser and report where it lands.
// Usage: npx tsx scripts/check-links.ts   (needs Playwright's Chromium)
// Many travel sites show bot checks to cloud browsers, so a "blocked" row is not a broken link;
// look for "not found", a redirect to the home page, or lost dates.
import { chromium } from 'playwright';
import { RESORT_BY_ID } from '../src/data/resorts';
import { deepLinks } from '../src/lib/links';
import { addDays } from '../src/lib/dates';

const start = addDays(new Date().toISOString().slice(0, 10), 30);
// One North American and one European trip; `place` is what a correct landing page should mention.
const trips = [
  { links: deepLinks(RESORT_BY_ID.alta, 'JFK', 'SLC', start, 4, 3), place: /salt lake|slc|sandy/i },
  { links: deepLinks(RESORT_BY_ID.chamonix, 'JFK', 'GVA', start, 4, 3), place: /chamonix|geneva|gen[eè]ve|gva/i },
];
const BLOCK = /captcha|are you a (human|robot)|bot or not|access denied|unusual traffic|verify (that )?you are|press & hold|blocked|security\/check/i;

const browser = await chromium.launch();
const ctx = await browser.newContext({ locale: 'en-US', userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36' });
let broken = 0;
for (const { links, place } of trips) for (const l of links) {
  const page = await ctx.newPage();
  let row: string;
  try {
    const res = await page.goto(l.url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(4000);
    const text = (await page.locator('body').innerText().catch(() => '')).slice(0, 20000);
    const title = await page.title();
    const status = res?.status() ?? 0;
    const blocked = status === 429 || BLOCK.test(title + ' ' + page.url() + ' ' + text.slice(0, 2000));
    const notFound = status === 404 || /page (not|can.t be) found|404/i.test(title);
    const keepsPlace = place.test(text + page.url());
    const verdict = notFound ? 'BROKEN' : blocked ? 'blocked (bot check)' : keepsPlace ? 'ok' : 'check by hand';
    if (notFound) broken++;
    row = `${verdict.padEnd(20)} ${status} ${l.kind}/${l.label}: "${title.slice(0, 70)}" -> ${page.url().slice(0, 140)}`;
  } catch (e) {
    row = `${'error'.padEnd(20)} ${l.kind}/${l.label}: ${(e as Error).message.split('\n')[0]}`;
  }
  console.log(row);
  await page.close();
}
await browser.close();
process.exit(broken ? 1 : 0);
