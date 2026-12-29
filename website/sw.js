const CACHE = "ema-web-v67";
const ASSETS = [
  "./",
  "./index.html",
  "./app.html",
  "./ema-mark.svg",
  "./ema-entry-flow.js",
  "./ema-particle-welcome.js",
  "./ema-particle-orb.js",
  "./ema-chat-particle-orb.js",
  "./manifest.webmanifest",
  "./ema-modules.js",
  "./ema-modules.css",
  "./ema-account.js",
  "./ema-account.css",
  "./ema-social.js",
  "./ema-social.css",
  "./ema-core-spaces.js",
  "./ema-core-spaces.css",
  "./ema-floating-toolbar.js?v=20261229-2",
  "./ema-floating-toolbar.css"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(key => key.startsWith("ema-web-") && key !== CACHE)
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Stream the cinematic intro video directly; do not cache its 19 MB media response.
  if (url.pathname.endsWith("/preview60fps.mp4")) return;

  // Page navigations (especially /app.html) must try the real URL first.
  // Never replace a failed app-page request with index.html.
  if (request.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok) {
          const copy = response.clone();
          const cache = await caches.open(CACHE);
          await cache.put(request, copy);
        }
        return response;
      } catch (error) {
        const cachedPage = await caches.match(request);
        if (cachedPage) return cachedPage;
        return new Response(
          "<!doctype html><html lang=\"fa\" dir=\"rtl\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>اتصال برقرار نشد</title><body style=\"font-family:sans-serif;padding:32px;line-height:2\"><h2>اتصال به صفحه برقرار نشد</h2><p>لطفاً اتصال اینترنت را بررسی و صفحه را دوباره بارگذاری کن.</p></body></html>",
          { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } }
        );
      }
    })());
    return;
  }

  // For assets, prefer a cached copy, then update the cache from the network.
  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response.ok) {
        const copy = response.clone();
        const cache = await caches.open(CACHE);
        await cache.put(request, copy);
      }
      return response;
    } catch (error) {
      return new Response("", { status: 504, statusText: "Gateway Timeout" });
    }
  })());
});
