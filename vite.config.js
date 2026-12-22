import { defineConfig } from "vite";
import { version } from "./package.json" with { type: "json" };

export default defineConfig(({ mode }) => ({
  base: "./",
  define: { __VERSION__: JSON.stringify(version), __DEMO__: mode === "demo" },
  build: { target: "es2022", chunkSizeWarningLimit: 900, assetsInlineLimit: 100000 },
  server: { proxy: { "/api": "http://127.0.0.1:8788" } },
}));
