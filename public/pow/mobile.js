// Phones get the simple app at /pow/app/. "Full site" links (/pow/?full=1) keep this tab on the full site,
// and shared search links (any other query) always open the full site.
(function () {
  try {
    var q = location.search;
    if (/[?&]full=1/.test(q)) { sessionStorage.setItem('ppd.full', '1'); return; }
    if (q || sessionStorage.getItem('ppd.full')) return;
    if (matchMedia('(max-width: 640px) and (pointer: coarse)').matches) location.replace('/pow/app/');
  } catch (e) { /* stay on the full site */ }
})();
