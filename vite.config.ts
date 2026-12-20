// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// Never set ssr.external or resolve.external: the Worker has no runtime module resolution, so
// the build fails. Never add compression (compressPublicAssets, vite-plugin-compression):
// hosting already compresses at the edge.
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { VitePWA } from "vite-plugin-pwa";
import icon192 from "./src/assets/dreamartz-icon-192.png.asset.json";
import icon512 from "./src/assets/dreamartz-icon-512.png.asset.json";

export default defineConfig({
  plugins: [VitePWA({
    strategies: "generateSW",
    outDir: "dist/client",
    filename: "sw.js",
    injectRegister: null,
    registerType: "autoUpdate",
    devOptions: { enabled: false },
    manifest: {
      id: "/", name: "DREAMARTZ Fashion Collective", short_name: "DREAMARTZ",
      description: "Fashion and talent discovery on DREAMARTZ.",
      start_url: "/", scope: "/", display: "standalone",
      theme_color: "#101010", background_color: "#101010",
      icons: [
        { src: icon192.url, sizes: "192x192", type: "image/png", purpose: "any maskable" },
        { src: icon512.url, sizes: "512x512", type: "image/png", purpose: "any maskable" },
      ],
    },
    workbox: {
      importScripts: ["/push-handler.js"],
      navigateFallback: null,
      globPatterns: ["assets/*.{js,css,jpg,png,webp,woff2}", "offline.html"],
      additionalManifestEntries: [{ url: icon192.url, revision: null }, { url: icon512.url, revision: null }],
      cleanupOutdatedCaches: true,
      runtimeCaching: [
        {
          // Serialised into the worker: explicit allowlist, no auth or dynamic profile pages.
          urlPattern: ({ request, url }) => request.mode === "navigate" && url.origin === self.location.origin && !url.search && (url.pathname === "/" || url.pathname === "/about"),
          handler: "NetworkFirst",
          options: { networkTimeoutSeconds: 4, cacheableResponse: { statuses: [200] }, precacheFallback: { fallbackURL: "/offline.html" } },
        },
        {
          // All other navigations are network-only. Offline fallback contains no member data.
          urlPattern: ({ request, url }) => request.mode === "navigate" && url.origin === self.location.origin && !url.pathname.startsWith("/~oauth"),
          handler: "NetworkOnly",
          options: { precacheFallback: { fallbackURL: "/offline.html" } },
        },
        {
          urlPattern: ({ request, url }) => request.destination !== "document" && url.origin === self.location.origin && /^\/assets\/.+-[\w-]+\.(?:js|css|jpg|png|webp|woff2)$/.test(url.pathname),
          handler: "CacheFirst",
          options: { cacheName: "dreamartz-hashed-public-assets", cacheableResponse: { statuses: [200] }, expiration: { maxEntries: 100, maxAgeSeconds: 30 * 24 * 60 * 60 } },
        },
      ],
    },
  })],
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
  vite: {
    // Pre-bundle UI deps at startup so Vite never re-optimizes mid-session, which can load two
    // React copies in an open tab ("resolveDispatcher() is null").
    optimizeDeps: {
      include: [
        "@lovable.dev/cloud-auth-js",
        "@radix-ui/react-dialog",
        "@radix-ui/react-select",
        "@radix-ui/react-slot",
        "@supabase/supabase-js",
        "@tanstack/react-query",
        "class-variance-authority",
        "clsx",
        "lucide-react",
        "sonner",
        "tailwind-merge",
        "zod",
      ],
    },
  },
});
