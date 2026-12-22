import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { getRequestListener } from "@hono/node-server";
import { createWaitlistApp } from "../src/app.ts";
import { siteverify } from "../src/turnstile.ts";

function openDatabase(path: string) {
  const db = new DatabaseSync(path);
  try {
    db.exec("BEGIN IMMEDIATE");
    const version = db.prepare("PRAGMA user_version").get()?.user_version;
    if (version === 0) {
      const migration = join(import.meta.dirname, "../migrations/0001_waitlist.sql");
      db.exec(readFileSync(migration, "utf8"));
      db.exec("PRAGMA user_version = 1");
    } else if (version !== 1) {
      throw new Error("Unsupported local waitlist schema version");
    }
    db.exec("COMMIT");
    return db;
  } catch (error) {
    db.close(); // Rolls back an unfinished migration.
    throw error;
  }
}

// One loopback client: never trust a caller-supplied Cloudflare IP header on Node.
function localLimit(now: () => number) {
  const attempts: number[] = [];
  return async () => {
    const time = now();
    while (attempts[0] !== undefined && attempts[0] <= time - 60_000) attempts.shift();
    if (attempts.length >= 10) return { success: false };
    attempts.push(time);
    return { success: true };
  };
}

interface LocalOptions {
  now?: () => number;
  send?: typeof fetch;
}

export function createLocalServer(path: string, options: LocalOptions = {}) {
  const db = openDatabase(path);
  const app = createWaitlistApp({
    limit: localLimit(options.now ?? (() => performance.now())),
    // Cloudflare's published test fixture returns example.com with no action.
    verify: siteverify(
      "1x0000000000000000000000000000000AA",
      (host, action) => host === "example.com" && action === undefined,
      options.send,
    ),
    insert: async (sql, email) => {
      db.prepare(sql).run(email);
      return { success: true };
    },
  });
  const listener = getRequestListener(app.fetch, { overrideGlobalObjects: false });
  const server = createServer({ headersTimeout: 8000, requestTimeout: 10_000 }, listener);
  server.once("close", () => db.close());
  return server;
}
