/* Al-Muhandis service worker — offline shell + read-only Quran/hadith cache.
 *
 * Deliberately conservative: it never caches authenticated writes, never
 * caches /api/auth or /api/admin, and never stores recitation audio. Cached
 * content is only what the reader already fetched, so it stays a convenience,
 * not a second source of truth. Bump CACHE_VERSION to invalidate.
 */
const CACHE_VERSION = "v1";
const SHELL_CACHE = `al-muhandis-shell-${CACHE_VERSION}`;
const ASSET_CACHE = `al-muhandis-assets-${CACHE_VERSION}`;
const API_CACHE = `al-muhandis-api-${CACHE_VERSION}`;

const SHELL_URLS = [
  "/",
  "/site.webmanifest",
  "/brand/icon-192.png",
  "/brand/icon-512.png",
  "/brand/maskable-512.png",
  "/brand/favicon-32.png",
];

const API_CACHE_LIMIT = 80;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(SHELL_URLS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("al-muhandis-") && !key.endsWith(CACHE_VERSION))
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

function isReadOnlyContentApi(url) {
  // Only display-oriented read endpoints. Auth, admin, collections and any
  // non-GET request are excluded by the fetch handler before this runs.
  return (
    url.pathname.startsWith("/api/quran/") ||
    url.pathname.startsWith("/api/surahs") ||
    url.pathname.startsWith("/api/hadith/")
  );
}

async function trimCache(cacheName, maxEntries) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length <= maxEntries) return;
  await Promise.all(keys.slice(0, keys.length - maxEntries).map((key) => cache.delete(key)));
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(API_CACHE);
  const cached = await cache.match(request);
  const network = fetch(request)
    .then((response) => {
      if (response && response.ok) {
        cache.put(request, response.clone()).then(() => trimCache(API_CACHE, API_CACHE_LIMIT));
      }
      return response;
    })
    .catch(() => cached);
  return cached || network;
}

async function cacheFirstAsset(request) {
  const cache = await caches.open(ASSET_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response && response.ok) cache.put(request, response.clone());
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/auth") || url.pathname.startsWith("/api/admin")) return;

  // SPA navigations: network first, then the cached shell so a saved page still
  // opens offline. The client-side router handles the rest.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        const shell = await caches.open(SHELL_CACHE);
        return (await shell.match("/")) || Response.error();
      }),
    );
    return;
  }

  if (isReadOnlyContentApi(url)) {
    event.respondWith(staleWhileRevalidate(request));
    return;
  }

  if (url.pathname.startsWith("/assets/") || url.pathname.startsWith("/brand/")) {
    event.respondWith(cacheFirstAsset(request).catch(() => fetch(request)));
  }
});
