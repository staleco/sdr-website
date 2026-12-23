import { lstatSync, mkdirSync } from "node:fs";
import { createServer } from "node:http";
import { join } from "node:path";
import { getRequestListener } from "@hono/node-server";
import type { Query } from "../src/waitlist/registrations.ts";
import { reviewWaitlist } from "../src/waitlist/review.ts";
import { readSubmission } from "../src/waitlist/submission.ts";

// Only the local OS user may open this socket. No privileged HTTP port or Vite proxy.
function privateSocket(directory: string) {
  const privateDir = join(directory, "admin");
  mkdirSync(privateDir, { recursive: true, mode: 0o700 });
  const stat = lstatSync(privateDir);
  const socket = join(privateDir, "review.sock");
  if (!stat.isDirectory() || stat.uid !== process.getuid?.() || (stat.mode & 0o077) !== 0) {
    throw new Error("Local review needs a private directory");
  }
  if (Buffer.byteLength(socket) > 103) throw new Error("Local review socket path too long");
  return socket;
}

export function startReviewServer(directory: string, query: Query) {
  const socket = privateSocket(directory);
  const listener = getRequestListener(
    async (request) => {
      try {
        const signal = AbortSignal.timeout(5000);
        const input = await readSubmission(request, signal);
        if (request.method !== "POST" || input.status !== 200 || signal.aborted) {
          return new Response(null, { status: 400 });
        }
        return Response.json(await reviewWaitlist(query, input.value));
      } catch {
        return new Response(null, { status: 503 });
      }
    },
    { overrideGlobalObjects: false },
  );
  const server = createServer({ headersTimeout: 5000, requestTimeout: 6000 }, listener);
  server.on("error", () => console.error("Private waitlist review socket unavailable"));
  return server.listen(socket);
}
