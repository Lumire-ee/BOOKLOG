import path from "path";
import tailwindcss from "@tailwindcss/vite";
import {
  defineConfig,
  loadEnv,
  type HtmlTagDescriptor,
  type Plugin,
} from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

function extractOrigin(rawUrl: string | undefined): string | null {
  if (!rawUrl) return null;
  try {
    return new URL(rawUrl.trim()).origin;
  } catch {
    return null;
  }
}

function preconnectOriginsPlugin(origins: string[]): Plugin {
  const uniqueOrigins = Array.from(new Set(origins.filter(Boolean)));
  return {
    name: "booklog-preconnect-origins",
    transformIndexHtml() {
      const tags: HtmlTagDescriptor[] = [];
      for (const origin of uniqueOrigins) {
        tags.push(
          {
            tag: "link",
            attrs: { rel: "preconnect", href: origin, crossorigin: "" },
            injectTo: "head-prepend",
          },
          {
            tag: "link",
            attrs: { rel: "dns-prefetch", href: origin },
            injectTo: "head-prepend",
          },
        );
      }
      return tags;
    },
  };
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const rootEnvDir = path.resolve(__dirname, "../..");
  const env = {
    ...loadEnv(mode, rootEnvDir, "VITE_"),
    ...loadEnv(mode, process.cwd(), "VITE_"),
  };
  const origins = [
    extractOrigin(env.VITE_SUPABASE_URL),
    extractOrigin(env.VITE_API_BASE_URL),
  ].filter((origin): origin is string => Boolean(origin));

  return {
    envDir: rootEnvDir,
    plugins: [
      react(),
      tailwindcss(),
      preconnectOriginsPlugin(origins),
      VitePWA({
        registerType: "autoUpdate",
        includeAssets: [
          "apple-touch-icon-180x180.png",
          "pwa-192x192.png",
          "pwa-512x512.png",
          "pwa-maskable-512x512.png",
        ],
        manifest: {
          name: "BookLog - 부담 없이 시작하는 독서 기록",
          short_name: "BookLog",
          description:
            "읽은 책을 검색하고 나만의 서재와 독서 통계를 한눈에 관리하는 독서 기록 앱",
          lang: "ko",
          start_url: "/home",
          scope: "/",
          display: "standalone",
          orientation: "portrait-primary",
          background_color: "#f7f4ed",
          theme_color: "#f7f4ed",
          icons: [
            {
              src: "/pwa-192x192.png",
              sizes: "192x192",
              type: "image/png",
              purpose: "any",
            },
            {
              src: "/pwa-512x512.png",
              sizes: "512x512",
              type: "image/png",
              purpose: "any",
            },
            {
              src: "/pwa-maskable-512x512.png",
              sizes: "512x512",
              type: "image/png",
              purpose: "maskable",
            },
          ],
          shortcuts: [
            {
              name: "내 서재",
              short_name: "서재",
              url: "/home",
              icons: [{ src: "/pwa-192x192.png", sizes: "192x192" }],
            },
            {
              name: "도서 검색",
              short_name: "검색",
              url: "/search",
              icons: [{ src: "/pwa-192x192.png", sizes: "192x192" }],
            },
            {
              name: "도서 추천",
              short_name: "추천",
              url: "/discover",
              icons: [{ src: "/pwa-192x192.png", sizes: "192x192" }],
            },
          ],
        },
        workbox: {
          clientsClaim: true,
          skipWaiting: true,
          cleanupOutdatedCaches: true,
          globPatterns: ["**/*.{js,css,html,svg,png,ico}"],
          navigateFallbackDenylist: [/^\/api\//, /^\/mobile-auth/],
          runtimeCaching: [
            {
              urlPattern: /\/assets\/.*\.woff2$/i,
              handler: "CacheFirst",
              options: {
                cacheName: "booklog-fonts-v1",
                expiration: {
                  maxEntries: 120,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
              },
            },
          ],
        },
      }),
    ],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes("node_modules")) return undefined;
            // React에 의존하지 않는 독립 대형 SDK만 분리해 Rollup이 React 코어를
            // 페이지 전용 청크(recharts/framer-motion)로 끌어들이는 현상을 방지
            if (id.includes("@supabase/")) return "supabase-vendor";
            return undefined;
          },
        },
      },
    },
  };
});
