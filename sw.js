// עובד גם בלי קליטה: כל האפליקציה, כולל ספריות התלת-ממד, נשמרת במכשיר. רשת קודם, כדי שגרסה חדשה תיכנס מיד.
const CACHE = 'tikun-studio-v14';
const CDN = 'https://cdn.jsdelivr.net/npm/';
const LIBS = ['three@0.147.0/build/three.min.js', 'three@0.147.0/examples/js/controls/OrbitControls.js', 'three@0.147.0/examples/js/loaders/GLTFLoader.js', 'meshoptimizer@0.18.1/meshopt_decoder.js'].map((f) => CDN + f);
const FILES = ['./', 'home.css', 'home.js', 'store.js', 'github.js', 'outbox.js', 'briefs.js', 'transport.js', 'share.js', 'share.css', 'models.js', 'order-form.js', 'print-sheet.js', 'printers.js', 'files.js', 'studio.html', 'studio-page.css', 'studio-page.js', 'free-edit.js', 'shrink.js', 'invoices.html', 'invoices.js', 'invoice-report.js', 'scan.js', 'scan-sheet.js', 'invoices.css', 'tikun-studio.js', 'kupa770.glb', 'mikdash.glb', 'kupa770.jpg', 'mikdash.jpg', 'kupa770-gold.jpg', 'kupa770-silver.jpg', 'kupa770-copper.jpg', 'mikdash-gold.jpg', 'mikdash-silver.jpg', 'mikdash-copper.jpg', 'TaameyFrankCLM-Medium.ttf', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll([...FILES.map((f) => new Request(f, { cache: 'reload' })), ...LIBS])).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => k.startsWith('tikun-studio-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  const lib = LIBS.includes(url.href);
  if (!lib && !url.href.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE), saved = () => cache.match(e.request, { ignoreSearch: true });
    if (lib) return (await saved()) ?? fetch(e.request); // גרסה קבועה, אין מה לרענן
    try {
      const res = await Promise.race([fetch(e.request, { cache: 'no-cache' }), new Promise((_, no) => setTimeout(no, 4000))]);
      if (res.ok) cache.put(url.origin + url.pathname, res.clone());
      return res;
    } catch { return (await saved()) ?? fetch(e.request); }
  })());
});
