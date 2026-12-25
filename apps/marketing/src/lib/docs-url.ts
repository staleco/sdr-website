export function resolveDocsUrl(rawValue?: string) {
  const candidate = rawValue?.trim();
  if (!candidate) return;

  try {
    const parsed = new URL(candidate);
    if (parsed.username || parsed.password) return;
    if (parsed.protocol !== "https:") {
      const local =
        import.meta.env.DEV &&
        parsed.protocol === "http:" &&
        ["localhost", "127.0.0.1"].includes(parsed.hostname);
      if (!local) return;
    } else if (
      !import.meta.env.DEV &&
      (!/\.[a-z]{2,}$/.test(parsed.hostname) || parsed.hostname.endsWith(".localhost"))
    ) {
      return;
    }
    return parsed.origin + parsed.pathname.replace(/\/+$/, "");
  } catch {
    return;
  }
}

export function buildDocsHref(rawBase: string | undefined = import.meta.env.VITE_DOCS_URL) {
  return resolveDocsUrl(rawBase);
}
