// Every /api/* request on the Pages site runs the same Hono app as the Worker.
// Static pages and assets are served by Pages directly and never reach this function.
import app, { type Env } from '../../../src/worker';

export const onRequest: PagesFunction<Env> = (ctx) =>
  app.fetch(ctx.request, ctx.env, { waitUntil: (p) => ctx.waitUntil(p), passThroughOnException: () => ctx.passThroughOnException(), props: {} });
