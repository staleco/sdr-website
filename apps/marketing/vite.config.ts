import { securityHeadersPlugin } from "@staleco/sdr-dev-runtime";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  envDir: "../..",
  server: {
    proxy: { "^/waitlist/(signup|verify|unsubscribe)$": "http://127.0.0.1:8788" },
    fs: { deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "**/.local/**"] },
  },
  plugins: [
    tanstackRouter({
      target: "react",
      autoCodeSplitting: true,
      routeFileIgnorePattern: "\\.(test|spec)\\.(ts|tsx)$|\\.module\\.css$",
    }),
    react(),
    securityHeadersPlugin("marketing"),
  ],
});
