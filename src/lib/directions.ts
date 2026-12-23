// Where Google Maps driving directions go for a resort. The starting point is the visitor's home
// address, which only the browser adds (public/directions.js): it is never sent to these APIs.
import { AIRPORT_BY_IATA } from '../data/airports';
import { isOverseas, stateOf, type Resort } from '../data/resorts';

export interface Directions {
  /** Place to look up in Google Maps, e.g. "Alta ski resort, UT". */
  to: string;
  /** Fixed starting point. Set only for Europe and Chile, which nobody can drive to from a home airport we offer. */
  from: string | null;
}

/** Resorts whose usual "<name> ski resort, <state>" finds nothing or the wrong place in Google Maps (checked Dec 2026). */
const PLACES: Record<string, string> = {
  heavenly: 'Heavenly Mountain Resort, South Lake Tahoe, CA',
  sugarloaf: 'Sugarloaf Mountain Resort, Carrabassett Valley, ME',
  grandvalira: 'Grandvalira, Soldeu, Andorra',
  zermatt: 'Zermatt, Switzerland', // otherwise a hotel called Mountain Resort
};

export function directionsFor(resort: Resort, gateway = resort.gateways[0]?.iata): Directions {
  const name = resort.name.replace(/\s*\(.*\)/, '');
  const airport = isOverseas(resort) && gateway ? AIRPORT_BY_IATA[gateway] : null;
  return {
    to: PLACES[resort.id] ?? `${name}${/\bski\b/i.test(name) ? '' : ' ski resort'}, ${stateOf(resort)}`,
    from: airport ? `${airport.name} airport (${airport.iata})` : null,
  };
}
