// Probable bots. Google Analytics drops known bots without saying how many, so the site counts them
// itself: pages/functions/_middleware.ts checks each page request here and records only the ones that
// look automated. Requests that look like a person are never recorded, so this adds no tracking of
// visitors and does not go around their Google Analytics choice.

export type BotKind = 'search' | 'ai' | 'preview' | 'seo' | 'tool' | 'hidden';
export const BOT_KINDS: Record<BotKind, string> = {
  search: 'Search engines',
  ai: 'AI crawlers',
  preview: 'Link previews',
  seo: 'SEO and monitoring',
  tool: 'Other bots and scripts',
  hidden: 'Posing as a browser',
};

export interface Bot {
  kind: BotKind;
  /** Shown to the admin, for example "Googlebot". */
  name: string;
  /** A named bot counts once however many addresses it uses; the rest are told apart by address. */
  named: boolean;
}

/** Bots worth naming. The first match wins, so narrower names come first. */
const KNOWN: [RegExp, BotKind, string][] = [
  [/GPTBot/i, 'ai', 'GPTBot (OpenAI)'],
  [/OAI-SearchBot/i, 'ai', 'OAI-SearchBot (OpenAI)'],
  [/ChatGPT-User/i, 'ai', 'ChatGPT-User (OpenAI)'],
  [/ClaudeBot|Claude-User|Claude-SearchBot|anthropic-ai/i, 'ai', 'ClaudeBot (Anthropic)'],
  [/PerplexityBot|Perplexity-User/i, 'ai', 'PerplexityBot'],
  [/CCBot/i, 'ai', 'CCBot (Common Crawl)'],
  [/Bytespider/i, 'ai', 'Bytespider (ByteDance)'],
  [/meta-external(agent|fetcher)/i, 'ai', 'Meta AI crawler'],
  [/Amazonbot/i, 'ai', 'Amazonbot'],
  [/Googlebot|Google-InspectionTool|GoogleOther|Storebot-Google|APIs-Google|AdsBot-Google/i, 'search', 'Googlebot'],
  [/bingbot|BingPreview|adidxbot/i, 'search', 'Bingbot'],
  [/Applebot/i, 'search', 'Applebot'],
  [/DuckDuckBot|DuckAssistBot/i, 'search', 'DuckDuckBot'],
  [/YandexBot|YandexImages|YandexRenderResourcesBot/i, 'search', 'YandexBot'],
  [/Baiduspider/i, 'search', 'Baiduspider'],
  [/PetalBot/i, 'search', 'PetalBot'],
  [/facebookexternalhit|Facebot/i, 'preview', 'Facebook link preview'],
  [/Twitterbot/i, 'preview', 'X link preview'],
  [/LinkedInBot/i, 'preview', 'LinkedIn link preview'],
  [/Slackbot|Slack-ImgProxy/i, 'preview', 'Slack link preview'],
  [/Discordbot/i, 'preview', 'Discord link preview'],
  [/TelegramBot/i, 'preview', 'Telegram link preview'],
  [/^WhatsApp\//i, 'preview', 'WhatsApp link preview'],
  [/AhrefsBot|AhrefsSiteAudit/i, 'seo', 'AhrefsBot'],
  [/SemrushBot/i, 'seo', 'SemrushBot'],
  [/MJ12bot/i, 'seo', 'MJ12bot'],
  [/DotBot/i, 'seo', 'DotBot'],
  [/UptimeRobot/i, 'seo', 'UptimeRobot'],
  [/Chrome-Lighthouse|PageSpeed/i, 'seo', 'Lighthouse'],
];

/** Anything else that says it is automated. "Cubot" is a phone maker, not a bot. */
const SAYS_BOT = /(?<!cu)bot\b|crawl|spider|slurp|scrap(er|y)|fetcher|monitor(ing)?\b|scanner|headless|phantomjs|puppeteer|playwright|selenium/i;
const HTTP_TOOL = /^(curl|wget|python|go-http-client|java|okhttp|axios|node|undici|got|ruby|perl|php|libwww|httpx|aiohttp|postman|insomnia|apache-httpclient|guzzle)/i;

/** Networks that rent servers. People rarely browse from them, though some VPNs do. */
const SERVER_ASNS = new Set([
  14618, 16509, // Amazon
  396982, // Google Cloud
  8075, // Microsoft Azure
  14061, // DigitalOcean
  16276, // OVH
  24940, 213230, // Hetzner
  63949, // Linode
  20473, // Vultr
  45102, 37963, // Alibaba
  132203, 45090, // Tencent
  136907, // Huawei Cloud
  51167, // Contabo
  12876, // Scaleway
  31898, // Oracle Cloud
]);

const major = (ua: string, name: string) => Number(new RegExp(`${name}/(\\d+)`).exec(ua)?.[1] ?? 0);

/** What a page request looks like: a probable bot, or null for a probable person. An estimate. */
export function detectBot(headers: Headers, asn?: number): Bot | null {
  const ua = (headers.get('User-Agent') ?? '').trim();
  for (const [re, kind, name] of KNOWN) if (re.test(ua)) return { kind, name, named: true };
  if (!ua) return { kind: 'tool', name: 'No browser name', named: false };
  if (SAYS_BOT.test(ua)) {
    const word = /[A-Za-z0-9._-]*(?:bot|crawl|spider|scrap|fetcher|monitor|scanner|headless)[A-Za-z0-9._-]*/i.exec(ua)?.[0];
    return { kind: 'tool', name: (word ?? 'Other bot').slice(0, 40), named: false };
  }
  if (HTTP_TOOL.test(ua) || !/^(Mozilla|Opera)\//.test(ua)) return { kind: 'tool', name: ua.split(/[\s/]/)[0].slice(0, 40), named: false };
  // From here on it claims to be a normal browser.
  if (asn && SERVER_ASNS.has(asn)) return { kind: 'hidden', name: 'Browser on a rented server', named: false };
  // Every browser sends its languages, and Chrome since 80 and Firefox since 90 say how a page was
  // requested. App web views ("; wv)") are left out because not all of them do.
  const saysHow = major(ua, 'Chrome') >= 80 || major(ua, 'Firefox') >= 90;
  if (!headers.get('Accept-Language') || (saysHow && !ua.includes('; wv)') && !headers.get('Sec-Fetch-Mode'))) {
    return { kind: 'hidden', name: 'Browser name, but not a real browser', named: false };
  }
  return null;
}

const DAY = 864e5;
export const BOT_KEEP_DAYS = 7;
/** A bot is written at most this often, so one busy bot can't use up the account's daily D1 writes. */
const REWRITE_MS = 60_000;

async function anonId(key: string, text: string): Promise<string> {
  const enc = new TextEncoder();
  const k = await crypto.subtle.importKey('raw', enc.encode(`bots:${key}`), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(text)));
  return [...sig.slice(0, 12)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

let prunedAt = 0;

/** Records one bot visit. The address is only kept as a keyed hash, and only for unnamed bots. */
export async function recordBot(db: D1Database, bot: Bot, who: { ip: string; ua: string }, key: () => Promise<string>, now = Date.now()) {
  const id = bot.named ? bot.name : await anonId(await key(), `${who.ip}\n${who.ua}`);
  await db.prepare(
    `INSERT INTO bot_visits (id, kind, name, first_seen, last_seen) VALUES (?1, ?2, ?3, ?4, ?4)
     ON CONFLICT(id) DO UPDATE SET last_seen = excluded.last_seen WHERE bot_visits.last_seen < excluded.last_seen - ${REWRITE_MS}`,
  ).bind(id, bot.kind, bot.name, now).run();
  if (now - prunedAt > 36e5) {
    prunedAt = now;
    await db.prepare('DELETE FROM bot_visits WHERE last_seen < ?1').bind(now - BOT_KEEP_DAYS * DAY).run();
  }
}

export interface BotStats {
  now5: number;
  now30: number;
  day: number;
  week: number;
  kinds: { label: string; count: number }[];
  names: { name: string; count: number; lastSeen: string }[];
}

/** Unique probable bots: the last 5 and 30 minutes, 24 hours and 7 days. */
export async function botStats(db: D1Database, now = Date.now()): Promise<BotStats> {
  const since = (ms: number) => now - ms;
  const [totals, kinds, names] = await db.batch<Record<string, any>>([
    db.prepare(`SELECT COUNT(*) AS week, SUM(last_seen >= ?1) AS day, SUM(last_seen >= ?2) AS now30, SUM(last_seen >= ?3) AS now5
      FROM bot_visits WHERE last_seen >= ?4`).bind(since(DAY), since(30 * 60_000), since(5 * 60_000), since(BOT_KEEP_DAYS * DAY)),
    db.prepare('SELECT kind, COUNT(*) AS n FROM bot_visits WHERE last_seen >= ?1 GROUP BY kind ORDER BY n DESC').bind(since(DAY)),
    db.prepare('SELECT name, COUNT(*) AS n, MAX(last_seen) AS seen FROM bot_visits WHERE last_seen >= ?1 GROUP BY name ORDER BY n DESC, seen DESC LIMIT 12').bind(since(DAY)),
  ]);
  const t = totals.results[0] ?? {};
  return {
    now5: t.now5 ?? 0,
    now30: t.now30 ?? 0,
    day: t.day ?? 0,
    week: t.week ?? 0,
    kinds: kinds.results.map((r) => ({ label: BOT_KINDS[r.kind as BotKind] ?? r.kind, count: r.n })),
    names: names.results.map((r) => ({ name: r.name, count: r.n, lastSeen: new Date(r.seen).toISOString() })),
  };
}
