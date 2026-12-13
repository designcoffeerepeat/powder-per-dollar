import type { Resort } from '../data/resorts';
import { addDays } from './dates';

// Plain deep links (no affiliate IDs) to booking and price comparison sites, prefilled with
// the route, dates and group size. URL formats change without notice; spot-check them each season.
export type LinkKind = 'flight' | 'hotel' | 'home' | 'car';

export interface DeepLink {
  label: string;
  url: string;
  kind: LinkKind;
  primary?: boolean; // shown on the search result card
}

export const LINK_KIND_LABELS: Record<LinkKind, string> = {
  flight: 'Flights',
  hotel: 'Hotels',
  home: 'Vacation rentals',
  car: 'Rental cars',
};

const enc = encodeURIComponent;
/** 2027-01-08 -> 01/08/2027 */
const mdy = (iso: string) => `${iso.slice(5, 7)}/${iso.slice(8, 10)}/${iso.slice(0, 4)}`;
/** 2027-01-08 -> 270108 */
const yymmdd = (iso: string) => iso.slice(2).replaceAll('-', '');

export function deepLinks(resort: Resort, origin: string, gateway: string | null, start: string, nights: number, group: number): DeepLink[] {
  const end = addDays(start, nights);
  const rooms = Math.ceil(group / 2);
  const town = resort.town;
  const links: DeepLink[] = [];

  if (gateway && gateway !== origin) {
    const o = origin, g = gateway;
    links.push(
      { kind: 'flight', primary: true, label: 'Google Flights', url: `https://www.google.com/travel/flights?q=${enc(`Flights to ${g} from ${o} on ${start} through ${end} for ${group} adults`)}&curr=USD` },
      { kind: 'flight', label: 'Kayak', url: `https://www.kayak.com/flights/${o}-${g}/${start}/${end}/${group}adults?sort=price_a` },
      { kind: 'flight', label: 'Skyscanner', url: `https://www.skyscanner.com/transport/flights/${o.toLowerCase()}/${g.toLowerCase()}/${yymmdd(start)}/${yymmdd(end)}/?adultsv2=${group}&cabinclass=economy` },
      { kind: 'flight', label: 'Expedia', url: `https://www.expedia.com/Flights-Search?trip=roundtrip&leg1=${enc(`from:${o},to:${g},departure:${mdy(start)}TANYT`)}&leg2=${enc(`from:${g},to:${o},departure:${mdy(end)}TANYT`)}&passengers=${enc(`adults:${group}`)}&mode=search` },
      { kind: 'flight', label: 'Momondo', url: `https://www.momondo.com/flight-search/${o}-${g}/${start}/${end}/${group}adults?sort=price_a` },
    );
  }

  links.push(
    { kind: 'hotel', primary: true, label: 'Booking.com', url: `https://www.booking.com/searchresults.html?ss=${enc(town)}&checkin=${start}&checkout=${end}&group_adults=${group}&no_rooms=${rooms}&order=price` },
    { kind: 'hotel', label: 'Google Hotels', url: `https://www.google.com/travel/search?q=${enc(`hotels in ${town} ${start} to ${end} ${group} adults`)}` },
    { kind: 'hotel', label: 'Kayak', url: `https://www.kayak.com/hotels/${enc(town)}/${start}/${end}/${group}adults/${rooms}rooms?sort=price_a` },
    { kind: 'hotel', label: 'Expedia', url: `https://www.expedia.com/Hotel-Search?destination=${enc(town)}&startDate=${start}&endDate=${end}&adults=${group}&rooms=${rooms}&sort=PRICE_LOW_TO_HIGH` },
    { kind: 'hotel', label: 'Hotels.com', url: `https://www.hotels.com/Hotel-Search?destination=${enc(town)}&startDate=${start}&endDate=${end}&adults=${group}&rooms=${rooms}&sort=PRICE_LOW_TO_HIGH` },
    { kind: 'home', primary: group >= 3, label: 'Airbnb', url: `https://www.airbnb.com/s/${enc(town)}/homes?checkin=${start}&checkout=${end}&adults=${group}` },
    { kind: 'home', label: 'Vrbo', url: `https://www.vrbo.com/search?destination=${enc(town)}&startDate=${start}&endDate=${end}&adults=${group}&sort=PRICE_LOW_TO_HIGH` },
  );

  if (gateway) {
    // Pick up on arrival day, return on departure day, at the arrival airport.
    links.push(
      { kind: 'car', primary: true, label: 'Kayak', url: `https://www.kayak.com/cars/${gateway}/${start}/${end}?sort=price_a` },
      { kind: 'car', label: 'Expedia', url: `https://www.expedia.com/carsearch?locn=${gateway}&date1=${enc(mdy(start))}&date2=${enc(mdy(end))}&time1=1000AM&time2=1000AM` },
      { kind: 'car', label: 'Skyscanner', url: `https://www.skyscanner.com/carhire/results/${gateway}/${gateway}/${start}T10:00/${end}T10:00/30` },
      { kind: 'car', label: 'Turo', url: `https://turo.com/us/en/search?location=${enc(`${gateway} airport`)}&startDate=${enc(mdy(start))}&endDate=${enc(mdy(end))}&startTime=10%3A00&endTime=10%3A00` },
    );
  }
  return links;
}
