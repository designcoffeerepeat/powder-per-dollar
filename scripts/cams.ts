// Check which live cam stills on YouTube are still being replaced, and write cams.json.
// Usage: npx tsx scripts/cams.ts [outfile] [previous.json]
// Compares each still's number with the previous run's. Cams the previous run did not have are read twice, 6 minutes apart.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { LIVE_CAMS } from '../src/data/live-cams';
import { isAutoStill, type CamsSnapshot, type StillState } from '../src/lib/cams';

const out = process.argv[2] ?? 'cams.json';
const prevFile = process.argv[3];
const CONCURRENCY = 6;
const RECHECK_MS = 6 * 60_000;

type Still = Pick<StillState, 'etag' | 'size'>;

async function readStill(id: string): Promise<Still | null> {
  for (const size of ['sddefault', 'hqdefault'] as const) {
    const res = await fetch(`https://i.ytimg.com/vi/${id}/${size}_live.jpg`, { method: 'HEAD', signal: AbortSignal.timeout(15_000) });
    if (res.status === 404) continue;
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const etag = (res.headers.get('etag') ?? '').replace(/^W\/|"/g, '');
    return isAutoStill(etag) ? { etag, size } : null;
  }
  return null;
}

/** Stills by id: null has no automatic still; ids that could not be read are left out. */
async function readAll(ids: string[]): Promise<Map<string, Still | null>> {
  const found = new Map<string, Still | null>();
  const queue = [...ids];
  await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
    for (let id = queue.shift(); id; id = queue.shift()) {
      try {
        found.set(id, await readStill(id));
      } catch (e) {
        console.warn(`${id}: ${(e as Error).message}`);
      }
    }
  }));
  return found;
}

function loadPrevious(): CamsSnapshot | null {
  try {
    const p = prevFile && existsSync(prevFile) ? (JSON.parse(readFileSync(prevFile, 'utf8')) as CamsSnapshot) : null;
    return p?.stills ? p : null;
  } catch {
    return null; // first run: the key does not exist yet
  }
}

async function main() {
  const cams = Object.entries(LIVE_CAMS).flatMap(([resort, list]) => list.map((c) => ({ ...c, resort })));
  const ids = cams.filter((c) => !c.noStill).map((c) => c.youtubeId);
  const before = new Map<string, StillState>(Object.entries(loadPrevious()?.stills ?? {}));
  let now = await readAll(ids);

  const fresh = ids.filter((id) => !before.has(id) && now.get(id));
  if (fresh.length) {
    console.log(`${fresh.length} new cams: reading them again in 6 minutes`);
    // Not seen to change yet, so they start as old as the clock goes until the second read.
    for (const id of fresh) before.set(id, { ...now.get(id)!, changedAt: new Date(Date.now() - 3600_000).toISOString() });
    await new Promise((r) => setTimeout(r, RECHECK_MS));
    now = await readAll(ids);
  }
  if (now.size < ids.length * 0.5) throw new Error(`Only ${now.size} of ${ids.length} stills could be read`);

  const snap: CamsSnapshot = { checkedAt: new Date().toISOString(), stills: {} };
  const stuck: string[] = [];
  for (const c of cams) {
    if (c.noStill) continue;
    const old = before.get(c.youtubeId);
    const cur = now.get(c.youtubeId);
    const changed = !!cur && !!old && cur.etag !== old.etag;
    if (cur && changed) snap.stills[c.youtubeId] = { ...cur, changedAt: snap.checkedAt };
    else if (old) snap.stills[c.youtubeId] = { ...old, ...cur };
    if (!changed) stuck.push(`${c.resort} ${c.name} (${c.youtubeId})${old ? ` since ${snap.stills[c.youtubeId].changedAt}` : ''}`);
  }
  writeFileSync(out, JSON.stringify(snap));
  console.log(`Wrote ${out}: ${ids.length - stuck.length} of ${ids.length} stills are changing`);
  if (stuck.length) console.warn(`::warning::Not changing: ${stuck.join('; ')}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
