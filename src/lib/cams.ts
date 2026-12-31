import { LIVE_CAMS, type LiveCam } from '../data/live-cams';

/** One cam's still on YouTube, as scripts/cams.ts last saw it. */
export interface StillState {
  /** YouTube numbers each new still, about one every 5 minutes. */
  etag: string;
  /** When the still was last seen to change. */
  changedAt: string;
  /** Largest size YouTube has for this stream. */
  size: 'sddefault' | 'hqdefault';
}

export interface CamsSnapshot {
  checkedAt: string;
  stills: Record<string, StillState>;
}

export interface CamView {
  name: string;
  elevationFt?: number;
  embed: string;
  still: string | null;
}

const HOUR = 3600_000;
/** Without a check this recent, no still can be called current. */
const CHECK_MAX_AGE = 12 * HOUR;
/** A still that has not changed for this long means the stream has ended. */
const GONE_AFTER = 24 * HOUR;

/** YouTube numbers automatic stills from 1. An uploaded picture has 0 or its upload time in seconds instead. */
export const isAutoStill = (etag: string) => /^\d+$/.test(etag) && Number(etag) > 0 && Number(etag) < 1e9;

/**
 * The cams to show for a resort. YouTube keeps serving the last still of a stream that has ended, so a still
 * is shown only while the hourly check sees it change. Until then the tile is plain, and after a day it is hidden.
 */
export function camsFor(id: string, snap: CamsSnapshot | null, now = Date.now()): CamView[] {
  const checked = snap ? Date.parse(snap.checkedAt) : 0;
  const recent = now - checked < CHECK_MAX_AGE;
  return (LIVE_CAMS[id] ?? []).flatMap((c: LiveCam) => {
    const s = c.noStill ? undefined : snap?.stills[c.youtubeId];
    if (recent && s && checked - Date.parse(s.changedAt) > GONE_AFTER) return [];
    const still = recent && s && s.changedAt === snap!.checkedAt ? `https://i.ytimg.com/vi/${c.youtubeId}/${s.size}_live.jpg` : null;
    return [{ name: c.name, elevationFt: c.elevationFt, embed: c.embed ?? `https://www.youtube.com/embed/${c.youtubeId}?autoplay=1&mute=1`, still }];
  });
}
