self.addEventListener("install", (event) => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(clients.claim());
});

self.addEventListener("fetch", (event) => {
  // Simple fetch-through for now, can be expanded to cache assets
  event.respondWith(fetch(event.request).catch(() => new Response("Offline Mode")));
});
