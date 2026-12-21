// Prints "id<TAB>name<TAB>country" for every resort, the input to find_videos.py.
import { RESORTS } from '../../src/data/resorts';
for (const r of RESORTS) console.log(`${r.id}\t${r.name}\t${r.country}`);
