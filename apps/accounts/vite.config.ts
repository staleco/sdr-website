import { securityHeadersPlugin } from "@staleco/sdr-dev-runtime";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  envDir: "../..",
  plugins: [
    tanstackRouter({
      target: "react",
      autoCodeSplitting: true,
      routeFileIgnorePattern: "\\.(test|spec)\\.(ts|tsx)$|\\.module\\.css$",
    }),
    react(),
    securityHeadersPlugin("accounts"),
  ],
});
