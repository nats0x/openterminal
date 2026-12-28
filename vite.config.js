import { defineConfig } from "vite";
import { version } from "./package.json" with { type: "json" };

// `--mode demo` makes the public demo, which never looks for a connector. In development, /api goes
// to the one of this computer.
export default defineConfig(({ mode }) => ({
  base: "./",
  define: { __VERSION__: JSON.stringify(version), __DEMO__: mode === "demo" },
  // Its main view comes with its own code, and until then nothing shows of the usual one.
  plugins: mode === "demo" && [
    {
      name: "demo",
      transformIndexHtml: (html) => html.replace('class="loading"', 'class="loading bare"'),
    },
  ],
  build: { target: "es2022", chunkSizeWarningLimit: 900, assetsInlineLimit: 100000 },
  server: { proxy: { "/api": "http://127.0.0.1:8788" } },
}));
