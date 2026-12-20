const DEFAULT_ACCOUNTS_URL = "http://localhost:5174";

export function resolveAccountsUrl(rawValue?: string): string {
  const candidate = rawValue?.trim();
  if (!candidate) {
    return DEFAULT_ACCOUNTS_URL;
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return DEFAULT_ACCOUNTS_URL;
    }
    return parsed.origin + parsed.pathname.replace(/\/+$/, "");
  } catch {
    return DEFAULT_ACCOUNTS_URL;
  }
}

export function buildAccountsHref(path = "/", rawBase?: string): string {
  const envBase = rawBase ?? (import.meta.env.VITE_ACCOUNTS_URL as string | undefined);
  const base = resolveAccountsUrl(envBase);
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return normalizedPath === "/" ? base : `${base}${normalizedPath}`;
}
