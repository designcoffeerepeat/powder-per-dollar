import { describe, expect, it } from 'vitest';
import { makeFixture } from '../scripts/fixture';
import { RESORTS } from '../src/data/resorts';
import { parseSearch, ParamError } from '../src/lib/params';
import { rankTrips } from '../src/lib/rank';
import { deepLinks } from '../src/lib/links';

const TODAY = '2027-01-10';
const { snap, climo } = makeFixture(TODAY);
const q = (s: string) => parseSearch(new URLSearchParams(s), TODAY);

describe('rankTrips', () => {
  it('ranks all resorts and normalizes the best eligible to 100', () => {
    const res = rankTrips(q('origin=DEN&start=2027-01-15&nights=4&group=2'), snap, climo);
    expect(res.length).toBe(RESORTS.filter((r) => !r.season).length); // Chile is closed in January
    expect(res[0].value).toBe(100);
    for (let i = 1; i < res.length; i++) {
      const tierA = res[i - 1].belowFloor || res[i - 1].overBudget ? 1 : 0;
      const tierB = res[i].belowFloor || res[i].overBudget ? 1 : 0;
      if (tierA === tierB) expect(res[i - 1].raw).toBeGreaterThanOrEqual(res[i].raw);
      else expect(tierA).toBeLessThan(tierB);
    }
  });

  it('filters by pass, region and no-car', () => {
    const ikon = rankTrips(q('origin=BOS&start=2027-01-15&pass=ikon'), snap, climo);
    expect(ikon.every((r) => r.resort.passes.includes('ikon'))).toBe(true);
    expect(ikon.every((r) => r.cost.lift === 0)).toBe(true);
    const utah = rankTrips(q('origin=BOS&start=2027-01-15&regions=utah'), snap, climo);
    expect(utah.every((r) => r.resort.region === 'utah')).toBe(true);
    const nocar = rankTrips(q('origin=BOS&start=2027-01-15&nocar=1'), snap, climo);
    expect(nocar.every((r) => r.resort.carNeeded === 'no')).toBe(true);
  });

  it('takes several passes: resorts on any of them, with lifts free', () => {
    expect(q('origin=DEN&pass=ikon,epic').pass).toEqual(['ikon', 'epic']);
    const both = rankTrips(q('origin=BOS&start=2027-01-15&pass=ikon,epic'), snap, climo);
    expect(both.every((r) => r.resort.passes.some((p) => p === 'ikon' || p === 'epic'))).toBe(true);
    expect(both.some((r) => r.resort.passes.includes('epic') && !r.resort.passes.includes('ikon'))).toBe(true);
    expect(both.some((r) => r.resort.passes.includes('ikon') && !r.resort.passes.includes('epic'))).toBe(true);
    expect(both.every((r) => r.cost.lift === 0)).toBe(true);
    expect(() => q('origin=DEN&pass=ikon,gold')).toThrow(ParamError);
  });

  it('labels each result with its region and state or province', () => {
    const res = rankTrips(q('origin=DEN&start=2027-01-15'), snap, climo);
    const taos = res.find((r) => r.resort.id === 'taos')!;
    expect(taos.resort.regionLabel).toBe('Southern Rockies');
    expect(taos.resort.state).toBe('NM');
    const whistler = res.find((r) => r.resort.id === 'whistler')!;
    expect(whistler.resort.state).toBe('BC');
    for (const r of res) expect(r.resort.state).toMatch(r.resort.country === 'US' || r.resort.country === 'CA' ? /^[A-Z]{2}$/ : /^[A-Z][a-z]+$/);
    const zermatt = res.find((r) => r.resort.id === 'zermatt')!;
    expect(zermatt.resort.regionLabel).toBe('Swiss Alps');
    expect(zermatt.resort.state).toBe('Switzerland');
  });

  it('filters to European regions and prices them through a European gateway', () => {
    const res = rankTrips(q('origin=JFK&start=2027-01-15&regions=french-alps,swiss-alps'), snap, climo);
    expect(res.length).toBeGreaterThan(10);
    for (const r of res) {
      expect(['french-alps', 'swiss-alps']).toContain(r.resort.region);
      expect(['GVA', 'ZRH', 'LYS', 'MXP', 'TRN']).toContain(r.cost.gateway);
      expect(r.cost.mode).toBe('fly');
    }
  });

  it('hides trips well over budget and flags slightly over', () => {
    const res = rankTrips(q('origin=MIA&start=2027-01-15&budget=1200'), snap, climo);
    expect(res.every((r) => r.cost.total <= 1200 * 1.15)).toBe(true);
    expect(res.filter((r) => r.cost.total > 1200).every((r) => r.overBudget)).toBe(true);
  });

  it('flexible dates pick a start within the window', () => {
    const res = rankTrips(q('origin=DEN&start=2027-01-15&flex=plusminus3'), snap, climo);
    expect(res.every((r) => r.start >= '2027-01-12' && r.start <= '2027-01-18')).toBe(true);
  });

  it('sorts by cost when asked', () => {
    const res = rankTrips(q('origin=DEN&start=2027-01-15&sort=cost'), snap, climo).filter((r) => !r.belowFloor && !r.overBudget);
    for (let i = 1; i < res.length; i++) expect(res[i - 1].cost.total).toBeLessThanOrEqual(res[i].cost.total);
  });
});

describe('parseSearch', () => {
  it('rejects bad input', () => {
    expect(() => q('origin=XXX')).toThrow(ParamError);
    expect(() => q('origin=EGE')).toThrow(ParamError); // gateway only, not an origin
    expect(() => q('origin=DEN&start=2027-01-01')).toThrow(ParamError);
    expect(() => q('origin=DEN&nights=40')).toThrow(ParamError);
    expect(() => q('origin=DEN&pass=gold')).toThrow(ParamError);
  });
  it('defaults to the Sunday two weeks out, 5 nights, 1 person', () => {
    const p = q('origin=den');
    expect(p).toMatchObject({ origin: 'DEN', start: '2027-01-24', nights: 5, group: 1, pass: [] });
  });
});

describe('deepLinks', () => {
  it('builds flight, lodging and car links with dates', () => {
    const links = deepLinks(RESORTS[0], 'JFK', 'EGE', '2027-01-15', 4, 3);
    const by = (k: string) => links.filter((l) => l.kind === k).map((l) => l.label);
    expect(by('flight')).toEqual(['Google Flights', 'Kayak', 'Skyscanner', 'Expedia', 'Momondo']);
    expect(by('hotel')).toEqual(['Booking.com', 'Google Hotels', 'Expedia', 'Hotels.com']);
    expect(by('home')).toEqual(['Airbnb', 'Vrbo']);
    expect(by('car')).toEqual(['Kayak', 'Expedia', 'Skyscanner', 'Turo']);
    const url = (k: string, label: string) => links.find((l) => l.kind === k && l.label === label)!.url;
    expect(url('flight', 'Kayak')).toBe('https://www.kayak.com/flights/JFK-EGE/2027-01-15/2027-01-19/3adults?sort=price_a');
    expect(url('flight', 'Skyscanner')).toContain('/jfk/ege/270115/270119/?adultsv2=3');
    expect(url('flight', 'Expedia')).toContain('departure%3A01%2F15%2F2027TANYT');
    expect(url('hotel', 'Booking.com')).toContain('checkin=2027-01-15&checkout=2027-01-19&group_adults=3&no_rooms=2');
    expect(url('car', 'Kayak')).toBe('https://www.kayak.com/cars/EGE/2027-01-15/2027-01-19?sort=price_a');
    // Result cards get one flight, hotel and car link, plus both Airbnb and Vrbo for any group size.
    const primary = (g: number) => deepLinks(RESORTS[0], 'JFK', 'EGE', '2027-01-15', 4, g).filter((l) => l.primary).map((l) => `${l.kind}:${l.label}`);
    expect(primary(3)).toEqual(['flight:Google Flights', 'hotel:Booking.com', 'home:Airbnb', 'home:Vrbo', 'car:Kayak']);
    expect(primary(1)).toEqual(primary(3));
    // Lodging searches name the resort, not a city an hour away.
    const alta = deepLinks(RESORTS.find((r) => r.id === 'alta')!, 'JFK', 'SLC', '2027-01-15', 4, 2);
    expect(alta.find((l) => l.label === 'Airbnb')!.url).toContain('/s/Alta%2C%20UT/homes?checkin=2027-01-15&checkout=2027-01-19&adults=2');
    expect(alta.find((l) => l.label === 'Vrbo')!.url).toContain('destination=Alta%2C%20UT');
  });

  it('leaves out flights and cars when driving from home', () => {
    const links = deepLinks(RESORTS[0], 'DEN', null, '2027-01-15', 4, 2);
    expect(links.some((l) => l.kind === 'flight' || l.kind === 'car')).toBe(false);
  });
});
