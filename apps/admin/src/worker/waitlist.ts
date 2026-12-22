import {
  type ReviewCommand,
  isChange,
  isSearch,
  isWaitlistPage,
} from "@staleco/sdr-api-client/waitlist";
import type { ReviewService } from "./types";

const headers = { "Cache-Control": "no-store" };
const failure = (status: number, code: string, message: string) =>
  Response.json({ error: { code, message } }, { status, headers });
const unavailable = () => failure(503, "unavailable", "Waitlist unavailable");

async function readBody(request: Request, signal: AbortSignal): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) return;
  const cancel = () => void reader.cancel().catch(() => {});
  signal.addEventListener("abort", cancel, { once: true });
  try {
    const bytes = new Uint8Array(1024);
    let offset = 0;
    while (!signal.aborted) {
      const { done, value } = await reader.read();
      if (done) break;
      if (offset + value.length > bytes.length) {
        cancel();
        return;
      }
      bytes.set(value, offset);
      offset += value.length;
    }
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, offset)));
  } catch {
    return;
  } finally {
    signal.removeEventListener("abort", cancel);
    reader.releaseLock();
  }
}

async function dispatch(service: ReviewService, command: ReviewCommand) {
  const result = await service.review(command);
  if (command.action === "search" && isWaitlistPage(result)) {
    return Response.json({ data: result }, { headers });
  }
  if (command.action !== "search") {
    if (result === "ok") return Response.json({ data: { ok: true } }, { headers });
    if (result === "invalid") return failure(400, "invalid_email", "Invalid email address");
    if (result === "conflict") return failure(409, "conflict", "Check the current waitlist");
    if (result === "limited") return failure(429, "limited", "Please try again later");
  }
  return failure(502, "invalid_response", "Invalid waitlist response");
}

function parseCommand(
  action: ReviewCommand["action"],
  input: unknown,
  actor: string,
): ReviewCommand | undefined {
  if (action === "search") return isSearch(input) ? { action, filter: input } : undefined;
  if (!input || typeof input !== "object" || Array.isArray(input) || "action" in input) return;
  const change = { ...input, action };
  if (isChange(change)) return { ...change, actor };
}

export async function handleReview(
  request: Request,
  action: ReviewCommand["action"],
  actor: string,
  service?: ReviewService,
) {
  const url = new URL(request.url);
  if (request.headers.get("Origin") !== url.origin) {
    return failure(403, "forbidden", "Same origin required");
  }
  const type = request.headers.get("Content-Type")?.split(";")[0]?.trim().toLowerCase();
  if (type !== "application/json" || request.headers.has("Content-Encoding")) {
    return failure(415, "unsupported_type", "Expected uncompressed JSON");
  }
  const invalid = () => failure(400, "invalid_request", "Invalid waitlist request");
  if (url.search) return invalid();
  if (!service) return unavailable();
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(6000)]);
  if (signal.aborted) return unavailable();
  const input = await readBody(request, signal);
  if (signal.aborted) return unavailable();
  const command = parseCommand(action, input, actor);
  if (!command) return invalid();
  const expired = new Promise<Response>((resolve) =>
    signal.addEventListener("abort", () => resolve(unavailable()), { once: true }),
  );
  return Promise.race([dispatch(service, command), expired]).catch(unavailable);
}
