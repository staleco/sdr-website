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

export function buildAccountsSignInUrl(redirectTarget?: string, rawBase?: string): string {
  const envBase = rawBase ?? (import.meta.env.VITE_ACCOUNTS_URL as string | undefined);
  const base = resolveAccountsUrl(envBase);
  const signInUrl = new URL(`${base}/sign-in`);
  if (redirectTarget) {
    signInUrl.searchParams.set("redirect_url", redirectTarget);
  }
  return signInUrl.toString();
}
