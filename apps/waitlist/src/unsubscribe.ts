import type { Query } from "./registrations.ts";

function hex(bytes: Uint8Array) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function digest(token: string) {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return hex(new Uint8Array(hash));
}

export async function createLink() {
  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  return { token, hash: await digest(token) };
}

export async function unsubscribe(query: Query, value: unknown, signal: AbortSignal) {
  if (!value || typeof value !== "object" || Object.keys(value).length !== 1) return false;
  if (!("token" in value) || typeof value.token !== "string") return false;
  if (!/^[a-f0-9]{64}$/.test(value.token)) return false;
  const hash = await digest(value.token);
  if (signal.aborted) return false;
  await query(
    "DELETE FROM waitlist WHERE email = (SELECT email FROM waitlist_links WHERE digest = ?)",
    hash,
  );
  // A used or unknown capability must not reveal whether an entry exists.
  return true;
}
