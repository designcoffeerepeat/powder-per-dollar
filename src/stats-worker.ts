// The powder-per-dollar-stats Worker (stats/wrangler.jsonc): one Durable Object that keeps the
// probable bot visits. The logic and the queries are in lib/bots.ts.
import { DurableObject } from 'cloudflare:workers';
import { botStats, saveBot, setUpBots, type Bot } from './lib/bots';

export class BotCounter extends DurableObject {
  constructor(ctx: DurableObjectState, env: unknown) {
    super(ctx, env as never);
    setUpBots(ctx.storage.sql);
  }
  record(id: string, bot: Bot) { saveBot(this.ctx.storage.sql, id, bot); }
  stats() { return botStats(this.ctx.storage.sql); }
}

export default { fetch: () => new Response('Not found', { status: 404 }) };
