importScripts("/sw-policy.js");

const CACHE_NAME = "linguaflow-shell-v2";
const SHELL = ["/", "/manifest.webmanifest"];
const { isAllowedNavigation, isCacheableRequest, isPublicResponse, cachePrefix } = self.LinguaFlowSWPolicy;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then(async (cache) => {
    for (const path of SHELL) {
      const request = new Request(path, { credentials: "omit" });
      const response = await fetch(request);
      if (response.ok && isPublicResponse(response)) await cache.put(request, response);
    }
  }).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key.startsWith(cachePrefix) && key !== CACHE_NAME).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const navigationFallback = request.mode === "navigate" && isAllowedNavigation(new URL(request.url));
  if (!isCacheableRequest(request) && !navigationFallback) return;
  event.respondWith(fetch(request).then((response) => {
    if (isCacheableRequest(request) && response.ok && isPublicResponse(response)) {
      const copy = response.clone();
      void caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
    }
    return response;
  }).catch(async () => {
    if (request.mode !== "navigate") throw new Error("Network unavailable for a non-navigation asset.");
    return (await caches.match(request)) || (await caches.match("/"));
  }));
});
