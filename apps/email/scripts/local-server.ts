import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { getRequestListener } from "@hono/node-server";
import type { SendMessage } from "../src/email/delivery/send.ts";
import { createWaitlistApp } from "../src/waitlist/app.ts";
import { localAdmission } from "../src/waitlist/origins.ts";
import type { Query } from "../src/waitlist/registrations.ts";
import { siteverify } from "../src/waitlist/turnstile.ts";
import { startMail } from "./local-mail.ts";
import { startReviewServer } from "./review-server.ts";

const migrations = [
  "0001_waitlist.sql",
  "0002_waitlist_email.sql",
  "0003_waitlist_verification.sql",
  "0004_waitlist_review.sql",
];

export function openDatabase(path: string) {
  const db = new DatabaseSync(path);
  try {
    db.exec("PRAGMA foreign_keys = ON");
    db.exec("BEGIN IMMEDIATE");
    const version = db.prepare("PRAGMA user_version").get()?.user_version;
    if (typeof version !== "number" || version < 0 || version > migrations.length) {
      throw new Error("Unsupported local waitlist schema version");
    }
    for (const file of migrations.slice(version)) {
      db.exec(readFileSync(join(import.meta.dirname, "../migrations", file), "utf8"));
    }
    db.exec(`PRAGMA user_version = ${migrations.length}`);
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
  mail?: SendMessage;
  reviewDirectory?: string;
}

export function createLocalServer(path: string, options: LocalOptions = {}) {
  const db = openDatabase(path);
  const query: Query = async (sql, ...args) => db.prepare(sql).all(...args);
  const app = createWaitlistApp({
    admits: localAdmission,
    limit: localLimit(options.now ?? (() => performance.now())),
    // Cloudflare's published test fixture returns example.com with no action.
    verify: siteverify(
      "1x0000000000000000000000000000000AA",
      (host, action) => host === "example.com" && action === undefined,
      options.send,
    ),
    query,
  });
  const listener = getRequestListener(app.fetch, { overrideGlobalObjects: false });
  const server = createServer({ headersTimeout: 8000, requestTimeout: 10_000 }, listener);
  const review = options.reviewDirectory && openReview(options.reviewDirectory, query);
  const stopMail = options.mail && startMail(query, options.mail);
  server.once("close", async () => {
    if (review) review.close();
    if (stopMail) await stopMail();
    db.close();
  });
  return server;
}

function openReview(directory: string, query: Query) {
  try {
    return startReviewServer(directory, query);
  } catch {
    // Private socket prerequisites must not prevent public loopback signup.
    console.error("Private waitlist review socket unavailable");
  }
}
