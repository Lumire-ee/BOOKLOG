import path from "path";
import tailwindcss from "@tailwindcss/vite";
import {
  defineConfig,
  loadEnv,
  type HtmlTagDescriptor,
  type Plugin,
} from "vite";
import react from "@vitejs/plugin-react";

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
    plugins: [react(), tailwindcss(), preconnectOriginsPlugin(origins)],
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
