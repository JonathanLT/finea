import { createStore } from "./store.js";

/** True when the last request could not reach the server: what is shown may be out of date. */
export const offline = createStore(!navigator.onLine);
window.addEventListener("offline", () => offline.set(true));

interface InstallPrompt extends Event {
  prompt: () => Promise<unknown>;
}

/** The browser's own offer to install the app, where there is one. */
export const installPrompt = createStore<InstallPrompt | null>(null);
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installPrompt.set(event as InstallPrompt);
});
window.addEventListener("appinstalled", () => installPrompt.set(null));

/** Keeps the app's own files on the device, so that it opens without a connection (public/sw.js). */
export async function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  await navigator.serviceWorker.register("/sw.js");
  await document.fonts.ready;
  const app = await caches.open("finea-app");
  const page = `${window.location.origin}/`;
  const files = new Set(
    performance
      .getEntriesByType("resource")
      .map(({ name }) => name)
      .filter((url) => url.startsWith(`${page}assets/`))
  );
  await app.addAll([...files]);
  // Last, so that the page kept never asks for files that are not there yet.
  await app.add(page);
  for (const request of await app.keys()) {
    if (request.url !== page && !files.has(request.url)) await app.delete(request);
  }
}

/** The next member to use this browser must not find the previous one's data in it. */
export function forgetAnswers() {
  // Absent without HTTPS, where the service worker does not run either.
  void window.caches?.delete("finea-answers");
}
