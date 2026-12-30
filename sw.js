/* Offline support. Change VERSION whenever any file in this folder changes. */
var VERSION = "sichuan-v13";
var CORE = ["./", "index.html", "css/styles.css", "js/data.js", "js/app.js", "manifest.webmanifest"];
/* Map library: nice to have, so a failure here must not block the install. */
var EXTRA = [
  "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css",
  "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"
];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) {
    return c.addAll(CORE.map(function (u) { return new Request(u, { cache: "reload" }); })).then(function () {
      EXTRA.forEach(function (u) { c.add(u).catch(function () {}); });
      return self.skipWaiting();
    });
  }));
});

self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf("sichuan-") === 0 && k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

/* Answer from the saved copy first, so a weak or blocked connection never stalls the page. */
self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET") return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(function (hit) {
    return hit || fetch(e.request);
  }));
});
