import { cloudflare } from "@cloudflare/vite-plugin";
import { nodeBff, pickDevRuntime, securityHeadersPlugin } from "@staleco/sdr-dev-runtime";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import { type PluginOption, defineConfig } from "vite";

const BFF_ENV_KEYS = [
  "CLERK_SECRET_KEY",
  "CLERK_PUBLISHABLE_KEY",
  "CLERK_ISSUER",
  "DASHBOARD_ORIGIN",
] as const;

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
    label: "sdr-dashboard-bff",
    entry: "./src/worker/index.ts",
    envKeys: BFF_ENV_KEYS,
    reason: selection.reason,
  });
}

// The Cloudflare plugin selects the Worker independently of Vite's browser mode.
function buildBff(mode: string) {
  if (mode !== "production" && mode !== "staging") {
    throw new Error("Dashboard builds require production or staging mode.");
  }
  const expected = mode === "staging" ? "sdr-dashboard-staging" : "sdr-dashboard";
  return cloudflare({
    config(config) {
      if (config.name !== expected) {
        throw new Error(
          "Dashboard build target mismatch. Pair --mode staging with CLOUDFLARE_ENV=staging.",
        );
      }
    },
  });
}

export default defineConfig(({ command, mode }) => ({
  envDir: "../..",
  plugins: [
    tanstackRouter({
      target: "react",
      autoCodeSplitting: true,
      routeFileIgnorePattern: "\\.(test|spec)\\.(ts|tsx)$|\\.module\\.css$",
    }),
    react(),
    command === "serve" ? devBff() : buildBff(mode),
    securityHeadersPlugin("dashboard"),
  ],
}));
