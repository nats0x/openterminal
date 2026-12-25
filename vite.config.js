import { defineConfig } from "vite";
import { version } from "./package.json" with { type: "json" };

// `--mode demo` makes the public demo, which never looks for a connector. In development, /api goes
// to the one of this computer.
export default defineConfig(({ mode }) => ({
  base: "./",
  define: { __VERSION__: JSON.stringify(version), __DEMO__: mode === "demo" },
  build: { target: "es2022", chunkSizeWarningLimit: 900, assetsInlineLimit: 100000 },
  server: { proxy: { "/api": "http://127.0.0.1:8788" } },
}));
