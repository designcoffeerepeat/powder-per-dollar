import { describe, expect, it } from 'vitest';
import { CONDITION_SOURCES, LIVE_CAMS, ROAD_CAMS } from '../src/data/conditions';
import { RESORTS, inEurope, inSouthernHemisphere } from '../src/data/resorts';
import { conditionLinks, stateOf } from '../src/lib/conditions';

describe('conditionLinks', () => {
  it('has webcams and forecasts for every resort', () => {
    for (const r of RESORTS) {
      expect(CONDITION_SOURCES[r.id], r.id).toBeDefined();
      const c = conditionLinks(r);
      if (inEurope(r)) {
        // skiresort.com cams; Meteoblue, avalanche bulletin and Snow-Forecast.com
        expect(c.webcams.length, r.id).toBe(1);
        expect(c.forecasts.length, r.id).toBe(3);
      } else if (inSouthernHemisphere(r)) {
        // the resort's own cams; Meteoblue and Snow-Forecast.com, plus OpenSnow where it covers the resort
        const more = CONDITION_SOURCES[r.id].openSnow ? 1 : 0;
        expect(c.webcams.length, r.id).toBe(1 + more);
        expect(c.forecasts.length, r.id).toBe(2 + more);
      } else {
        expect(ROAD_CAMS[stateOf(r)], `${r.id} ${stateOf(r)}`).toBeDefined();
        expect(c.webcams.length).toBe(3);
        expect(c.forecasts.length).toBe(3);
      }
      for (const l of [...c.webcams, ...c.forecasts]) expect(l.url).toMatch(/^https:\/\//);
    }
  });

  it('has no sources for unknown resorts', () => {
    const ids = new Set(RESORTS.map((r) => r.id));
    for (const id of Object.keys(CONDITION_SOURCES)) expect(ids.has(id), id).toBe(true);
  });

  it('uses Environment Canada for Canadian resorts and NWS for US', () => {
    const whistler = RESORTS.find((r) => r.id === 'whistler')!;
    const vail = RESORTS.find((r) => r.id === 'vail')!;
    expect(conditionLinks(whistler).forecasts[0].url).toContain('weather.gc.ca');
    expect(conditionLinks(vail).forecasts[0].url).toContain('forecast.weather.gov');
  });

  it('uses Meteoblue, the Swiss avalanche bulletin and skiresort.com cams for Zermatt', () => {
    const c = conditionLinks(RESORTS.find((r) => r.id === 'zermatt')!);
    expect(c.forecasts.map((l) => l.url)).toEqual([
      'https://www.meteoblue.com/en/weather/week/46.0207N7.7491E',
      'https://www.slf.ch/en/avalanche-bulletin-and-snow-situation/',
      'https://www.snow-forecast.com/resorts/Zermatt/6day/mid',
    ]);
    expect(c.webcams[0].url).toBe('https://www.skiresort.com/en/ski-resort/zermatt-breuil-cervinia-valtournenche-matterhorn/webcams/');
  });
});

describe('live cam players', () => {
  it('are on Stratton only and never come from OpenSnow', () => {
    expect(Object.keys(LIVE_CAMS)).toEqual(['stratton']);
    expect(LIVE_CAMS.stratton).toHaveLength(6);
    for (const c of LIVE_CAMS.stratton) expect(c.youtubeId).toMatch(/^[\w-]{11}$/);
    for (const c of LIVE_CAMS.stratton) expect(c.embed).toMatch(/^https:\/\/(www\.youtube\.com|camstreamer\.com)\/embed\//);
  });
});
