import { once } from "node:events";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { expect, it, vi } from "vitest";
import type { Delivery } from "../src/email/delivery.ts";
import { previewMail } from "./local-mail.ts";
import { createLocalServer, openDatabase } from "./local-server.ts";

async function serve(path: string, now?: () => number, mail?: Delivery) {
  const server = createLocalServer(path, {
    now,
    mail,
    send: async () => Response.json({ success: true, hostname: "example.com", "error-codes": [] }),
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Expected a loopback port");
  const url = `http://127.0.0.1:${address.port}/waitlist/signup`;
  return {
    unsubscribe: (token: string) =>
      fetch(new URL("/waitlist/unsubscribe", url), {
        method: "POST",
        headers: { Origin: "http://localhost:5173", "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
        signal: AbortSignal.timeout(2000),
      }),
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

it("upgrades a v1 database without backfilling receipts or resetting invitations", () => {
  const directory = mkdtempSync(join(tmpdir(), "sdr-upgrade-"));
  const path = join(directory, "waitlist.sqlite");
  try {
    const old = new DatabaseSync(path);
    try {
      old.exec(readFileSync(join(import.meta.dirname, "../migrations/0001_waitlist.sql"), "utf8"));
      old.exec(`INSERT INTO waitlist VALUES ('Reader@example.test', '2026-01-01', 'invited');
        PRAGMA user_version = 1`);
    } finally {
      old.close();
    }
    const db = openDatabase(path);
    try {
      expect(db.prepare("SELECT * FROM waitlist").get()).toMatchObject({
        email: "Reader@example.test",
        registered_at: "2026-01-01",
        status: "invited",
        confirmation: "legacy",
        due_at: null,
      });
      expect(db.prepare("PRAGMA user_version").get()?.user_version).toBe(2);
    } finally {
      db.close();
    }
  } finally {
    rmSync(directory, { recursive: true });
  }
});

it("previews a local receipt, then removes the member through its link over HTTP", async () => {
  const directory = mkdtempSync(join(tmpdir(), "sdr-preview-"));
  const path = join(directory, "waitlist.sqlite");
  const mail = join(directory, "mail");
  try {
    const server = await serve(path, undefined, previewMail(mail));
    try {
      expect((await server.post("reader@example.test")).status).toBe(200);
      await vi.waitFor(() => expect(readdirSync(mail)).toHaveLength(1), { timeout: 3000 });
      const [file] = readdirSync(mail);
      if (!file?.endsWith(".html")) throw new Error("Missing local preview");
      const html = readFileSync(join(mail, file), "utf8");
      expect(html).not.toContain("reader@example.test");
      const token = html.match(/http:\/\/localhost:5173\/unsubscribe#([a-f0-9]{64})"/)?.[1];
      if (!token) throw new Error("Missing unsubscribe link");
      expect((await server.unsubscribe(token)).status).toBe(204);
      expect((await server.unsubscribe(token)).status).toBe(204);
    } finally {
      await server.close();
    }
    const db = new DatabaseSync(path, { readOnly: true });
    try {
      expect(db.prepare("SELECT * FROM waitlist").all()).toEqual([]);
      expect(db.prepare("SELECT * FROM waitlist_links").all()).toEqual([]);
    } finally {
      db.close();
    }
  } finally {
    rmSync(directory, { recursive: true });
  }
});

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
