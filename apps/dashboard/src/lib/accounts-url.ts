function publicUrl(rawValue?: string) {
  const candidate = rawValue?.trim();
  if (!candidate) return;
  try {
    const parsed = new URL(candidate);
    if (parsed.username || parsed.password || !["http:", "https:"].includes(parsed.protocol)) {
      return;
    }
    return parsed;
  } catch {
    return;
  }
}

function deployedUrl(rawValue?: string) {
  const parsed = publicUrl(rawValue);
  if (!parsed) return;
  if (
    !import.meta.env.DEV &&
    (parsed.protocol !== "https:" ||
      !/\.[a-z]{2,}$/.test(parsed.hostname) ||
      parsed.hostname.endsWith(".localhost"))
  ) {
    return;
  }
  return parsed;
}

export function resolveAccountsUrl(
  rawValue: string | undefined = import.meta.env.VITE_ACCOUNTS_URL,
) {
  const parsed = deployedUrl(rawValue);
  if (!parsed) return import.meta.env.DEV ? "http://localhost:5174" : undefined;
  return parsed.origin + parsed.pathname.replace(/\/+$/, "");
}

export type AccountView =
  | "profile"
  | "security"
  | "mfa"
  | "sessions"
  | "github"
  | "google"
  | "providers";

export function manageUrl(view: AccountView, theme: "dark" | "light" | "system") {
  const base = resolveAccountsUrl();
  if (!base) return;
  return `${base}/manage?${new URLSearchParams({ view, theme })}`;
}

export function dashboardSignInUrl(pathname: string, hash: string) {
  const target = new URL(window.location.origin);
  target.pathname = pathname;
  if (hash === "keys" || hash === "usage") target.hash = hash;
  return buildAccountsSignInUrl(target.href);
}

export function documentationUrl() {
  const base =
    import.meta.env.VITE_MARKETING_URL || (import.meta.env.DEV ? "http://localhost:5173" : "");
  const url = deployedUrl(base);
  return url && new URL("/capabilities", url).href;
}

export function buildAccountsSignInUrl(redirectTarget?: string, rawBase?: string): string {
  const base = resolveAccountsUrl(rawBase);
  if (!base) throw new Error("Dashboard sign-in is not configured");
  const signInUrl = new URL(`${base}/sign-in`);
  if (redirectTarget) {
    signInUrl.searchParams.set("redirect_url", redirectTarget);
  }
  return signInUrl.toString();
}
