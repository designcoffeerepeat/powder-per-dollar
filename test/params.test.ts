import { describe, expect, it } from 'vitest';
import { defaultStart, nextSunday, parseSearch } from '../src/lib/params';

describe('search defaults', () => {
  it('arrives on the Sunday nearest two weeks out', () => {
    expect(defaultStart('2026-12-13')).toBe('2026-12-27'); // Sunday
    expect(defaultStart('2026-12-16')).toBe('2026-12-27'); // Wednesday, 11 days
    expect(defaultStart('2026-12-17')).toBe('2027-01-03'); // Thursday, 17 days
    expect(defaultStart('2026-12-19')).toBe('2027-01-03'); // Saturday
    for (let d = 1; d <= 31; d++) {
      const today = `2027-01-${String(d).padStart(2, '0')}`;
      const s = defaultStart(today);
      expect(new Date(s + 'T00:00:00Z').getUTCDay()).toBe(0);
      const ahead = (Date.parse(s) - Date.parse(today)) / 864e5;
      expect(ahead).toBeGreaterThanOrEqual(11);
      expect(ahead).toBeLessThanOrEqual(17);
    }
  });

  it('next Sunday is always ahead', () => {
    expect(nextSunday('2026-12-13')).toBe('2026-12-20');
    expect(nextSunday('2026-12-19')).toBe('2026-12-20');
  });

  it('defaults to 5 nights, 1 person, no pass filter, all regions', () => {
    const p = parseSearch(new URLSearchParams('origin=JFK'), '2026-12-13');
    expect(p).toMatchObject({ start: '2026-12-27', nights: 5, group: 1, pass: [], regions: [] });
  });

  it('allows one-night trips and still rejects zero or more than 10', () => {
    expect(parseSearch(new URLSearchParams('origin=JFK&nights=1'), '2026-12-13').nights).toBe(1);
    expect(() => parseSearch(new URLSearchParams('origin=JFK&nights=0'), '2026-12-13')).toThrow(/1 to 10/);
    expect(() => parseSearch(new URLSearchParams('origin=JFK&nights=11'), '2026-12-13')).toThrow(/1 to 10/);
  });
});
