import { describe, expect, it } from 'vitest';
import { ACCUWEATHER } from '../src/data/accuweather';
import { CONDITION_SOURCES, ROAD_CAMS } from '../src/data/conditions';
import { RESORTS, inEurope, inSouthernHemisphere } from '../src/data/resorts';
import { conditionLinks, stateOf } from '../src/lib/conditions';

describe('conditionLinks', () => {
  it('has webcams and forecasts for every resort', () => {
    for (const r of RESORTS) {
      expect(CONDITION_SOURCES[r.id], r.id).toBeDefined();
      const c = conditionLinks(r);
      if (inEurope(r)) {
        // skiresort.com cams; Meteoblue, avalanche bulletin, Snow-Forecast.com and AccuWeather
        expect(c.webcams.length, r.id).toBe(1);
        expect(c.forecasts.length, r.id).toBe(4);
      } else if (inSouthernHemisphere(r)) {
        // the resort's own cams; Meteoblue, Snow-Forecast.com and AccuWeather, plus OpenSnow where it covers the resort
        const more = CONDITION_SOURCES[r.id].openSnow ? 1 : 0;
        expect(c.webcams.length, r.id).toBe(1 + more);
        expect(c.forecasts.length, r.id).toBe(3 + more);
      } else {
        expect(ROAD_CAMS[stateOf(r)], `${r.id} ${stateOf(r)}`).toBeDefined();
        expect(c.webcams.length).toBe(3);
        expect(c.forecasts.length).toBe(4);
      }
      for (const l of [...c.webcams, ...c.forecasts]) expect(l.url).toMatch(/^https:\/\//);
    }
  });

  it('has no sources for unknown resorts', () => {
    const ids = new Set(RESORTS.map((r) => r.id));
    for (const id of Object.keys(CONDITION_SOURCES)) expect(ids.has(id), id).toBe(true);
  });

  it('links every resort to its own AccuWeather forecast page', () => {
    expect(Object.keys(ACCUWEATHER).sort()).toEqual(RESORTS.map((r) => r.id).sort());
    for (const r of RESORTS) {
      const link = conditionLinks(r).forecasts.find((l) => l.label === 'AccuWeather')!;
      expect(link.url, r.id).toMatch(new RegExp(`^https://www\\.accuweather\\.com/en/${r.country.toLowerCase()}/[a-z0-9-]+/[a-z0-9_]+/weather-forecast/\\d+(_poi|_pc)?(\\?.*)?$`));
    }
    // Only these two share a page: both are next to Farellones.
    expect(new Set(Object.values(ACCUWEATHER)).size).toBe(RESORTS.length - 1);
    expect(ACCUWEATHER['la-parva']).toBe(ACCUWEATHER['el-colorado']);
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
      'https://www.accuweather.com/en/ch/zermatt/315560/weather-forecast/315560',
    ]);
    expect(c.webcams[0].url).toBe('https://www.skiresort.com/en/ski-resort/zermatt-breuil-cervinia-valtournenche-matterhorn/webcams/');
  });
});
