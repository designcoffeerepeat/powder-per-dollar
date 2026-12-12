import type { Resort } from '../data/resorts';
import { addDays } from './dates';

// Plain deep links (no affiliate IDs). URL formats change; a scheduled check should verify them.
export interface DeepLink {
  label: string;
  url: string;
  kind: 'flight' | 'lodging' | 'car';
}

const enc = encodeURIComponent;

export function deepLinks(resort: Resort, origin: string, gateway: string | null, start: string, nights: number, group: number): DeepLink[] {
  const end = addDays(start, nights);
  const rooms = Math.ceil(group / 2);
  const links: DeepLink[] = [];
  if (gateway && gateway !== origin) {
    links.push({ kind: 'flight', label: 'Google Flights', url: `https://www.google.com/travel/flights?q=${enc(`Flights to ${gateway} from ${origin} on ${start} through ${end}`)}` });
    links.push({ kind: 'flight', label: 'Kayak flights', url: `https://www.kayak.com/flights/${origin}-${gateway}/${start}/${end}/${group}adults` });
  }
  links.push({ kind: 'lodging', label: 'Booking.com', url: `https://www.booking.com/searchresults.html?ss=${enc(resort.town)}&checkin=${start}&checkout=${end}&group_adults=${group}&no_rooms=${rooms}` });
  links.push({ kind: 'lodging', label: 'Airbnb', url: `https://www.airbnb.com/s/${enc(resort.town)}/homes?checkin=${start}&checkout=${end}&adults=${group}` });
  links.push({ kind: 'lodging', label: 'Vrbo', url: `https://www.vrbo.com/search?destination=${enc(resort.town)}&startDate=${start}&endDate=${end}&adults=${group}` });
  if (gateway) {
    links.push({ kind: 'car', label: 'Kayak cars', url: `https://www.kayak.com/cars/${gateway}/${start}/${end}` });
  }
  return links;
}
