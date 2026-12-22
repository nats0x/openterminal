// Bundles the scripts of the website next to its static files.
import { defineConfig } from "vite";

export default defineConfig({
  publicDir: false,
  build: {
    target: "es2022",
    outDir: process.env.SITIO || "site",
    emptyOutDir: false,
    chunkSizeWarningLimit: 900,
    lib: {
      entry: {
        plano: "src/web/plano.js",
        escena: "src/web/escena.js",
        futuros: "src/web/futuros.js",
      },
      formats: ["es"],
      fileName: (_, name) => `${name}.js`,
    },
    rolldownOptions: { output: { chunkFileNames: "js/[name]-[hash].js" } },
  },
});
