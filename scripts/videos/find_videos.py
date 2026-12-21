"""Find the most watched "top to bottom" ski run videos on YouTube for each resort.

Free: uses yt-dlp's YouTube search (no API key) and YouTube's public oEmbed endpoint to confirm
each video is live and public. Run by .github/workflows/videos.yml; writes candidates JSON that a
person reviews before it goes into src/data/run-videos.ts.

usage: python find_videos.py resorts.tsv out.json
"""
import json
import re
import sys
import time
import unicodedata
import urllib.request
import urllib.parse

from yt_dlp import YoutubeDL

# Words a video title must contain for each resort, when the resort name alone is too long or too
# loose. Each entry is a list of alternatives; any one is enough. Lower case, no accents.
ALIASES = {
    'copper': ['copper'],
    'arapahoe-basin': ['arapahoe', 'a-basin', 'abasin'],
    'aspen-snowmass': ['aspen', 'snowmass', 'highlands'],
    'taos': ['taos'],
    'palisades-tahoe': ['palisades', 'squaw', 'alpine meadows'],
    'mammoth': ['mammoth'],
    'bear-mountain': ['bear mountain', 'big bear'],
    'crystal': ['crystal mountain'],
    'mt-bachelor': ['bachelor'],
    'whistler': ['whistler', 'blackcomb'],
    'banff-sunshine': ['sunshine'],
    'chamonix': ['chamonix', 'grands montets', 'brevent', 'flegere', 'vallee blanche'],
    'avoriaz': ['avoriaz'],
    'davos-klosters': ['davos', 'klosters', 'parsenn'],
    'andermatt': ['andermatt', 'sedrun', 'disentis'],
    'engelberg': ['engelberg', 'titlis'],
    'grindelwald': ['grindelwald', 'wengen', 'lauberhorn', 'jungfrau'],
    'st-anton': ['st anton', 'st. anton', 'sankt anton', 'stanton'],
    'lech-zurs': ['lech', 'zurs'],
    'obergurgl': ['obergurgl', 'hochgurgl'],
    'mayrhofen': ['mayrhofen', 'zillertal'],
    'saalbach': ['saalbach', 'hinterglemm'],
    'kaprun': ['zell am see', 'kaprun', 'kitzsteinhorn'],
    'pitztal': ['pitztal'],
    'montafon': ['montafon', 'silvretta'],
    'garmisch': ['garmisch', 'zugspitze', 'kandahar'],
    'cortina': ['cortina'],
    'val-di-fassa': ['val di fassa', 'fassa', 'canazei', 'belvedere'],
    'madonna-di-campiglio': ['campiglio'],
    'cervinia': ['cervinia'],
    'sestriere': ['sestriere', 'via lattea'],
    'grandvalira': ['grandvalira', 'andorra'],
    'baqueira': ['baqueira'],
    'jasna': ['jasna'],
    'val-disere': ["val d'isere", 'val disere', 'val d isere'],
    'alpe-dhuez': ["alpe d'huez", 'alpe dhuez', 'alpe d huez'],
    'les-2-alpes': ['2 alpes', 'deux alpes'],
    'st-moritz': ['st moritz', 'st. moritz', 'corviglia'],
    'stevens-pass': ['stevens pass'],
    'crans-montana': ['crans montana', 'crans-montana'],
    'are': ['are', 'areskutan'],
}

PHRASES = ['top to bottom', 'top-to-bottom', 'top 2 bottom', 'summit to base', 'top to base', 'summit to bottom']
# Not a ski run from the top of the mountain: bikes, sleds, summer, and terrain park laps.
EXCLUDE = ['#shorts', 'mtb', 'bike', 'summer', 'hike', 'hiking', 'luglio', 'rodeline', 'toboggan', 'sledding',
           'terrain park', 'snowpark', 'snow park', 'peace park', 'pinball park', 'main park', 'southpark', 'park run',
           'park lap', 'parks', 'park with', 'park top to bottom', 'jib line', ' p60 ', 'bergstadl']
EXCLUDE_CHANNELS = ['onboard european snowboard magazine', 'bikerste666', 'piotrekmtb']


def keep(title, channel):
    t, c = norm(title), norm(channel or '').strip()
    return not any(x in t for x in EXCLUDE) and c not in EXCLUDE_CHANNELS


def norm(s):
    s = unicodedata.normalize('NFKD', s.replace('\u2019', "'").replace('\u2018', "'"))
    s = ''.join(c for c in s if not unicodedata.combining(c))
    return ' ' + re.sub(r'\s+', ' ', s.lower()) + ' '


# Titles that name a different place with the same word.
NOT_THIS = {'alta': ['alta badia'], 'are': ['you are', 'are you', 'we are', 'they are', 'are the', 'are a ']}


def terms_for(rid, name):
    raw = ALIASES.get(rid) or [re.sub(r'\(.*?\)', '', name)]
    return [re.compile(r'(?<![a-z])' + re.escape(norm(t).strip()) + r'(?![a-z])') for t in raw]


def search(query, n=30):
    opts = {'quiet': True, 'skip_download': True, 'extract_flat': True, 'noplaylist': True}
    with YoutubeDL(opts) as ydl:
        info = ydl.extract_info(f'ytsearch{n}:{query}', download=False)
    return info.get('entries') or []


def oembed_ok(vid):
    url = 'https://www.youtube.com/oembed?format=json&url=' + urllib.parse.quote(f'https://www.youtube.com/watch?v={vid}', safe='')
    try:
        with urllib.request.urlopen(url, timeout=20) as r:
            if r.status != 200:
                return None
            return json.load(r)
    except Exception:
        return None


def main():
    resorts_path, out_path = sys.argv[1], sys.argv[2]
    rows = [l.rstrip('\n').split('\t') for l in open(resorts_path, encoding='utf-8') if l.strip()]
    out = {}
    for rid, name, country in rows:
        terms = terms_for(rid, name)
        seen = {}
        for q in (f'{name} top to bottom', f'{name} top to bottom ski run'):
            try:
                for e in search(q):
                    if e and e.get('id') and e['id'] not in seen:
                        seen[e['id']] = e
            except Exception as ex:  # keep going: one failed search should not stop the run
                print(f'search failed for {rid}: {ex}', file=sys.stderr)
            time.sleep(1.5)
        cands = []
        for e in seen.values():
            title = norm(e.get('title') or '')
            dur = e.get('duration') or 0
            if not any(t.search(title) for t in terms):
                continue
            if any(x in title for x in NOT_THIS.get(rid, [])):
                continue
            if not any(p in title for p in PHRASES):
                continue
            if not keep(e.get('title') or '', e.get('channel')):
                continue
            if dur and (dur < 90 or dur > 3 * 3600):
                continue
            cands.append(e)
        cands.sort(key=lambda e: e.get('view_count') or 0, reverse=True)
        picked = []
        for e in cands[:8]:
            meta = oembed_ok(e['id'])
            if not meta:
                continue
            picked.append({
                'id': e['id'],
                'title': meta.get('title') or e.get('title'),
                'channel': meta.get('author_name') or e.get('channel'),
                'views': e.get('view_count'),
                'durationS': e.get('duration'),
            })
            if len(picked) >= 6:
                break
        out[rid] = picked
        print(f'{rid}: {len(cands)} matches, {len(picked)} verified', flush=True)
    json.dump(out, open(out_path, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main()
