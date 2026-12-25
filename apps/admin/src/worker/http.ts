export const NO_STORE = { "Cache-Control": "no-store" } as const;

export function jsonError(
  status: 400 | 403 | 404 | 409 | 413 | 415 | 429 | 502 | 503,
  code: string,
  message: string,
) {
  return Response.json({ error: { code, message } }, { status, headers: NO_STORE });
}

export function createDeadline(requestSignal: AbortSignal, timeoutMs: number) {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  const timeout = setTimeout(cancel, timeoutMs);
  if (requestSignal.aborted) cancel();
  else requestSignal.addEventListener("abort", cancel, { once: true });
  return {
    signal: controller.signal,
    cleanup() {
      clearTimeout(timeout);
      requestSignal.removeEventListener("abort", cancel);
    },
  };
}

export type BodyReadResult = { status: 200; value: unknown } | { status: 400 } | { status: 413 };

export async function readJsonBody(
  request: Request,
  maxBytes: number,
  signal: AbortSignal,
): Promise<BodyReadResult> {
  const declared = request.headers.get("Content-Length");
  if (declared !== null) {
    const length = Number(declared);
    if (Number.isFinite(length) && length > maxBytes) return { status: 413 };
  }
  const reader = request.body?.getReader();
  if (!reader) return { status: 400 };
  const cancel = () => void reader.cancel().catch(() => {});
  signal.addEventListener("abort", cancel, { once: true });
  try {
    const bytes = new Uint8Array(maxBytes);
    let offset = 0;
    while (!signal.aborted) {
      const { done, value } = await reader.read();
      if (done) break;
      if (offset + value.length > bytes.length) {
        cancel();
        return { status: 413 };
      }
      bytes.set(value, offset);
      offset += value.length;
    }
    const decoded = new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, offset));
    return { status: 200, value: JSON.parse(decoded) };
  } catch {
    return { status: 400 };
  } finally {
    signal.removeEventListener("abort", cancel);
    reader.releaseLock();
  }
}
