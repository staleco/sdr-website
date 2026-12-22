export function resolveAccountsUrl(rawValue?: string) {
  const fallback = import.meta.env.DEV ? "http://localhost:5174" : undefined;
  const candidate = rawValue?.trim();
  if (!candidate) return fallback;

  try {
    const parsed = new URL(candidate);
    if (parsed.username || parsed.password || !["http:", "https:"].includes(parsed.protocol))
      return fallback;
    if (
      !import.meta.env.DEV &&
      (parsed.protocol !== "https:" ||
        !/\.[a-z]{2,}$/.test(parsed.hostname) ||
        parsed.hostname.endsWith(".localhost"))
    )
      return;
    return parsed.origin + parsed.pathname.replace(/\/+$/, "");
  } catch {
    return fallback;
  }
}

export function buildAccountsHref(
  path: "/" | "/sign-in" = "/",
  rawBase: string | undefined = import.meta.env.VITE_ACCOUNTS_URL,
) {
  const base = resolveAccountsUrl(rawBase);
  if (!base) return;
  return path === "/" ? base : `${base}${path}`;
}
