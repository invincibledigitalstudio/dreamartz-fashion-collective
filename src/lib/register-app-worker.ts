import { isCacheablePublicNavigation, shouldDisableAppWorker } from "./pwa-safety";

/** The only app-shell registrar. No session, profile or message responses enter this cache. */
export async function registerAppWorker() {
  if (!("serviceWorker" in navigator)) return;
  const disabled = shouldDisableAppWorker({
    production: import.meta.env.PROD,
    hostname: window.location.hostname,
    framed: window.self !== window.top,
    search: window.location.search,
  });
  if (disabled) {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(registrations.filter((r) => {
      const worker = r.active ?? r.waiting ?? r.installing;
      return worker && new URL(worker.scriptURL).pathname === "/sw.js";
    }).map((r) => r.unregister()));
    return;
  }
  const { registerSW } = await import("virtual:pwa-register");
  registerSW({
    immediate: true,
    onRegisteredSW: async (_url, registration) => {
      if (!registration || !isCacheablePublicNavigation(new URL(location.href))) return;
      // Cache just the current, visitor-independent editorial page; never a protected URL.
      try {
        const cache = await caches.open(`workbox-runtime-${registration.scope}`);
        if (!(await cache.match(location.pathname))) await cache.add(location.pathname);
      } catch { /* Offline first visits still have the precached offline page. */ }
    },
  });
}