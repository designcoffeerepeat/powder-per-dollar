import { describe, expect, it } from 'vitest';
import { RESORT_BY_ID } from '../src/data/resorts';
import { directionsFor } from '../src/lib/directions';

describe('directionsFor', () => {
  it('names the ski area, and leaves the start to the visitor in North America', () => {
    expect(directionsFor(RESORT_BY_ID.alta)).toEqual({ to: 'Alta ski resort, UT', from: null });
    expect(directionsFor(RESORT_BY_ID.taos).to).toBe('Taos Ski Valley, NM');
    expect(directionsFor(RESORT_BY_ID.sugarloaf).to).toBe('Sugarloaf Mountain Resort, Carrabassett Valley, ME');
  });
  it('starts from the arrival airport in Europe', () => {
    expect(directionsFor(RESORT_BY_ID.zermatt, 'ZRH').from).toBe('Zurich airport (ZRH)');
    expect(directionsFor(RESORT_BY_ID.avoriaz)).toEqual({ to: 'Avoriaz ski resort, France', from: 'Geneva airport (GVA)' });
  });
});
