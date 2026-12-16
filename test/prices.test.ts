import { describe, expect, it } from 'vitest';
import { AIRPORT_BY_IATA } from '../src/data/airports';
import { RESORT_BY_ID } from '../src/data/resorts';
import { costOptions, estimateLodging, liftQuote } from '../src/lib/cost';
import { googleHotelsUrl, parseGoogleHotels, parseLiftTickets, prunePrices, realHotel, realLiftDays, type PriceStore } from '../src/lib/prices';

// Shaped like the Google Hotels page markup read in Dec 2026.
const hotelPage = (prices: number[], nights: number) =>
  prices.map((p, i) => `<div aria-label="Prices starting from $${p.toLocaleString('en-US')}, Hotel ${i}${i === 2 ? ' GREAT DEAL 39% less than usual' : ''}" data-x="1"></div><div aria-label="Prices starting from $${p}, Hotel ${i}"></div>`).join('')
  + `<div class="S52znb sSHqwe"><div class="CQYfx UDzrdc">$200 nightly</div><div class="CQYfx X8YPd"></div><div class="CQYfx UDzrdc">$${(224 * nights).toLocaleString('en-US')} total</div><div class="CQYfx">${nights} nights with taxes + fees</div></div>`;

const liftPage = String.raw`<script>self.__next_f.push([1,"{\"childrenAge\":\"5-12\",\"adultAge\":\"13-64\",\"adultWeekdayPrice\":\"319.00\",\"adultWeekendPrice\":\"353.00\",\"adultHalfDayPrice\":null,\"lastModified\":\"2026-11-24T13:48:47+00:00\",\"adultPrice\":\"1,549.00\"}"])</script>`;

describe('price parsers', () => {
  it('reads the middle and low hotel price with the tax markup, one price per hotel', () => {
    const p = parseGoogleHotels(hotelPage([100, 200, 300, 400, 500, 600], 5), 5)!;
    expect(p.count).toBe(6);
    expect(p.median).toBe(Math.round(350 * 1.12));
    expect(p.low).toBe(Math.round(200 * 1.12));
  });

  it('rejects pages priced for other dates or with too few hotels', () => {
    expect(parseGoogleHotels(hotelPage([100, 200, 300, 400, 500], 1), 5)).toBeNull();
    expect(parseGoogleHotels(hotelPage([100, 200, 300], 5), 5)).toBeNull();
  });

  it('puts the dates in the hotel search text', () => {
    const url = googleHotelsUrl('Breckenridge, CO', '2027-01-10', 5);
    expect(decodeURIComponent(url)).toContain('Breckenridge, CO hotels Jan 10 2027 to Jan 15 2027');
    expect(url).toContain('curr=USD');
  });

  it('reads adult day tickets from OnTheSnow', () => {
    expect(parseLiftTickets(liftPage)).toEqual({ weekday: 319, weekend: 353, updated: '2026-11-24T13:48:47+00:00' });
    expect(parseLiftTickets('<html>nothing</html>')).toBeNull();
  });
});

const store: PriceStore = {
  generatedAt: '2026-12-16T07:00:00Z',
  hotels: {
    breckenridge: [
      { d: '2027-01-10', n: 5, median: 300, low: 220, count: 18, at: '2026-12-16T07:00:00Z' },
      { d: '2027-01-24', n: 5, median: 260, low: 200, count: 18, at: '2026-12-15T19:00:00Z' },
    ],
  },
  lifts: { breckenridge: { weekday: 250, weekend: 290, at: '2026-12-16T07:00:00Z', updated: null, url: 'x' } },
};
const today = '2026-12-16';

describe('real prices in the trip cost', () => {
  it('uses an exact hotel read, else the resort typical price', () => {
    expect(realHotel(store, 'breckenridge', '2027-01-10', 5, today, false)).toMatchObject({ nightly: 300, source: 'live' });
    const other = realHotel(store, 'breckenridge', '2027-01-31', 5, today, false)!;
    expect(other.source).toBe('resort');
    expect(other.nightly).toBe(280);
    // Christmas week puts the holiday markup back.
    expect(realHotel(store, 'breckenridge', '2026-12-27', 5, today, false)!.nightly).toBeCloseTo(280 * 1.4);
    expect(realHotel(store, 'vail', '2027-01-10', 5, today, false)).toBeNull();
    expect(realHotel(store, 'breckenridge', '2027-01-10', 5, '2027-01-05', false)).toBeNull(); // too old
  });

  it('prices lift days by weekday and weekend', () => {
    // Fri Jan 8 2027: Fri, Sat, Sun, Mon
    expect(realLiftDays(store, 'breckenridge', '2027-01-08', 4, today)!.days).toEqual([250, 290, 290, 250]);
  });

  it('puts free pass days on the priciest days', () => {
    const real = realLiftDays(store, 'breckenridge', '2027-01-08', 4, today);
    const breck = { ...RESORT_BY_ID.breckenridge, passes: [...RESORT_BY_ID.breckenridge.passes, 'indy' as const] };
    expect(liftQuote(breck, 'indy', 4, real)).toMatchObject({ usd: 500, freeDays: 2, source: 'live' });
    expect(liftQuote(breck, null, 4, real).usd).toBe(1080);
  });

  it('feeds real prices into the cost options', () => {
    const lodging = estimateLodging(RESORT_BY_ID.breckenridge, '2027-01-10', 5, 2, store, today);
    expect(lodging).toMatchObject({ usd: 750, source: 'live', type: 'hotel' });
    const opts = costOptions(RESORT_BY_ID.breckenridge, { origins: [AIRPORT_BY_IATA.JFK], start: '2027-01-10', nights: 5, group: 2, pass: null, leadDays: 25, prices: store, today }, AIRPORT_BY_IATA);
    expect(opts[0]).toMatchObject({ lodgingSource: 'live', liftSource: 'live', lodging: 750 });
  });

  it('prunes past and old samples', () => {
    expect(prunePrices(store, '2026-12-20').hotels.breckenridge).toHaveLength(2);
    expect(prunePrices(store, '2027-01-12').hotels.breckenridge).toBeUndefined();
  });
});
