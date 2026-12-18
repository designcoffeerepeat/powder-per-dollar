/** The site is served under this path: https://mx-k.com/pow. Pages live in public/pow and every API route starts here. */
export const BASE = '/pow';

/** Old links from before the move to /pow (for example /resort?id=alta or /api/search) go to the same place under /pow. */
export function legacyRedirect(url: URL, method: string): Response | null {
  const { pathname } = url;
  if (pathname === BASE || pathname.startsWith(BASE + '/')) return null;
  const to = new URL(BASE + pathname + url.search, url);
  // 308 keeps the method and body for API calls; pages get a plain permanent redirect.
  return Response.redirect(to.toString(), method === 'GET' || method === 'HEAD' ? 301 : 308);
}
