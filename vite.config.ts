import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

// The Gemini key stays in server.ts. Never pass it to the client through `define`.
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // Ask before switching to a new version, so an update never cuts off a story mid-sentence.
      registerType: "prompt",
      // The icons in public/icons are placeholders until the Sagia logo is chosen.
      includeAssets: ["icons/apple-touch-icon.png", "icons/icon.svg"],
      manifest: {
        name: "Sagia Narrate",
        short_name: "Sagia",
        description: "Every story, read aloud, with each word highlighted as it is spoken.",
        start_url: ".",
        scope: ".",
        display: "standalone",
        orientation: "any",
        background_color: "#f6f2f7",
        theme_color: "#5b3570",
        icons: [
          { src: "icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        // App shell only. Demo audio is cached on first play instead of on install.
        globPatterns: ["**/*.{js,css,html,svg,png,woff2}"],
        // The in-browser Kokoro worker is opt-in and over 2 MB, so it loads on demand instead of being precached.
        globIgnores: ["**/kokoroWorker-*.js"],
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [
          {
            // The demo list can change between releases, so refresh it in the background.
            urlPattern: ({ url }) => url.pathname.includes("/demo/kokoro/") && url.pathname.endsWith(".json"),
            handler: "StaleWhileRevalidate",
            options: { cacheName: "sagia-demo-manifest" },
          },
          {
            urlPattern: ({ url }) => url.pathname.includes("/demo/kokoro/") && url.pathname.endsWith(".mp3"),
            handler: "CacheFirst",
            options: {
              cacheName: "sagia-demo-audio",
              expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 90 },
              rangeRequests: true,
            },
          },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
});
