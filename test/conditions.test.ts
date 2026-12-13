import { describe, expect, it } from 'vitest';
import { CONDITION_SOURCES, ROAD_CAMS } from '../src/data/conditions';
import { RESORTS } from '../src/data/resorts';
import { conditionLinks, stateOf } from '../src/lib/conditions';

describe('conditionLinks', () => {
  it('has webcams and forecasts for every resort', () => {
    for (const r of RESORTS) {
      expect(CONDITION_SOURCES[r.id], r.id).toBeDefined();
      expect(ROAD_CAMS[stateOf(r)], `${r.id} ${stateOf(r)}`).toBeDefined();
      const c = conditionLinks(r);
      expect(c.webcams.length).toBe(3);
      expect(c.forecasts.length).toBe(3);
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
});
