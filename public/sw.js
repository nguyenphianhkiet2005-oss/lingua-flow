importScripts("/sw-policy.js");

const CACHE_NAME = "linguaflow-shell-v3";
const OFFLINE_PAGE = "/offline.html";
const { isOfflineNavigation, isCacheableRequest, isPublicResponse, cachePrefix } = self.LinguaFlowSWPolicy;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then(async (cache) => {
    const request = new Request(OFFLINE_PAGE, { credentials: "omit", cache: "reload" });
    const response = await fetch(request);
    if (!response.ok || response.redirected || !isPublicResponse(response)) {
      throw new Error("The offline page could not be installed.");
    }
    await cache.put(request, response);
  }).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key.startsWith(cachePrefix) && key !== CACHE_NAME).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (isOfflineNavigation(request)) {
    event.respondWith(fetch(request).catch(async () => {
      const cache = await caches.open(CACHE_NAME);
      return (await cache.match(OFFLINE_PAGE)) ?? Response.error();
    }));
    return;
  }
  if (!isCacheableRequest(request)) return;
  const network = fetch(request);
  event.waitUntil(network.then(async (response) => {
    if (response.ok && !response.redirected && isPublicResponse(response)) {
      const copy = response.clone();
      const cache = await caches.open(CACHE_NAME);
      await cache.put(request, copy);
    }
  }).catch(() => {}));
  event.respondWith(network.catch(async () => {
    const cache = await caches.open(CACHE_NAME);
    return (await cache.match(request)) ?? Response.error();
  }));
});
