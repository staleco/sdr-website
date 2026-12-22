const MAX_BYTES = 1024;
const LOCAL_PART = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+$/;
const LABEL = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/;

function emailFromJson(bytes: Uint8Array): string | undefined {
  let value: unknown;
  try {
    value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    return;
  }
  if (!value || typeof value !== "object" || Object.keys(value).length !== 1) return;
  if (!("email" in value) || typeof value.email !== "string") return;
  const email = value.email.trim();
  const [local, domain, extra] = email.split("@");
  if (email.length > 254 || !local || !domain || extra !== undefined) return;
  if (local.length > 64 || !LOCAL_PART.test(local)) return;
  if (local.startsWith(".") || local.endsWith(".") || local.includes("..")) return;
  const labels = domain.split(".");
  if (labels.length < 2 || !labels.every((label) => LABEL.test(label))) return;
  return `${local}@${domain.toLowerCase()}`;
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
    const email = emailFromJson(bytes.subarray(0, size));
    return email ? ({ status: 200, email } as const) : ({ status: 400 } as const);
  } finally {
    signal.removeEventListener("abort", cancel);
    reader.releaseLock();
  }
}
