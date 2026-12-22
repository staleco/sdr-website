const MAX_BYTES = 4096;
const LOCAL_PART = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+$/;
const LABEL = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/;

function normalizeEmail(input: string) {
  const email = input.trim();
  const [local, domain, extra] = email.split("@");
  if (email.length > 254 || !local || !domain || extra !== undefined) return;
  if (local.length > 64 || !LOCAL_PART.test(local)) return;
  if (local.startsWith(".") || local.endsWith(".") || local.includes("..")) return;
  const labels = domain.split(".");
  if (labels.length < 2 || !labels.every((label) => LABEL.test(label))) return;
  return `${local}@${domain.toLowerCase()}`;
}

function parseSubmission(bytes: Uint8Array) {
  const invalid = { status: 400 } as const;
  let value: unknown;
  try {
    value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    return invalid;
  }
  if (!value || typeof value !== "object" || !("email" in value)) return invalid;
  if (Object.keys(value).some((key) => key !== "email" && key !== "cf-turnstile-response")) {
    return invalid;
  }
  const email = typeof value.email === "string" && normalizeEmail(value.email);
  if (!email) return invalid;
  const token = "cf-turnstile-response" in value && value["cf-turnstile-response"];
  if (typeof token !== "string" || !/^[!-~]{1,2048}$/.test(token)) {
    return { status: 403 } as const;
  }
  return { status: 200, email, token } as const;
}

// Check real bytes even when Content-Length is absent or inaccurate.
export async function readSubmission(request: Request, signal: AbortSignal) {
  if (Number(request.headers.get("Content-Length")) > MAX_BYTES) return { status: 413 } as const;
  const reader = request.body?.getReader();
  if (!reader) return { status: 400 } as const;
  const cancel = () => void reader.cancel().catch(() => {});
  signal.addEventListener("abort", cancel, { once: true });
  try {
    const bytes = new Uint8Array(MAX_BYTES);
    let size = 0;
    while (!signal.aborted) {
      const { done, value } = await reader.read();
      if (done) break;
      if (size + value.length > MAX_BYTES) {
        cancel();
        return { status: 413 } as const;
      }
      bytes.set(value, size);
      size += value.length;
    }
    return parseSubmission(bytes.subarray(0, size));
  } finally {
    signal.removeEventListener("abort", cancel);
    reader.releaseLock();
  }
}
