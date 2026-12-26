/*
 * Reading Finéa without a connection (specs/016-pwa-offline). The network always comes first; the
 * copies below only serve when it cannot be reached. Registered by src/lib/pwa.ts, which also
 * fills the first cache and empties the second one at sign-out.
 */
const APP = "finea-app";
const ANSWERS = "finea-answers";
// Scripts are asked for with an Origin header, which some servers list in "Vary"; the copies are
// made without it.
const ignoreVary = true;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const { origin, pathname } = new URL(request.url);
  if (request.method !== "GET" || origin !== self.location.origin) return;

  if (pathname.startsWith("/api/")) {
    // A navigation to the API is the sign-in with Google.
    if (request.mode !== "navigate") event.respondWith(answer(event));
  } else if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(() => caches.match("/", { cacheName: APP, ignoreVary }))
    );
  } else if (pathname.startsWith("/assets/")) {
    // Named after their content: a copy is never out of date.
    event.respondWith(
      caches.match(request, { cacheName: APP, ignoreVary }).then((copy) => copy ?? fetch(request))
    );
  }
});

// Sent by the backend along with an email (specs/038-push-notifications).
self.addEventListener("push", (event) => {
  const { title, path } = event.data.json();
  event.waitUntil(
    self.registration.showNotification(title, { icon: "/icon-192.png", data: path })
  );
});
// Always a new page: one that is open may hold a form half filled in.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow(event.notification.data));
});

async function answer(event) {
  const { request } = event;
  const cache = await caches.open(ANSWERS);
  const copy = await cache.match(request, { ignoreVary });
  try {
    // Without a copy to fall back on, a slow network is still better than nothing.
    const response = await fetch(request, copy && { signal: AbortSignal.timeout(8000) });
    if (!response.ok || !response.headers.get("Content-Type")?.includes("json")) return response;
    // Read in full here, so that a connection lost halfway falls back on the copy too.
    const body = await response.blob();
    event.waitUntil(cache.put(request, new Response(body, response)).catch(() => undefined));
    return new Response(body, response);
  } catch (error) {
    if (!copy) throw error;
    const headers = new Headers(copy.headers);
    headers.set("X-Finea-Copy", "1");
    return new Response(copy.body, { headers });
  }
}
