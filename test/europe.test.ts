import { describe, expect, it } from 'vitest';
import { AIRPORT_BY_IATA } from '../src/data/airports';
import { REGION_LABELS, RESORTS, RESORT_BY_ID, continentOf, inEurope } from '../src/data/resorts';
import { OUTLOOK } from '../src/data/outlook';
import { costOptions, estimateLodging } from '../src/lib/cost';
import { peakFor } from '../src/lib/dates';
import { deepLinks } from '../src/lib/links';
import { ONTHESNOW_PATHS, parseReport, reportUrl, slugOf } from '../src/lib/lifts';

describe('European resorts', () => {
  const eu = RESORTS.filter(inEurope);

  it('covers the Alps, Pyrenees, Nordics and Eastern Europe', () => {
    expect(eu.length).toBeGreaterThanOrEqual(50);
    const regions = new Set(eu.map((r) => r.region));
    expect([...regions].sort()).toEqual(['austrian-alps', 'eastern-europe', 'french-alps', 'italian-alps', 'nordics', 'pyrenees', 'swiss-alps']);
    for (const r of Object.keys(REGION_LABELS)) expect(OUTLOOK.tilt[r as keyof typeof OUTLOOK.tilt], r).toBeDefined();
    expect(continentOf('utah')).toBe('na');
    expect(continentOf('swiss-alps')).toBe('eu');
  });

  it('has sane data for every European resort', () => {
    for (const r of eu) {
      expect(r.lat, r.id).toBeGreaterThan(35);
      expect(r.lon, r.id).toBeGreaterThan(-10);
      expect(r.summitM, r.id).toBeGreaterThan(r.baseM);
      expect(r.town, r.id).toMatch(/, [A-Z][a-z]+$/);
      for (const g of r.gateways) {
        const a = AIRPORT_BY_IATA[g.iata];
        expect(a, `${r.id} ${g.iata}`).toBeDefined();
        expect(a.lon, g.iata).toBeGreaterThan(-10); // a European airport
      }
    }
  });

  it('puts the right passes on headline resorts', () => {
    expect(RESORT_BY_ID.zermatt.passes).toContain('ikon');
    expect(RESORT_BY_ID.chamonix.passes).toEqual(['ikon', 'mountain_collective']);
    expect(RESORT_BY_ID.verbier.passes).toContain('epic');
    expect(RESORT_BY_ID['st-anton'].passes).toContain('epic');
    expect(RESORT_BY_ID.levi.passes).toContain('indy');
  });

  it('reads European lift reports from OnTheSnow UK', () => {
    expect(reportUrl(ONTHESNOW_PATHS.zermatt)).toBe('https://www.onthesnow.co.uk/valais/zermatt/skireport');
    expect(slugOf(ONTHESNOW_PATHS.zermatt)).toBe('zermatt');
    expect(reportUrl(ONTHESNOW_PATHS.vail)).toBe('https://www.onthesnow.com/colorado/vail/skireport');
  });

  it('turns a percent of runs open into a trail count', () => {
    // Shape of the Zermatt report on 2026-12-13: runs give only a percent.
    const rows = [
      '1:{"slug":"zermatt","lifts":"$2","runs":"$3","status":"$4","updatedAt":"2026-12-13T07:42:44+00:00"}',
      '2:{"open":15,"total":54}',
      '3:{"open":null,"openPercent":20,"total":147}',
      '4:{"openFlag":1}',
    ].join('\n') + '\n';
    const html = `<script>self.__next_f.push([1,${JSON.stringify(rows)}])</script>`;
    const t = parseReport(html, 'zermatt', 'u')!;
    expect(t).toMatchObject({ liftsOpen: 15, liftsTotal: 54, trailsOpen: 29, trailsTotal: 147, open: true });
  });

  it('uses European school holidays for lodging but US holidays for flights', () => {
    expect(peakFor('2027-02-21', 5).label).toBe("Presidents' week");
    expect(peakFor('2027-02-21', 5, true).label).toBe('European school holidays');
    expect(peakFor('2027-01-15', 3, true).label).toBeNull(); // MLK weekend is not a peak in the Alps
    const r = RESORT_BY_ID['val-thorens'];
    expect(estimateLodging(r, '2027-02-21', 5, 2).usd).toBeGreaterThan(estimateLodging(r, '2027-01-24', 5, 2).usd);
  });

  it('flies to a European gateway and never offers a drive from North America', () => {
    const opts = costOptions(RESORT_BY_ID.zermatt, { origins: [AIRPORT_BY_IATA.JFK], start: '2027-01-17', nights: 5, group: 1, pass: null, leadDays: 30 }, AIRPORT_BY_IATA);
    expect(opts.map((o) => o.gateway)).toEqual(['GVA', 'ZRH', 'MXP']);
    expect(opts.every((o) => o.mode === 'fly' && o.groundType === 'shuttle')).toBe(true);
  });

  it('links train and bus transfers and skips Turo in Europe', () => {
    const links = deepLinks(RESORT_BY_ID.chamonix, 'JFK', 'GVA', '2027-01-17', 5, 2);
    const transfer = links.find((l) => l.kind === 'transfer')!;
    expect(transfer.url).toBe('https://www.rome2rio.com/s/Geneva-Airport/Chamonix-Mont-Blanc');
    expect(transfer.primary).toBe(true);
    expect(links.some((l) => l.label === 'Turo')).toBe(false);
    expect(links.find((l) => l.kind === 'car' && l.label === 'Kayak')!.primary).toBe(false);
    expect(deepLinks(RESORT_BY_ID.alta, 'JFK', 'SLC', '2027-01-17', 5, 2).some((l) => l.kind === 'transfer')).toBe(false);
  });
});
