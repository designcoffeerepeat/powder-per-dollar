const R_KM = 6371;
const rad = (d: number) => (d * Math.PI) / 180;

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R_KM * Math.asin(Math.sqrt(a));
}

/** Closest item to a point, or null for an empty list. */
export function nearest<T extends { lat: number; lon: number }>(items: T[], lat: number, lon: number): T | null {
  let best: T | null = null;
  let bestKm = Infinity;
  for (const it of items) {
    const km = haversineKm(lat, lon, it.lat, it.lon);
    if (km < bestKm) [best, bestKm] = [it, km];
  }
  return best;
}
