import { marketingHost, publicHostname } from "./origins.ts";

type Verdict = "verified" | "rejected" | "invalid_secret" | "unavailable";
export type VerifyToken = (token: string, signal: AbortSignal) => Promise<Verdict>;

type TurnstileConfig = Partial<
  Pick<Env, "WAITLIST_ORIGIN" | "TURNSTILE_SECRET" | "TURNSTILE_HOSTNAMES">
>;

function classify(value: unknown, matches: (host: string, action: unknown) => boolean): Verdict {
  if (!value || typeof value !== "object" || !("success" in value)) return "unavailable";
  const errors = "error-codes" in value ? value["error-codes"] : undefined;
  if (value.success === false) {
    if (!Array.isArray(errors)) return "unavailable";
    const rejected = ["invalid-input-response", "missing-input-response", "timeout-or-duplicate"];
    if (errors.some((code) => rejected.includes(code))) return "rejected";
    return errors.includes("invalid-input-secret") ? "invalid_secret" : "unavailable";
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
        // The Worker's compatibility date rejects "error". Never forward the secret on redirect.
        redirect: "manual",
        signal,
      });
      if (!response.ok && (response.status < 400 || response.status >= 500)) return "unavailable";
      const verdict = classify(await response.json(), matches);
      // A 4xx may explain a secret failure, but can never validate a challenge.
      return response.ok || verdict === "invalid_secret" ? verdict : "unavailable";
    } catch {
      return "unavailable";
    }
  };
}

export function workerVerifier(config: TurnstileConfig): VerifyToken | undefined {
  const expected = marketingHost(config.WAITLIST_ORIGIN);
  const secret = config.TURNSTILE_SECRET;
  if (!expected || typeof config.TURNSTILE_HOSTNAMES !== "string") return;
  const hosts = config.TURNSTILE_HOSTNAMES.split(",").map((host) => host.trim().toLowerCase());
  if (
    typeof secret !== "string" ||
    !/^[!-~]{1,256}$/.test(secret) ||
    /^[123]x0+AA$/.test(secret) ||
    !hosts.every(publicHostname) ||
    !hosts.includes(expected)
  ) {
    return;
  }
  return siteverify(secret, (host, action) => action === "waitlist_signup" && host === expected);
}
