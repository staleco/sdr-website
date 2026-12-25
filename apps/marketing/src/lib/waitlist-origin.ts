// The configured origin authorizes the current page; it is never a fetch destination.
export function onWaitlistOrigin() {
  const { hostname, origin, protocol, port } = location;
  if (import.meta.env.DEV) {
    return protocol === "http:" && (hostname === "localhost" || hostname === "127.0.0.1");
  }
  return (
    protocol === "https:" &&
    port === "" &&
    origin === import.meta.env.VITE_WAITLIST_ORIGIN &&
    hostname.length <= 253 &&
    /\.[a-z]{2,}$/.test(hostname) &&
    !hostname.endsWith(".localhost") &&
    hostname.split(".").every((part) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(part))
  );
}
