import { defineConfig } from "vite";

// Relative base so the built site works at /sim-league/ on GitHub Pages
// and also when opened from a local preview.
export default defineConfig({
  base: "./",
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
});
