// Clerk may emit the same session under both plain and instance-suffixed names.
// Never let SDK precedence choose between different identities or token carriers.
function sessionCookies(raw: string) {
  const names = new Set<string>();
  const cookies: string[] = [];
  let session: string | undefined;
  for (const item of raw.split(";")) {
    const part = item.trim();
    const name = part.split("=", 1)[0]?.trim();
    if (!name || !/^__(session|client_uat|clerk_db_jwt)(_[\w-]+)?$/.test(name)) continue;
    if (names.has(name) || !part.startsWith(`${name}=`)) return null;
    names.add(name);
    if (name === "__session" || name.startsWith("__session_")) {
      const token = part.slice(name.length + 1);
      if (!token || /[\s,]/.test(token) || (session && session !== token)) return null;
      session = token;
    }
    cookies.push(part);
  }
  return { session, cookies };
}

export function credentialsOnly(request: Request) {
  const auth = request.headers.get("authorization");
  const parsed = sessionCookies(request.headers.get("cookie") ?? "");
  if (!parsed) return null;
  const headers = new Headers();
  if (auth !== null) {
    if (parsed.session || !/^Bearer [^\s,]+$/.test(auth)) return null;
    headers.set("authorization", auth);
  } else {
    if (!parsed.session) return null;
    headers.set("cookie", parsed.cookies.join("; "));
  }
  for (const name of ["origin", "accept", "sec-fetch-dest"]) {
    const value = request.headers.get(name);
    if (value !== null) headers.set(name, value);
  }
  const url = new URL(request.url);
  url.search = "";
  url.hash = "";
  return new Request(url, { method: request.method, headers });
}
