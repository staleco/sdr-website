export function publicHostname(host: string) {
  const label = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
  return (
    host.length <= 253 &&
    host.split(".").every((part) => label.test(part)) &&
    /\.[a-z]{2,}$/.test(host) &&
    !host.endsWith(".localhost")
  );
}

export function marketingHost(origin: unknown) {
  if (typeof origin !== "string" || !origin.startsWith("https://")) return;
  const host = origin.slice("https://".length);
  if (publicHostname(host)) return host;
}

export function workerAdmission(origin: string | undefined) {
  const host = marketingHost(origin);
  return (request: Request) =>
    !!host &&
    new URL(request.url).origin === origin &&
    request.headers.get("Origin") === origin &&
    (!request.headers.has("Host") || request.headers.get("Host") === host);
}

// Vite preserves the browser Host. Direct Node development requests may use a loopback port.
export function localAdmission(request: Request) {
  const url = new URL(request.url);
  const origin = request.headers.get("Origin");
  return (
    url.protocol === "http:" &&
    (url.hostname === "localhost" || url.hostname === "127.0.0.1") &&
    (url.pathname !== "/waitlist/verify" || origin === url.origin) &&
    (origin === "http://localhost:5173" || origin === "http://127.0.0.1:5173")
  );
}
