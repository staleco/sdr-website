type Verdict = "verified" | "rejected" | "unavailable";
export type VerifyToken = (token: string, signal: AbortSignal) => Promise<Verdict>;

export interface TurnstileConfig {
  TURNSTILE_SECRET?: string;
  TURNSTILE_HOSTNAMES?: string;
}

function classify(value: unknown, matches: (host: string, action: unknown) => boolean): Verdict {
  if (!value || typeof value !== "object" || !("success" in value)) return "unavailable";
  const errors = "error-codes" in value ? value["error-codes"] : undefined;
  if (value.success === false) {
    const rejected = ["invalid-input-response", "missing-input-response", "timeout-or-duplicate"];
    return Array.isArray(errors) && errors.some((code) => rejected.includes(code))
      ? "rejected"
      : "unavailable";
  }
  if (value.success !== true || !("hostname" in value) || typeof value.hostname !== "string") {
    return "unavailable";
  }
  if (errors !== undefined && (!Array.isArray(errors) || errors.length)) return "unavailable";
  const action = "action" in value ? value.action : undefined;
  return matches(value.hostname, action) ? "verified" : "rejected";
}

export function siteverify(
  secret: string,
  matches: (host: string, action: unknown) => boolean,
  send: typeof fetch = fetch,
): VerifyToken {
  return async (token, signal) => {
    try {
      const response = await send("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
        method: "POST",
        body: new URLSearchParams({ secret, response: token }),
        redirect: "error",
        signal,
      });
      if (!response.ok) return "unavailable";
      return classify(await response.json(), matches);
    } catch {
      return "unavailable";
    }
  };
}

export function publicHostname(host: string) {
  const label = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
  return (
    host.length <= 253 &&
    host.split(".").every((part) => label.test(part)) &&
    /\.[a-z]{2,}$/.test(host) &&
    !host.endsWith(".localhost")
  );
}

export function workerVerifier(config: TurnstileConfig): VerifyToken {
  const secret = config.TURNSTILE_SECRET;
  const hosts = config.TURNSTILE_HOSTNAMES?.split(",").map((host) => host.trim().toLowerCase());
  if (
    !secret ||
    /\s/.test(secret) ||
    /^[123]x0+AA$/.test(secret) ||
    !hosts?.every(publicHostname)
  ) {
    return async () => "unavailable";
  }
  return siteverify(secret, (host, action) => action === "waitlist_signup" && hosts.includes(host));
}
