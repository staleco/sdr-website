const DEFAULT_ACCOUNTS_URL = "http://localhost:5174";

export function resolveAccountsUrl(
  rawValue: string | undefined = import.meta.env.VITE_ACCOUNTS_URL,
) {
  const candidate = rawValue?.trim();
  if (!candidate) return import.meta.env.DEV ? DEFAULT_ACCOUNTS_URL : undefined;

  try {
    const parsed = new URL(candidate);
    if (parsed.username || parsed.password) return;
    const local = import.meta.env.DEV && ["localhost", "127.0.0.1"].includes(parsed.hostname);
    if (parsed.protocol !== "https:" && !(local && parsed.protocol === "http:")) return;
    return parsed.origin + parsed.pathname.replace(/\/+$/, "");
  } catch {
    return;
  }
}

export function buildAdminSignInUrl(pathname?: string): string {
  const base = resolveAccountsUrl();
  if (!base) throw new Error("Admin sign-in is not configured");
  const signInUrl = new URL(`${base}/sign-in`);
  if (pathname) {
    const path = pathname === "/waitlist" ? pathname : "/";
    signInUrl.searchParams.set("redirect_url", new URL(path, window.location.origin).href);
  }
  return signInUrl.toString();
}
