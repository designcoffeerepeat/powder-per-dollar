// Food and drink, and ski rental, estimates per person. Hand-set from typical menu and rental shop
// prices for each region, winter 2026/27, in USD (euros at about 1.15, francs at 1.25).
// They are estimates, not quotes: spot-check each season.
import type { Region } from './resorts';

export interface AreaCosts {
  /** Eating out for a day: breakfast, lunch on the mountain, dinner in town and one drink. */
  foodDay: number;
  /** Adult ski or snowboard package (skis, boots, poles) for a day from the resort's own rental shop, walk-up. */
  resortRentalDay: number;
  /** The same package from an independent shop in town or on the drive in, booked ahead online. */
  shopRentalDay: number;
}

export const AREA_COSTS: Record<Region, AreaCosts> = {
  colorado: { foodDay: 100, resortRentalDay: 95, shopRentalDay: 55 },
  'southern-rockies': { foodDay: 75, resortRentalDay: 70, shopRentalDay: 45 },
  utah: { foodDay: 90, resortRentalDay: 85, shopRentalDay: 50 },
  'northern-rockies': { foodDay: 90, resortRentalDay: 80, shopRentalDay: 50 },
  california: { foodDay: 95, resortRentalDay: 90, shopRentalDay: 55 },
  pnw: { foodDay: 80, resortRentalDay: 70, shopRentalDay: 45 },
  'western-canada': { foodDay: 80, resortRentalDay: 70, shopRentalDay: 45 },
  northeast: { foodDay: 85, resortRentalDay: 80, shopRentalDay: 50 },
  'eastern-canada': { foodDay: 70, resortRentalDay: 65, shopRentalDay: 40 },
  'french-alps': { foodDay: 85, resortRentalDay: 55, shopRentalDay: 38 },
  'swiss-alps': { foodDay: 120, resortRentalDay: 75, shopRentalDay: 55 },
  'austrian-alps': { foodDay: 85, resortRentalDay: 55, shopRentalDay: 40 },
  'italian-alps': { foodDay: 70, resortRentalDay: 45, shopRentalDay: 32 },
  pyrenees: { foodDay: 60, resortRentalDay: 40, shopRentalDay: 28 },
  nordics: { foodDay: 95, resortRentalDay: 60, shopRentalDay: 45 },
  'eastern-europe': { foodDay: 45, resortRentalDay: 30, shopRentalDay: 20 },
  // El Colorado's shop charges 46,000 pesos a day and Portillo's $39 plus tax (2026 season).
  'chilean-andes': { foodDay: 75, resortRentalDay: 50, shopRentalDay: 40 },
};
