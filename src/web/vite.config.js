// Bundles the interactive plan of the website next to its static files.
import { defineConfig } from "vite";

export default defineConfig({
  publicDir: false,
  build: {
    target: "es2022",
    outDir: "site",
    emptyOutDir: false,
    lib: { entry: "src/web/plano.js", formats: ["es"], fileName: () => "plano.js" },
  },
});
