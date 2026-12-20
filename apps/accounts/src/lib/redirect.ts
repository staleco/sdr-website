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
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function resolveDashboardUrl(raw?: string): string {
  const parsed = parseHttpUrl(raw);
  if (!parsed) {
    return DEFAULT_DASHBOARD_URL;
  }
  return parsed.origin + parsed.pathname.replace(/\/+$/, "");
}

export function resolveSafeRedirectUrl(rawTarget?: string, config: RedirectConfig = {}): string {
  const fallback = resolveDashboardUrl(
    config.dashboardUrl ?? (import.meta.env.VITE_DASHBOARD_URL as string | undefined),
  );
  const candidate = rawTarget?.trim();
  if (!candidate) {
    return fallback;
  }

  if (candidate.startsWith("/") && !candidate.startsWith("//")) {
    return `${fallback}${candidate}`;
  }

  const parsedTarget = parseHttpUrl(candidate);
  if (!parsedTarget) {
    return fallback;
  }

  const allowedOrigins = new Set<string>([new URL(fallback).origin]);
  const parsedAdmin = parseHttpUrl(
    config.adminUrl ?? (import.meta.env.VITE_ADMIN_URL as string | undefined),
  );
  if (parsedAdmin) {
    allowedOrigins.add(parsedAdmin.origin);
  }

  if (!allowedOrigins.has(parsedTarget.origin)) {
    return fallback;
  }

  return parsedTarget.toString();
}
