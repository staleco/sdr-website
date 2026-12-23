export type Query = (
  sql: string,
  ...args: (string | number)[]
) => Promise<Record<string, unknown>[]>;

// Trusted lifecycle operations only. No public endpoint accepts an email for removal.
export async function removeRegistration(query: Query, email: string) {
  await query("DELETE FROM waitlist_requests WHERE email = ?", email);
  await query("DELETE FROM waitlist WHERE email = ?", email);
}

// Stop intake and delivery first. Repeat until the returned count is zero.
export async function purgeClosedBatch(query: Query, confirmation: "waitlist-closed") {
  if (confirmation !== "waitlist-closed") throw new Error("Closure confirmation required");
  const pending = await query(`DELETE FROM waitlist_requests WHERE rowid IN
    (SELECT rowid FROM waitlist_requests LIMIT 100) RETURNING 1 AS removed`);
  if (pending.length) return pending.length;
  const rows = await query(`DELETE FROM waitlist WHERE rowid IN
    (SELECT rowid FROM waitlist LIMIT 100) RETURNING 1 AS removed`);
  return rows.length;
}
