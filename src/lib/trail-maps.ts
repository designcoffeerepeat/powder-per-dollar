// Map links for a resort page: the official map where we have it, plus OnTheSnow's copy for every resort.
import { TRAIL_MAPS, type TrailMap } from '../data/trail-maps';
import { ONTHESNOW_BASE, ONTHESNOW_PATHS, ONTHESNOW_UK_BASE } from './lifts';

export interface MapLink {
  label: string;
  url: string;
}

/** OnTheSnow's trail map page: /trailmap on the .com, /pistemap on the UK site for European resorts. */
export function onTheSnowMapUrl(id: string): string | null {
  const path = ONTHESNOW_PATHS[id];
  if (!path) return null;
  return path.startsWith('uk:') ? `${ONTHESNOW_UK_BASE}/${path.slice(3)}/pistemap` : `${ONTHESNOW_BASE}/${path}/trailmap`;
}

export function trailMapFor(id: string, name: string, mountainReport: string | null): (TrailMap & { links: MapLink[] }) | null {
  const m = TRAIL_MAPS[id] ?? {};
  const links: MapLink[] = [];
  if (m.page) links.push({ label: m.embed ? `Full screen map on ${name}'s site` : `Official trail map`, url: m.page });
  if (m.pdf) links.push({ label: 'Printable trail map (PDF)', url: m.pdf });
  const ots = onTheSnowMapUrl(id);
  if (ots) links.push({ label: 'Trail map on OnTheSnow', url: ots });
  if (mountainReport) links.push({ label: 'Lifts and trails open today', url: mountainReport });
  if (!m.embed && !links.length) return null;
  return { ...m, links };
}
