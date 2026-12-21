"""Turn find_videos.py candidates into src/data/run-videos.ts: the 3 most watched per resort,
preferring different channels so each mountain shows different people's runs.

usage: python pick.py candidates.json src/data/run-videos.ts
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from find_videos import keep, norm  # noqa: E402

HEADER = '''// The three best "top to bottom" ski run videos on YouTube for each resort: full runs from the top
// of the mountain to the base, the most watched among titles that name the resort and say "top to
// bottom", preferring different channels. Found by scripts/videos (YouTube search through yt-dlp), and each
// video was checked live and public through YouTube oEmbed in December 2026. Resorts with no such
// video are left out on purpose; their page links to a YouTube search instead.
export interface RunVideo {
  id: string; // YouTube video id
  title: string;
  channel: string;
}

export const RUN_VIDEOS: Record<string, RunVideo[]> = {
'''


def clean(s):
    return ' '.join(s.replace('\u2014', '-').replace('\u2013', '-').split())


def main():
    cands = json.load(open(sys.argv[1], encoding='utf-8'))
    lines = []
    for rid, vids in cands.items():
        ok = [v for v in sorted(vids, key=lambda v: v.get('views') or 0, reverse=True) if keep(v['title'], v.get('channel'))]
        picked, chans = [], set()
        for v in ok:  # first pass: one per channel
            ch = norm(v.get('channel') or '').strip()
            if ch not in chans and len(picked) < 3:
                chans.add(ch)
                picked.append(v)
        for v in ok:  # then fill up to 3 from channels already used
            if v not in picked and len(picked) < 3:
                picked.append(v)
        picked.sort(key=lambda v: v.get('views') or 0, reverse=True)
        if not picked:
            continue
        lines.append(f'  {json.dumps(rid)}: [')
        for v in picked:
            lines.append(f'    {{ id: {json.dumps(v["id"])}, title: {json.dumps(clean(v["title"]), ensure_ascii=False)}, channel: {json.dumps(clean(v["channel"] or ""), ensure_ascii=False)} }},')
        lines.append('  ],')
    open(sys.argv[2], 'w', encoding='utf-8').write(HEADER + '\n'.join(lines) + '\n};\n')


if __name__ == '__main__':
    main()
