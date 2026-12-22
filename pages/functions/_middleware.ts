// Counts probable bots on page requests, for the admin stats. public/_routes.json limits this to the
// site's pages (and /api), so images, scripts and styles stay plain static files.
// Requests that look like a person pass straight through and nothing about them is recorded.
import { sessionSecret, type Store } from '../../src/lib/accounts';
import { botCounter, botId, detectBot } from '../../src/lib/bots';
import type { Env } from '../../src/worker';

const LIVE_HOST = 'pow.mx-k.com';

export const onRequest: PagesFunction<Env> = async (ctx) => {
  try {
    const { request, env } = ctx;
    const url = new URL(request.url);
    const counter = env.BOTS && botCounter(env.BOTS);
    if (counter && url.hostname === LIVE_HOST && !url.pathname.startsWith('/api/')) {
      const bot = detectBot(request.headers, (request.cf as { asn?: number } | undefined)?.asn);
      if (bot) {
        const who = { ip: request.headers.get('CF-Connecting-IP') ?? '', ua: request.headers.get('User-Agent') ?? '' };
        ctx.waitUntil(botId(bot, who, () => sessionSecret(env.SNOW_KV as unknown as Store, env.SESSION_SECRET))
          .then((id) => counter.record(id, bot))
          .catch((e) => console.error('bot count failed', e)));
      }
    }
  } catch (e) {
    console.error('bot check failed', e); // counting must never get in the way of the page
  }
  return ctx.next();
};
