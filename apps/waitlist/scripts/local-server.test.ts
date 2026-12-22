import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { expect, it } from "vitest";
import { createLocalServer } from "./local-server.ts";

async function serve(path: string, now?: () => number) {
  const server = createLocalServer(path, {
    now,
    send: async () => Response.json({ success: true, hostname: "example.com", "error-codes": [] }),
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Expected a loopback port");
  const url = `http://127.0.0.1:${address.port}/waitlist/signup`;
  return {
    post: (email: string, headers = {}) =>
      fetch(url, {
        method: "POST",
        headers: {
          Origin: "http://localhost:5173",
          "Content-Type": "application/json",
          ...headers,
        },
        body: JSON.stringify({ email, "cf-turnstile-response": "test-response" }),
        signal: AbortSignal.timeout(2000),
      }),
    close: async () => {
      const closed = once(server, "close");
      server.close();
      await closed;
    },
  };
}

it("migrates local storage once and preserves the first signup across HTTP server restarts", async () => {
  const directory = mkdtempSync(join(tmpdir(), "sdr-waitlist-"));
  const path = join(directory, "waitlist.sqlite");
  try {
    for (const email of ["Reader@EXAMPLE.test", "reader@example.test"]) {
      const server = await serve(path);
      try {
        const result = await server.post(email);
        expect(result.status).toBe(200);
        expect(await result.json()).toEqual({ data: { registered: true } });
      } finally {
        await server.close();
      }
    }
    const db = new DatabaseSync(path, { readOnly: true });
    try {
      expect(db.prepare("SELECT email, status FROM waitlist").all()).toEqual([
        { email: "Reader@example.test", status: "pending" },
      ]);
    } finally {
      db.close();
    }
  } finally {
    rmSync(directory, { recursive: true });
  }
});

it("enforces origin checks and one rolling local limit regardless of forwarded IPs", async () => {
  let time = 0;
  const server = await serve(":memory:", () => time);
  try {
    const email = "reader@example.test";
    const foreign = await server.post(email, { Origin: "https://other.example" });
    expect(foreign.status).toBe(403);
    expect((await server.post("invalid")).status).toBe(400);
    time = 1000;
    for (let i = 1; i <= 9; i++) {
      const result = await server.post(email, { "CF-Connecting-IP": `192.0.2.${i}` });
      expect(result.status).toBe(200);
    }
    time = 59_999;
    const denied = await server.post(email);
    expect(denied.status).toBe(429);
    expect(denied.headers.get("Retry-After")).toBe("60");
    time = 60_000;
    expect((await server.post(email)).status).toBe(200);
    expect((await server.post(email)).status).toBe(429);
  } finally {
    await server.close();
  }
});
