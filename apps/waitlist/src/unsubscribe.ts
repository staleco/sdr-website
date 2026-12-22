import { linkDigest } from "./links.ts";
import type { Query } from "./registrations.ts";

export async function unsubscribe(query: Query, value: unknown, signal: AbortSignal) {
  const hash = await linkDigest(value);
  if (!hash || signal.aborted) return false;
  await query(
    "DELETE FROM waitlist WHERE email = (SELECT email FROM waitlist_links WHERE digest = ?)",
    hash,
  );
  // A used or unknown capability must not reveal whether an entry exists.
  return true;
}
