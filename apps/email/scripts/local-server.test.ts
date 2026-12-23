import { once } from "node:events";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { expect, it, vi } from "vitest";
import type { SendMessage } from "../src/email/delivery/send.ts";
import { previewMail } from "./local-mail.ts";
import { createLocalServer, openDatabase } from "./local-server.ts";

// Mirror Vite's preserved Host header while connecting to an ephemeral loopback port.
function confirm(url: string, token: string) {
  return new Promise<string>((resolve, reject) => {
    const headers = {
      Host: "localhost:5173",
      Origin: "http://localhost:5173",
      "Content-Type": "application/json",
    };
    const endpoint = new URL("/waitlist/verify", url);
    const options = { headers, method: "POST", signal: AbortSignal.timeout(2000) };
    const req = request(endpoint.href, options, (res) => {
      let body = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => {
        body += chunk;
      });
      res.on("end", () => resolve(body));
    });
    req.on("error", reject);
    req.end(JSON.stringify({ token }));
  });
}

async function serve(path: string, now?: () => number, mail?: SendMessage) {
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
    verify: (token: string) => confirm(url, token),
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
      expect(db.prepare("PRAGMA user_version").get()?.user_version).toBe(4);
      expect(db.prepare("SELECT member, request FROM waitlist_review").get()).toEqual({
        member: "Reader@example.test",
        request: null,
      });
    } finally {
      db.close();
    }
  } finally {
    rmSync(directory, { recursive: true });
  }
});

it("preserves existing receipt state, invitation and removal links across the v2 upgrade", () => {
  const directory = mkdtempSync(join(tmpdir(), "sdr-upgrade-"));
  const path = join(directory, "waitlist.sqlite");
  try {
    const old = new DatabaseSync(path);
    try {
      for (const name of ["0001_waitlist.sql", "0002_waitlist_email.sql"]) {
        old.exec(readFileSync(join(import.meta.dirname, "../migrations", name), "utf8"));
      }
      old.exec(`INSERT INTO waitlist (email, status, confirmation)
        VALUES ('reader@example.test', 'invited', 'sent');
        INSERT INTO waitlist_links VALUES ('${"a".repeat(64)}', 'reader@example.test');
        PRAGMA user_version = 2`);
    } finally {
      old.close();
    }
    const db = openDatabase(path);
    try {
      expect(db.prepare("SELECT * FROM waitlist_requests").all()).toEqual([]);
      expect(db.prepare("SELECT * FROM waitlist").get()).toMatchObject({
        status: "invited",
        confirmation: "sent",
        due_at: null,
      });
      expect(db.prepare("SELECT digest FROM waitlist_links").get()?.digest).toBe("a".repeat(64));
    } finally {
      db.close();
    }
  } finally {
    rmSync(directory, { recursive: true });
  }
});

async function previewToken(mail: string, path: string) {
  return vi.waitFor(
    () => {
      for (const file of readdirSync(mail).filter((name) => name.endsWith(".html"))) {
        const html = readFileSync(join(mail, file), "utf8");
        expect(html).not.toContain("reader@example.test");
        expect(html).toContain('src="data:image/png;base64,');
        expect(html).not.toMatch(/src="(?:cid:|https?:)/);
        const token = html.split(`http://localhost:5173/${path}#`)[1]?.split('"')[0];
        if (token) return token;
      }
      throw new Error(`Missing ${path} preview`);
    },
    { timeout: 3000 },
  );
}

it("previews verification and welcome messages and removes the member over HTTP", async () => {
  const directory = mkdtempSync(join(tmpdir(), "sdr-preview-"));
  const path = join(directory, "waitlist.sqlite");
  const mail = join(directory, "mail");
  try {
    const server = await serve(path, undefined, previewMail(mail));
    try {
      expect((await server.post("reader@example.test")).status).toBe(200);
      const verify = await previewToken(mail, "verify");
      expect(readdirSync(mail)).toHaveLength(1);
      expect(await server.verify(verify)).toBe('{"data":{"status":"joined"}}');
      expect(await server.verify(verify)).toBe('{"data":{"status":"already_confirmed"}}');
      const token = await previewToken(mail, "unsubscribe");
      expect(readdirSync(mail)).toHaveLength(2);
      expect((await server.unsubscribe(token)).status).toBe(204);
      expect((await server.unsubscribe(token)).status).toBe(204);
    } finally {
      await server.close();
    }
    const db = new DatabaseSync(path, { readOnly: true });
    try {
      expect(db.prepare("SELECT * FROM waitlist").all()).toEqual([]);
      expect(db.prepare("SELECT * FROM waitlist_links").all()).toEqual([]);
      expect(db.prepare("SELECT * FROM waitlist_verified").all()).toEqual([]);
      expect(db.prepare("SELECT * FROM waitlist_requests").all()).toEqual([]);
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
        expect(await result.json()).toEqual({ data: { accepted: true } });
      } finally {
        await server.close();
      }
    }
    const db = new DatabaseSync(path, { readOnly: true });
    try {
      expect(db.prepare("SELECT * FROM waitlist").all()).toEqual([]);
      expect(db.prepare("SELECT email, delivery FROM waitlist_requests").all()).toEqual([
        { email: "Reader@example.test", delivery: "queued" },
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
