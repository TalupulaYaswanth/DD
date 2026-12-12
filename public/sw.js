// Minimal pass-through service worker for PWA installability.
// Intentionally does NOT cache authenticated pages, APIs, or private media streams.
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", () => {
  // Let browser network + HTTP cache rules handle all requests directly.
});
