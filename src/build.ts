// Build id for the API edge cache key. The deploy job writes the commit here before a Pages deploy,
// because Pages has no version metadata binding. Workers deploys use CF_VERSION instead.
export const BUILD = 'dev';
