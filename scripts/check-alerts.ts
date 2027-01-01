// Live check of the weather warning sources: tsx scripts/check-alerts.ts
// For the US and Canada it takes a warning that is in effect somewhere right now and asks for that spot,
// so a renamed field or a changed query fails here instead of reading as "no warnings" on the site.
// Then it asks for every mountain and lists the answers.
import { RESORTS, type Resort } from '../src/data/resorts';
import { alertsFor, USER_AGENT } from '../src/lib/alerts';

type Place = Parameters<typeof alertsFor>[0];
const json = async (url: string) => (await fetch(url, { headers: { 'User-Agent': USER_AGENT } })).json() as Promise<any>;
let failed = false;

/** A point inside an alert's outline: the middle of its first ring, if the ring is simple enough to contain it. */
function middle(f: any): { lat: number; lon: number } | null {
  const ring = f.geometry?.type === 'Polygon' ? f.geometry.coordinates[0] : f.geometry?.type === 'MultiPolygon' ? f.geometry.coordinates[0][0] : null;
  if (!ring) return null;
  const mid = (k: number) => ring.reduce((t: number, p: number[]) => t + p[k], 0) / ring.length;
  return { lat: Number(mid(1).toFixed(4)), lon: Number(mid(0).toFixed(4)) };
}

async function probe(country: Resort['country'], town: string, url: string) {
  const places = (await json(url)).features.map(middle).filter(Boolean).slice(0, 8);
  if (!places.length) return console.log(`${country}: nothing with an outline in effect to test with`);
  const answers = await Promise.all(places.map((p: { lat: number; lon: number }) => alertsFor({ id: 'probe', country, town, ...p } as Place)));
  const found = answers.flatMap((a) => (a.status === 'ok' ? a.alerts : []));
  console.log(`${country}: ${places.length} spots under a warning, ${found.length} warnings found. ${found.slice(0, 4).map((a) => `${a.title} (level ${a.level}, ${a.area}, ${a.starts} to ${a.ends ?? 'open'}, text ${a.text.length})`).join('; ')}`);
  if (!found.length) {
    failed = true;
    const [p] = places, d = 0.001;
    const all = await json(url);
    console.log('sample', JSON.stringify(all.features.slice(0, 3).map((f: any) => ({ g: JSON.stringify(f.geometry).slice(0, 150), ...f.properties }))).slice(0, 5000));
    if (country === 'CA') {
      const near = await json(`https://api.weather.gc.ca/collections/weather-alerts/items?f=json&limit=100&bbox=${p.lon - d},${p.lat - d},${p.lon + d},${p.lat + d}`);
      console.log('at', p, 'statuses', all.features.map((f: any) => `${f.properties.status_en}/${f.properties.expiration_datetime}`).join(' '), 'near', JSON.stringify(near).slice(0, 1500));
    }
  }
}

await probe('US', 'Denver, CO', 'https://api.weather.gov/alerts/active?status=actual&message_type=alert&region_type=land');
await probe('CA', 'Banff, AB', 'https://api.weather.gc.ca/collections/weather-alerts/items?f=json&limit=40');

const count: Record<string, number> = {};
for (const r of RESORTS) {
  // One at a time: the mountains of a country share its feed, and this is not worth hurrying a free service for.
  if (!['US', 'CA'].includes(r.country) && RESORTS.find((x) => x.country === r.country) !== r) continue;
  const a = await alertsFor(r);
  count[a.status] = (count[a.status] ?? 0) + 1;
  console.log(r.country, r.id, a.status, a.status === 'ok' ? a.alerts.map((x) => x.title).join(', ') : '');
}
console.log(count);
if (count.unavailable) failed = true;
if (failed) process.exitCode = 1;
