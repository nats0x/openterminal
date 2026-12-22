import { defineConfig } from "vite";
import { version } from "./package.json" with { type: "json" };

export default defineConfig({
  base: "./",
  define: { __VERSION__: JSON.stringify(version) },
  build: { target: "es2022", chunkSizeWarningLimit: 900 },
  server: { proxy: { "/api": "http://127.0.0.1:8788" } },
});
