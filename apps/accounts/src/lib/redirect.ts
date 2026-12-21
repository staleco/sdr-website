const DEFAULT_DASHBOARD_URL = "http://localhost:5175";

export interface RedirectConfig {
  dashboardUrl?: string;
  adminUrl?: string;
}

function parseHttpUrl(raw?: string): URL | null {
  const candidate = raw?.trim();
  if (!candidate) {
    return null;
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.username || parsed.password || !["http:", "https:"].includes(parsed.protocol)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function resolveDashboardUrl(raw: string | undefined = import.meta.env.VITE_DASHBOARD_URL) {
  const parsed = parseHttpUrl(raw);
  if (!parsed) {
    return DEFAULT_DASHBOARD_URL;
  }
  return parsed.origin + parsed.pathname.replace(/\/+$/, "");
}

export function allowedRedirectOrigins(config: RedirectConfig = {}): string[] {
  const dashboard = new URL(resolveDashboardUrl(config.dashboardUrl));
  const admin = parseHttpUrl(config.adminUrl ?? import.meta.env.VITE_ADMIN_URL);
  return admin ? [dashboard.origin, admin.origin] : [dashboard.origin];
}

export function resolveSafeRedirectUrl(rawTarget?: string, config: RedirectConfig = {}): string {
  const fallback = resolveDashboardUrl(config.dashboardUrl);
  const candidate = rawTarget?.trim();
  if (
    !candidate ||
    candidate === fallback ||
    candidate.includes("\\") ||
    candidate.startsWith("//")
  ) {
    return fallback;
  }

  if (candidate.startsWith("/")) {
    return `${fallback}${candidate}`;
  }

  const parsedTarget = parseHttpUrl(candidate);
  if (!parsedTarget || !allowedRedirectOrigins(config).includes(parsedTarget.origin)) {
    return fallback;
  }

  return parsedTarget.toString();
}

export function authPageUrl(path: "/sign-in" | "/sign-up", target?: string): string {
  return target ? `${path}?${new URLSearchParams({ redirect_url: target })}` : path;
}

// Public navigation is independent of the post-auth redirect allowlist.
export function publicLinks() {
  return {
    marketing:
      parseHttpUrl(import.meta.env.VITE_MARKETING_URL)?.href ??
      (import.meta.env.DEV ? "http://localhost:5173" : undefined),
    privacy: parseHttpUrl(import.meta.env.VITE_PRIVACY_URL)?.href,
    terms: parseHttpUrl(import.meta.env.VITE_TERMS_URL)?.href,
  };
}
