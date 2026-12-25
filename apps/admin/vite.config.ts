import { cloudflare } from "@cloudflare/vite-plugin";
import { nodeBff, pickDevRuntime, securityHeadersPlugin } from "@staleco/sdr-dev-runtime";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import { type PluginOption, defineConfig } from "vite";

const BFF_ENV_KEYS = [
  "CLERK_SECRET_KEY",
  "CLERK_PUBLISHABLE_KEY",
  "CLERK_ISSUER",
  "ADMIN_ORIGIN",
  "ADMIN_USER_IDS",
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
    label: "sdr-admin-bff",
    entry: "./scripts/node-admin.ts",
    envKeys: BFF_ENV_KEYS,
    reason: selection.reason,
  });
}

// The plugin flattens the binding into dist at build time. A deploy flag cannot retarget it.
function buildBff(mode: string) {
  if (mode !== "production" && mode !== "staging") {
    throw new Error("Admin builds require production or staging mode.");
  }
  return cloudflare({
    config(config) {
      const suffix = mode === "staging" ? "-staging" : "";
      const binding = config.services?.find((service) => service.binding === "WAITLIST_ADMIN");
      if (
        config.name !== `sdr-admin${suffix}` ||
        binding?.service !== `sdr-email${suffix}` ||
        binding.entrypoint !== "WaitlistAdmin"
      ) {
        throw new Error(
          "Admin build target mismatch. Pair --mode staging with CLOUDFLARE_ENV=staging.",
        );
      }
    },
  });
}

export default defineConfig(({ command, mode }) => ({
  envDir: "../..",
  server: {
    fs: {
      deny: [".env", ".env.*", ".dev.vars*", "*.{crt,pem}", "**/.git/**", "**/.local/**"],
    },
  },
  plugins: [
    tanstackRouter({
      target: "react",
      autoCodeSplitting: true,
      routeFileIgnorePattern: "\\.(test|spec)\\.(ts|tsx)$|\\.module\\.css$",
    }),
    react(),
    command === "serve" ? devBff() : buildBff(mode),
    securityHeadersPlugin("admin"),
  ],
}));
