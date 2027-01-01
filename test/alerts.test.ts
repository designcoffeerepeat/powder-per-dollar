import { describe, expect, it, vi } from 'vitest';
import { RESORTS, RESORT_BY_ID } from '../src/data/resorts';
import { alertsFor, inside, timeZoneOf, USER_AGENT } from '../src/lib/alerts';

const now = Date.parse('2027-01-10T12:00:00Z');
const nws = (over: object = {}) => ({ properties: { id: 'a', event: 'Winter Storm Warning', status: 'Actual', messageType: 'Alert', areaDesc: 'Bennington', onset: '2027-01-10T06:00:00-05:00', ends: '2027-01-11T06:00:00-05:00', expires: '2027-01-10T20:00:00-05:00', description: 'Heavy snow.', instruction: 'Stay home.', ...over } });
const answer = (body: unknown, status = 200) => vi.fn(async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;
const ask = (id: string, get: typeof fetch) => alertsFor(RESORT_BY_ID[id], get, now);
const titles = (a: any) => a.alerts.map((x: any) => x.title);

describe('weather alerts', () => {
  it('knows the time zone of every mountain', () => {
    for (const r of RESORTS) expect(timeZoneOf(r), r.id).not.toBe('UTC');
  });

  it('asks the National Weather Service about the mountain, under a generic name', async () => {
    const get = answer({ features: [nws()] });
    const a = await ask('stratton', get);
    expect(a).toMatchObject({ status: 'ok', alerts: [{ title: 'Winter Storm Warning', level: 3, ends: '2027-01-11T11:00:00.000Z', text: 'Heavy snow.\n\nStay home.' }] });
    const [url, init] = (get as any).mock.calls[0];
    expect(url).toMatch(/alerts\/active\?point=[\d.]+,-[\d.]+$/);
    expect(init.headers['User-Agent']).toBe(USER_AGENT);
    expect(USER_AGENT).not.toContain('@');
  });

  it('drops ended, cancelled, test and non-weather alerts, and puts the most serious first', async () => {
    const a = await ask('stratton', answer({ features: [
      nws({ id: '1', event: 'Winter Weather Advisory' }), nws({ id: '2', ends: '2027-01-10T06:59:00-05:00' }), nws({ id: '3', messageType: 'Cancel' }),
      nws({ id: '4', status: 'Test' }), nws({ id: '5', event: 'Air Quality Alert' }), nws({ id: '6', event: 'Avalanche Warning' }), nws({ id: '7', event: 'High Wind Watch', ends: null }),
      nws({ id: '8', event: 'Blizzard Warning', ends: null, expires: '2027-01-10T06:00:00-05:00' }),
    ] }));
    expect(titles(a)).toEqual(['Avalanche Warning', 'High Wind Watch', 'Winter Weather Advisory']);
    expect((a as any).alerts[1].ends).toBeNull();
  });

  it('never turns a failed lookup into "no warnings"', async () => {
    for (const get of [answer({}, 200), answer({}, 503), vi.fn(async () => { throw new Error('down'); }) as any]) {
      const a = await ask('stratton', get);
      expect(a.status).toBe('unavailable');
      expect(a).not.toHaveProperty('alerts');
    }
  });

  it('tries a dropped connection once more', async () => {
    const good = answer({ features: [nws()] });
    let n = 0;
    expect((await ask('stratton', ((u: string, i: RequestInit) => (n++ ? good(u, i) : Promise.reject(new TypeError('fetch failed')))) as typeof fetch)).status).toBe('ok');
  });

  it('reads Environment Canada', async () => {
    const p = { alert_name_en: 'snowfall warning', alert_type: 'warning', status_en: 'issued', feature_name_en: 'Whistler', validity_datetime: '2027-01-10T10:00:00Z', expiration_datetime: '2027-01-11T02:00:00Z', event_end_datetime: '2027-01-11T08:00:00Z', alert_text_en: 'Snow.' };
    const a = await ask('whistler', answer({ features: [{ properties: p }, { properties: { ...p, alert_name_en: 'wind warning', status_en: 'ended' } }] }));
    expect(a).toMatchObject({ status: 'ok', alerts: [{ title: 'Snowfall warning', level: 3, ends: '2027-01-11T08:00:00.000Z' }] });
    expect(titles(a)).toHaveLength(1);
  });

  it('does not skip over an alert it cannot read', async () => {
    expect((await ask('stratton', answer({ features: [nws({ event: undefined })] }))).status).toBe('unavailable');
    expect((await ask('whistler', answer({ features: [{ properties: { renamed: 'snowfall warning' } }] }))).status).toBe('unavailable');
  });

  it('uses the color of an Environment Canada warning as its level', async () => {
    const p = { alert_name_en: 'yellow warning - snowfall', risk_colour_en: 'Yellow', status_en: 'issued', expiration_datetime: '2027-01-11T02:00:00Z' };
    expect((await ask('whistler', answer({ features: [{ properties: p }] })) as any).alerts[0]).toMatchObject({ level: 1, ends: null, until: '2027-01-11T02:00:00.000Z' });
  });
});

const entry = (o: Record<string, string> = {}) => `<entry>${o.outline ? `<cap:polygon>${o.outline}</cap:polygon>` : `<cap:geocode><valueName>EMMA_ID</valueName><value>${o.code ?? 'AT706'}</value></cap:geocode>`}
  <cap:areaDesc>${o.area ?? 'Landeck'}</cap:areaDesc><cap:event>Storm</cap:event><cap:sent>2027-01-10T08:00:00+00:00</cap:sent><cap:expires>${o.expires ?? '2027-01-11T06:00:00+00:00'}</cap:expires>
  <cap:onset>2027-01-10T09:00:00+00:00</cap:onset><cap:message_type>Alert</cap:message_type><cap:status>Actual</cap:status><cap:identifier>${o.id ?? 'x'}</cap:identifier>
  <link type="application/cap+xml" href="https://feeds.meteoalarm.org/api/v1/warnings/feeds-austria/abc-1"/><title>${o.title ?? 'Orange Wind Warning'} issued for Austria - Landeck</title></entry>`;
const feed = (entries: string[], updated = '2027-01-10T11:50:00Z') => `<feed><title>MeteoAlarm</title><updated>${updated}</updated>${entries.join('')}</feed>`;
const CAP = '<alert><info><language>de-DE</language><event>Sturm</event></info><info><language>en-GB</language><event>Storm</event><description>Gusts &amp; snow.</description><instruction>Take care.</instruction></info></alert>';
const web = (pages: Record<string, string>) => (async (url: string) => {
  const key = Object.keys(pages).find((k) => url.includes(k));
  return key ? new Response(pages[key]) : new Response('', { status: 404 });
}) as unknown as typeof fetch;

describe('warnings in Europe, from MeteoAlarm', () => {
  it('picks the mountain\'s region, skips green and ended ones, and adds the English text', async () => {
    const get = web({ 'atom-austria': feed([entry({ id: 'other', code: 'AT801' }), entry({ id: 'green', title: 'Green Wind Warning' }), entry({ id: 'old', expires: '2027-01-10T11:00:00Z' }), entry()]), 'abc-1': CAP });
    const a: any = await ask('ischgl', get);
    expect(a.source.meteoalarm).toBe(true);
    expect(a.alerts).toHaveLength(1);
    expect(a.alerts[0]).toMatchObject({ title: 'Orange Wind Warning', level: 2, ends: '2027-01-11T06:00:00.000Z', text: 'Storm\n\nGusts & snow.\n\nTake care.' });
    expect(a.alerts[0]).not.toHaveProperty('link');
  });

  it('still shows a warning whose full text is missing', async () => {
    expect(((await ask('ischgl', web({ 'atom-austria': feed([entry()]) }))) as any).alerts[0]).toMatchObject({ title: 'Orange Wind Warning', text: 'Storm' });
  });

  it('matches outlines around the mountain', async () => {
    const { lat, lon } = RESORT_BY_ID.zermatt;
    const box = (la: number, lo: number) => `${la - 0.1},${lo - 0.1} ${la - 0.1},${lo + 0.1} ${la + 0.1},${lo + 0.1} ${la + 0.1},${lo - 0.1} ${la - 0.1},${lo - 0.1}`;
    expect(inside(box(lat, lon), lat, lon)).toBe(true);
    const a: any = await ask('zermatt', web({ 'atom-switzerland': feed([entry({ id: 'here', outline: box(lat, lon) }), entry({ id: 'near', outline: box(lat + 0.3, lon) }), entry({ id: 'far', outline: box(lat + 3, lon) })]) }));
    expect(a.alerts.map((x: any) => x.id)).toEqual(['here']);
  });

  it('does not trust a feed that is cut short or no longer updated', async () => {
    for (const f of [feed([entry()]).slice(0, -20), feed([], '2027-01-10T06:00:00Z'), '<html></html>']) expect((await ask('ischgl', web({ 'atom-austria': f }))).status).toBe('unavailable');
    expect(await ask('ischgl', web({ 'atom-austria': feed([]) }))).toMatchObject({ status: 'ok', alerts: [] });
  });

  it('does not read silence as "no warnings" in a region the feed never covers', async () => {
    expect((await ask('val-gardena', web({ 'atom-italy': feed([]) }))).status).toBe('uncovered');
    expect(await ask('cortina', web({ 'atom-italy': feed([]) }))).toMatchObject({ status: 'ok', alerts: [] });
  });

  it('knows how to find every European mountain without an outline', async () => {
    const outlined = ['CH', 'AD', 'SE', 'NO'];
    for (const r of RESORTS.filter((x) => !['US', 'CA', 'CL', ...outlined].includes(x.country))) {
      const all = ['FR718', 'FR717', 'FR714', 'FR822', 'AT706', 'AT801', 'AT704', 'AT702', 'AT709', 'AT506', 'DE195', 'IT006', 'IT002', 'IT004', 'IT003', 'IT005', 'ES186', 'BG413', 'SK505'].map((code) => entry({ code, id: code }));
      const a: any = await ask(r.id, web({ 'atom-': feed([...all, entry({ id: 'fi', code: 'FI010', area: 'Kolari, Kittilä, Inari' })]) }));
      expect(a.alerts?.length, r.id).toBe(1);
    }
  });
});

describe('warnings in Chile', () => {
  const rss = '<rss><item><link>https://archivos.meteochile.gob.cl/a_cap.xml</link><category>Alerta</category></item></rss>';
  const cap = (area: string) => `<alert><identifier>c</identifier><status>Actual</status><msgType>Alert</msgType><info><event>Nevadas</event><onset>2027-01-10T09:00:00-03:00</onset><expires>2027-01-11T09:00:00-03:00</expires><description>Nevadas fuertes</description><area><areaDesc>${area}</areaDesc><polygon>-20,-70 -20,-71 -21,-71</polygon></area></info></alert>`;
  it('matches the high Andes part of the region', async () => {
    const at = (id: string, area: string) => ask(id, web({ 'rss.php': rss, 'a_cap': cap(area) })) as Promise<any>;
    expect((await at('valle-nevado', 'Metopolitana: Cordillera')).alerts[0]).toMatchObject({ title: 'Alerta (watch): Nevadas', level: 2, area: 'Metropolitana: Cordillera' });
    expect((await at('portillo', 'Valparaíso: Cordillera')).alerts).toHaveLength(1);
    expect((await at('portillo', 'Valparaíso: Cordillera Costa')).alerts).toHaveLength(0);
  });
  it('gives no answer when one of the warnings cannot be read', async () => {
    expect((await ask('portillo', web({ 'rss.php': rss }))).status).toBe('unavailable');
  });
});
