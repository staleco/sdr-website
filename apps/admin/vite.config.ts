import { cloudflare } from "@cloudflare/vite-plugin";
import { nodeBff, pickDevRuntime } from "@staleco/sdr-dev-runtime";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import { type PluginOption, defineConfig } from "vite";

const BFF_ENV_KEYS = ["CLERK_SECRET_KEY", "CLERK_PUBLISHABLE_KEY", "ADMIN_USER_IDS"] as const;
const REQUIRED_BFF_ENV_KEYS = ["CLERK_SECRET_KEY", "ADMIN_USER_IDS"] as const;

/**
 * `workerd` cannot run on older macOS releases, so dev falls back to serving the same Hono Worker
 * on Node. Builds always use `cloudflare()`.
 */
function devBff(): PluginOption {
  const selection = pickDevRuntime();
  if (selection.runtime === "workerd") {
    return cloudflare();
  }
  return nodeBff({
    label: "sdr-admin-bff",
    entry: "./scripts/node-admin.ts",
    envKeys: BFF_ENV_KEYS,
    requiredEnvKeys: REQUIRED_BFF_ENV_KEYS,
    reason: selection.reason,
  });
}

export default defineConfig(({ command }) => ({
  envDir: "../..",
  server: {
    fs: {
      deny: [".env", ".env.*", ".dev.vars*", "*.{crt,pem}", "**/.git/**", "**/waitlist/.local/**"],
    },
  },
  plugins: [
    tanstackRouter({
      target: "react",
      autoCodeSplitting: true,
      routeFileIgnorePattern: "\\.(test|spec)\\.(ts|tsx)$|\\.module\\.css$",
    }),
    react(),
    command === "serve" ? devBff() : cloudflare(),
  ],
}));
