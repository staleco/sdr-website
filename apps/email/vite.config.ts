import { defineConfig } from "vite";

export default defineConfig({
  build: {
    rollupOptions: { external: ["cloudflare:workers"] },
    target: "es2022",
    lib: { entry: "src/index.ts", formats: ["es"], fileName: () => "index.js" },
  },
});
