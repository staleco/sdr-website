import { type Plugin, type ResolvedConfig, loadEnv } from "vite";

export type SecurityHeadersApp = "marketing" | "accounts" | "dashboard" | "admin";

const POSTHOG_INGEST_ORIGINS = {
  eu: "https://eu.i.posthog.com",
  us: "https://us.i.posthog.com",
} as const;

const DOMAIN_LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

function isValidHost(hostname: string) {
  if (!hostname || hostname.length > 253 || !hostname.includes(".")) return false;
  if (hostname.endsWith(".localhost")) return false;
  return hostname.split(".").every((label) => DOMAIN_LABEL.test(label));
}

export function clerkFapiOrigin(publishableKey?: string): string | undefined {
  const key = publishableKey?.trim();
  if (!key) return;
  const match = /^pk_(?:test|live)_([A-Za-z0-9+/_-]+={0,2})$/.exec(key);
  if (!match?.[1]) return;
  try {
    const base64 = match[1].replace(/-/g, "+").replace(/_/g, "/");
    const decoded = atob(base64);
    if (!decoded.endsWith("$")) return;
    const host = decoded.slice(0, -1).toLowerCase();
    if (host.includes("$") || !isValidHost(host)) return;
    return `https://${host}`;
  } catch {
    return;
  }
}

export function postHogIngestOrigin(env: Record<string, string | undefined>): string | undefined {
  if (env.VITE_WAITLIST_ANALYTICS !== "true") return;
  const region = env.VITE_POSTHOG_REGION;
  if (region === "eu" || region === "us") return POSTHOG_INGEST_ORIGINS[region];
  return;
}

export function buildCsp(
  app: SecurityHeadersApp,
  env: Record<string, string | undefined> = {},
): string {
  if (app === "marketing") {
    const intake = env.VITE_WAITLIST_INTAKE === "true";
    const posthog = postHogIngestOrigin(env);
    const scriptSrc = intake ? "'self' https://challenges.cloudflare.com" : "'self'";
    const connectSrc = posthog ? `'self' ${posthog}` : "'self'";
    const frameSrc = intake ? "https://challenges.cloudflare.com" : "'none'";

    return [
      "default-src 'self'",
      "base-uri 'self'",
      "object-src 'none'",
      "frame-ancestors 'none'",
      "form-action 'self'",
      `script-src ${scriptSrc}`,
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "style-src-elem 'self' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com",
      "img-src 'self' data:",
      `connect-src ${connectSrc}`,
      `frame-src ${frameSrc}`,
      "worker-src 'none'",
    ].join("; ");
  }

  const fapi = clerkFapiOrigin(env.VITE_CLERK_PUBLISHABLE_KEY);
  const scriptSrc = fapi
    ? `'self' ${fapi} https://challenges.cloudflare.com https://*.protect.clerk.com`
    : "'self' https://challenges.cloudflare.com https://*.protect.clerk.com";
  const connectSrc = fapi
    ? `'self' ${fapi} https://*.protect.clerk.com:*`
    : "'self' https://*.protect.clerk.com:*";
  const imgSrc =
    app === "accounts"
      ? "'self' data: blob: https://img.clerk.com"
      : "'self' data: https://img.clerk.com";

  return [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    `img-src ${imgSrc}`,
    `connect-src ${connectSrc}`,
    `frame-src 'self' https://challenges.cloudflare.com https://*.protect.clerk.com`,
    "worker-src 'self' blob:",
  ].join("; ");
}

export function renderAssetHeaders(
  app: SecurityHeadersApp,
  env: Record<string, string | undefined> = {},
): string {
  const lines = [
    "/*",
    `  Content-Security-Policy: ${buildCsp(app, env)}`,
    "  X-Content-Type-Options: nosniff",
    "  X-Frame-Options: DENY",
    "  Referrer-Policy: strict-origin-when-cross-origin",
    "  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()",
    "  Cross-Origin-Opener-Policy: same-origin-allow-popups",
  ];

  if (app === "marketing") {
    for (const route of ["/verify", "/verify/*", "/unsubscribe", "/unsubscribe/*"]) {
      lines.push("", route, "  ! Referrer-Policy", "  Referrer-Policy: no-referrer");
    }
  }

  return `${lines.join("\n")}\n`;
}

export function securityHeadersPlugin(app: SecurityHeadersApp): Plugin {
  let env: Record<string, string | undefined> = {};
  return {
    name: "sdr:security-headers",
    apply: "build",
    configResolved(config: ResolvedConfig) {
      env = loadEnv(config.mode, config.envDir || config.root, "VITE_");
    },
    generateBundle() {
      if (this.environment?.name && this.environment.name !== "client") {
        return;
      }
      this.emitFile({
        type: "asset",
        fileName: "_headers",
        source: renderAssetHeaders(app, env),
      });
    },
  };
}
