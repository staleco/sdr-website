import { waitlistSiteKey } from "./turnstile";
import { onWaitlistOrigin, waitlistCredentials } from "./waitlist-origin";

export type SignupResult =
  | "submitted"
  | "error"
  | "rateLimited"
  | "unavailable"
  | "verificationFailed";

function accepted(value: unknown): boolean {
  if (!value || typeof value !== "object" || !("data" in value)) return false;
  const { data } = value;
  return (
    Object.keys(value).length === 1 &&
    !!data &&
    typeof data === "object" &&
    Object.keys(data).length === 1 &&
    "accepted" in data &&
    data.accepted === true
  );
}

function post(path: string, body: Record<string, string>, signal: AbortSignal) {
  return fetch(path, {
    method: "POST",
    mode: "same-origin",
    credentials: waitlistCredentials(),
    redirect: "error",
    referrerPolicy: "strict-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
  });
}

type VerificationStatus = "joined" | "already_confirmed" | "expired" | "invalid";

function isJsonSuccess(response: Response) {
  const type = response.headers.get("Content-Type")?.split(";")[0]?.trim().toLowerCase();
  return response.status === 200 && type === "application/json";
}

function verificationStatus(value: unknown) {
  if (!value || typeof value !== "object" || !("data" in value)) return "error";
  const { data } = value;
  if (!data || typeof data !== "object" || !("status" in data)) return "error";
  if (Object.keys(value).length !== 1 || Object.keys(data).length !== 1) return "error";
  switch (data.status) {
    case "joined":
    case "already_confirmed":
    case "expired":
    case "invalid":
      return data.status;
    default:
      return "error";
  }
}

export async function verifyEmail(
  token: string,
  signal: AbortSignal,
): Promise<VerificationStatus | "error"> {
  if (!onWaitlistOrigin()) return "error";
  try {
    const response = await post("/waitlist/verify", { token }, signal);
    if (!isJsonSuccess(response)) return "error";
    return verificationStatus(await response.json());
  } catch {
    return "error";
  }
}

export async function removeFromWaitlist(token: string, signal: AbortSignal) {
  if (!onWaitlistOrigin()) return false;
  try {
    const response = await post("/waitlist/unsubscribe", { token }, signal);
    return response.status === 204;
  } catch {
    return false;
  }
}

export async function requestVerification(
  email: string,
  token: string,
  signal: AbortSignal,
): Promise<SignupResult> {
  if (!waitlistSiteKey()) return "unavailable";
  try {
    const payload = { email, "cf-turnstile-response": token };
    const response = await post("/waitlist/signup", payload, signal);
    if (response.status === 429) return "rateLimited";
    if (response.status === 403) return "verificationFailed";
    if (response.status === 400) return "error";
    if (!isJsonSuccess(response)) return "unavailable";
    return accepted(await response.json()) ? "submitted" : "unavailable";
  } catch {
    // A lost response does not establish whether the write committed. Retrying is safe.
    return "unavailable";
  }
}
