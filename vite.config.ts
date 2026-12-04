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
  const env = loadEnv(mode, process.cwd(), "VITE_");
  const origins = [
    extractOrigin(env.VITE_SUPABASE_URL),
    extractOrigin(env.VITE_API_BASE_URL),
  ].filter((origin): origin is string => Boolean(origin));

  return {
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
            if (
              id.includes("/react/") ||
              id.includes("/react-dom/") ||
              id.includes("/react-router") ||
              id.includes("/scheduler/")
            ) {
              return "react-vendor";
            }
            if (id.includes("@supabase/")) return "supabase-vendor";
            if (id.includes("@tanstack/react-query")) return "query-vendor";
            if (id.includes("framer-motion") || id.includes("motion-dom")) {
              return "motion-vendor";
            }
            if (id.includes("recharts") || id.includes("d3-")) {
              return "charts-vendor";
            }
            if (id.includes("radix-ui") || id.includes("@radix-ui/")) {
              return "radix-vendor";
            }
            return undefined;
          },
        },
      },
    },
  };
});
