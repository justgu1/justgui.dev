import { defineConfig } from "astro/config";
import node from "@astrojs/node";

const site = process.env.PUBLIC_SITE_URL ?? "http://localhost:4321";

export default defineConfig({
  site,
  output: "server",
  // o padrão do Astro 7 segue as regras do JSX e pode colar palavras
  compressHTML: true,
  adapter: node({ mode: "standalone" }),
  // HTML público em Redis e na borda (docs/specs/cache.md)
  cache: { provider: { entrypoint: "./src/server/cache/provider.ts" } },
  server: {
    host: true,
    port: Number(process.env.PORT || 4321),
  },
  vite: {
    envDir: "../",
    cacheDir: "/tmp/justgui-vite-cache",
    server: {
      allowedHosts: ["localhost", "127.0.0.1", "justgui.test"],
    },
  },
});
