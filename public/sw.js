const CACHE_NAME = "baby-tracker-v1";
const APP_SHELL = [
  "/offline.html",
  "/manifest.json",
  "/icon.svg",
  "/icon-192.png",
  "/icon-512.png",
  "/icon-maskable-512.png",
  "/apple-touch-icon.png",
];

async function cacheAppShell() {
  const cache = await caches.open(CACHE_NAME);
  const indexResponse = await fetch("/", { cache: "no-store" });

  if (!indexResponse.ok) {
    throw new Error(`Unable to cache app shell: ${indexResponse.status}`);
  }

  const html = await indexResponse.clone().text();
  await cache.put("/", indexResponse);

  const assetUrls = new Set(APP_SHELL);
  for (const match of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    const url = match[1];
    if (url.startsWith("/") && !url.startsWith("//")) {
      assetUrls.add(url);
    }
  }

  await Promise.all(
    [...assetUrls].map(async (url) => {
      try {
        const response = await fetch(url, { cache: "no-store" });
        if (response.ok) {
          await cache.put(url, response);
        }
      } catch {
        // A missing optional asset should not prevent the PWA from installing.
      }
    }),
  );
}

async function navigationRequest(request) {
  const cache = await caches.open(CACHE_NAME);

  try {
    const response = await fetch(request);
    if (response.ok) {
      await cache.put("/", response.clone());
    }
    return response;
  } catch {
    return (
      (await cache.match("/")) ??
      (await cache.match("/offline.html")) ??
      new Response("当前离线", {
        status: 503,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      })
    );
  }
}

async function staticAssetRequest(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  const network = fetch(request)
    .then(async (response) => {
      if (response.ok) {
        await cache.put(request, response.clone());
      }
      return response;
    })
    .catch(() => null);

  return cached ?? (await network) ?? Response.error();
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    cacheAppShell().then(() => {
      self.skipWaiting();
    }),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (
    request.method !== "GET" ||
    url.origin !== self.location.origin ||
    url.pathname === "/health" ||
    url.pathname.startsWith("/api/")
  ) {
    return;
  }

  event.respondWith(
    request.mode === "navigate"
      ? navigationRequest(request)
      : staticAssetRequest(request),
  );
});
