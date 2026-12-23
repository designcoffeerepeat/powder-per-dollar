import { AIRPORT_BY_IATA } from '../data/airports';
import { isOverseas, type Resort } from '../data/resorts';
import { addDays } from './dates';

// Plain deep links (no affiliate IDs) to booking and price comparison sites, prefilled with
// the route, dates and group size. URL formats change without notice; spot-check them each season.
export type LinkKind = 'flight' | 'hotel' | 'home' | 'car' | 'transfer';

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
  transfer: 'Train and bus transfers',
};

const enc = encodeURIComponent;
/** 2027-01-08 -> 01/08/2027 */
const mdy = (iso: string) => `${iso.slice(5, 7)}/${iso.slice(8, 10)}/${iso.slice(0, 4)}`;
/** 2027-01-08 -> 270108 */
const yymmdd = (iso: string) => iso.slice(2).replaceAll('-', '');
/** 'Chamonix-Mont-Blanc, France' -> 'Chamonix-Mont-Blanc' as Rome2rio writes place names. */
const r2r = (place: string) => enc(place.split(',')[0].trim().replace(/\s+/g, '-'));

export function deepLinks(resort: Resort, origin: string, gateway: string | null, start: string, nights: number, group: number): DeepLink[] {
  const end = addDays(start, nights);
  const rooms = Math.ceil(group / 2);
  const town = resort.town;
  // Lodging searches use the resort's own name and state or country ("Alta, UT"), since the town field
  // for some resorts is a city an hour away (Alta's is Salt Lake City).
  const stay = `${resort.name}, ${town.split(',').pop()!.trim()}`;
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
    { kind: 'hotel', primary: true, label: 'Booking.com', url: `https://www.booking.com/searchresults.html?ss=${enc(stay)}&checkin=${start}&checkout=${end}&group_adults=${group}&no_rooms=${rooms}&order=price` },
    { kind: 'hotel', label: 'Google Hotels', url: `https://www.google.com/travel/search?q=${enc(`hotels in ${stay} ${start} to ${end} ${group} adults`)}` },
    { kind: 'hotel', label: 'Expedia', url: `https://www.expedia.com/Hotel-Search?destination=${enc(stay)}&startDate=${start}&endDate=${end}&adults=${group}&rooms=${rooms}&sort=PRICE_LOW_TO_HIGH` },
    { kind: 'hotel', label: 'Hotels.com', url: `https://www.hotels.com/Hotel-Search?destination=${enc(stay)}&startDate=${start}&endDate=${end}&adults=${group}&rooms=${rooms}&sort=PRICE_LOW_TO_HIGH` },
    { kind: 'home', primary: true, label: 'Airbnb', url: `https://www.airbnb.com/s/${enc(stay)}/homes?checkin=${start}&checkout=${end}&adults=${group}` },
    { kind: 'home', primary: true, label: 'Vrbo', url: `https://www.vrbo.com/search?destination=${enc(stay)}&startDate=${start}&endDate=${end}&adults=${group}&sort=PRICE_LOW_TO_HIGH` },
  );

  const overseas = isOverseas(resort);
  if (gateway && overseas) {
    // Most resorts in Europe and Chile are reached by train or coach, so show the options from the airport.
    const airport = AIRPORT_BY_IATA[gateway]?.name ?? gateway;
    links.push({ kind: 'transfer', primary: resort.carNeeded === 'no', label: 'Rome2rio', url: `https://www.rome2rio.com/s/${r2r(`${airport} Airport`)}/${r2r(town)}` });
  }

  if (gateway) {
    // Pick up on arrival day, return on departure day, at the arrival airport.
    links.push(
      { kind: 'car', primary: !overseas || resort.carNeeded !== 'no', label: 'Kayak', url: `https://www.kayak.com/cars/${gateway}/${start}/${end}?sort=price_a` },
      { kind: 'car', label: 'Expedia', url: `https://www.expedia.com/carsearch?locn=${gateway}&date1=${enc(mdy(start))}&date2=${enc(mdy(end))}&time1=1000AM&time2=1000AM` },
      { kind: 'car', label: 'Skyscanner', url: `https://www.skyscanner.com/carhire/results/${gateway}/${gateway}/${start}T10:00/${end}T10:00/30` },
    );
    if (!overseas) links.push(
      { kind: 'car', label: 'Turo', url: `https://turo.com/us/en/search?location=${enc(`${gateway} airport`)}&startDate=${enc(mdy(start))}&endDate=${enc(mdy(end))}&startTime=10%3A00&endTime=10%3A00` },
    );
  }
  return links;
}
