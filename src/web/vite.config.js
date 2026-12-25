// Bundles the scripts of the website next to its static files.
import { defineConfig } from "vite";

export default defineConfig({
  publicDir: false,
  define: { __DEMO__: true },
  build: {
    target: "es2022",
    outDir: process.env.SITIO || "site",
    emptyOutDir: false,
    chunkSizeWarningLimit: 900,
    lib: {
      entry: {
        web: "src/web/web.js",
        search: "src/web/search.js",
        ...(process.env.ESCENA && { escena: "src/web/escena.js" }),
      },
      formats: ["es"],
      // The pages ask for these names, and server/site.js adds a mark of the content to them.
      fileName: (_, name) => `${name}.js`,
    },
    rolldownOptions: { output: { chunkFileNames: "js/[name]-[hash].js" } },
  },
});
