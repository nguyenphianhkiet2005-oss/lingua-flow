(function registerLinguaFlowServiceWorkerPolicy(scope) {
  const navigationPaths = new Set(["/", "/dashboard", "/academy", "/daily", "/teacher", "/learn", "/vocabulary", "/review", "/history", "/settings"]);
  const assetPrefixes = ["/_next/static/"];
  const blockedPrefixes = ["/api/", "/auth/"];
  const blockedExtensions = /\.(?:mp4|webm|mov|mp3|wav|onnx|safetensors|gguf|bin|wasm)$/i;
  const blockedQueryKeys = /(?:access_token|refresh_token|token|secret|api_key|apikey|signature)=/i;

  function isAllowedNavigation(url) {
    return navigationPaths.has(url.pathname) || url.pathname.startsWith("/academy/") || url.pathname.startsWith("/learn/");
  }

  function hasCredentials(request, url) {
    return request.credentials === "include" || Boolean(request.headers.get("authorization") || request.headers.get("cookie")) || blockedQueryKeys.test(url.search);
  }

  function isPublicResponse(response) {
    const cacheControl = response.headers.get("cache-control") || "";
    return !/(?:private|no-store|no-cache)/i.test(cacheControl) && !response.headers.has("set-cookie");
  }

  function isOfflineNavigation(request) {
    const url = new URL(request.url);
    return request.method === "GET" && request.mode === "navigate" &&
      url.origin === scope.location.origin && isAllowedNavigation(url) &&
      !blockedExtensions.test(url.pathname) && !blockedQueryKeys.test(url.search);
  }

  function isCacheableRequest(request) {
    const url = new URL(request.url);
    if (request.method !== "GET" || url.origin !== scope.location.origin || hasCredentials(request, url)) return false;
    if (blockedPrefixes.some((prefix) => url.pathname.startsWith(prefix)) || blockedExtensions.test(url.pathname)) return false;
    if (request.mode === "navigate") return false;
    return assetPrefixes.some((prefix) => url.pathname.startsWith(prefix)) || url.pathname === "/favicon.ico" || url.pathname === "/manifest.webmanifest";
  }

  scope.LinguaFlowSWPolicy = { isOfflineNavigation, isCacheableRequest, isPublicResponse, cachePrefix: "linguaflow-" };
})(self);
