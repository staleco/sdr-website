export type SignupResult =
  | "submitted"
  | "error"
  | "rateLimited"
  | "unavailable"
  | "verificationFailed";

function confirmed(value: unknown): boolean {
  if (!value || typeof value !== "object" || !("data" in value)) return false;
  const { data } = value;
  return (
    Object.keys(value).length === 1 &&
    !!data &&
    typeof data === "object" &&
    Object.keys(data).length === 1 &&
    "registered" in data &&
    data.registered === true
  );
}

function post(path: string, body: Record<string, string>, signal: AbortSignal) {
  return fetch(path, {
    method: "POST",
    mode: "same-origin",
    credentials: "omit",
    redirect: "error",
    referrerPolicy: "strict-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
  });
}

export async function removeFromWaitlist(token: string, signal: AbortSignal) {
  if (location.hostname !== "localhost" && location.hostname !== "127.0.0.1") return false;
  try {
    const response = await post("/waitlist/unsubscribe", { token }, signal);
    return response.status === 204;
  } catch {
    return false;
  }
}

export async function registerEmail(
  email: string,
  token: string,
  signal: AbortSignal,
): Promise<SignupResult> {
  try {
    const payload = { email, "cf-turnstile-response": token };
    const response = await post("/waitlist/signup", payload, signal);
    if (response.status === 429) return "rateLimited";
    if (response.status === 403) return "verificationFailed";
    if (response.status === 400) return "error";
    if (response.status !== 200) return "unavailable";
    const type = response.headers.get("Content-Type")?.split(";")[0]?.trim().toLowerCase();
    if (type !== "application/json") return "unavailable";
    return confirmed(await response.json()) ? "submitted" : "unavailable";
  } catch {
    // A lost response does not establish whether the write committed. Retrying is safe.
    return "unavailable";
  }
}
