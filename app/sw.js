/* Service Worker — موسوعة الدعاة
 * يخزّن هيكل التطبيق (app shell) فقط لفتح فوري حتى من غير نت،
 * ولا يعترض أو يكسّر بث الصوت الخارجي من archive.org أبدًا.
 */
const CACHE_NAME = "mwd-shell-v1";
const SHELL_FILES = ["./", "./index.html", "./manifest.webmanifest", "./icon.svg"];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(SHELL_FILES))
      .then(() => self.skipWaiting())
      .catch(() => {})
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
      .catch(() => {})
  );
});

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;
  let url;
  try { url = new URL(req.url); } catch (e) { return; }
  // تجاهل الطلبات الخارجية (archive.org وغيرها) حتى لا يتأثر بث الصوت
  if (url.origin !== self.location.origin) return;

  // سياسة Network-first لصفحة HTML حتى تصل التحديثات فور اعتمادها مع fallback للكاش عند انقطاع النت
  if (req.mode === "navigate" || url.pathname.endsWith(".html") || url.pathname.endsWith("/")) {
    event.respondWith(
      fetch(req)
        .then(res => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then(c => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req).then(hit => hit || caches.match("./index.html")))
    );
    return;
  }

  // بقية ملفات الواجهة المحلية: Cache-first ثم الشبكة
  event.respondWith(
    caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res && res.ok) {
        const copy = res.clone();
        caches.open(CACHE_NAME).then(c => c.put(req, copy)).catch(() => {});
      }
      return res;
    }))
  );
});
