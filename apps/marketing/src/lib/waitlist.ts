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

export async function registerEmail(
  email: string,
  token: string,
  signal: AbortSignal,
): Promise<SignupResult> {
  try {
    const response = await fetch("/waitlist/signup", {
      method: "POST",
      mode: "same-origin",
      credentials: "omit",
      redirect: "error",
      referrerPolicy: "strict-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, "cf-turnstile-response": token }),
      signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
    });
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
