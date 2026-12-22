export type Query = (
  sql: string,
  ...args: (string | number)[]
) => Promise<Record<string, unknown>[]>;

// The registration itself is the outbox. A conflict never schedules another receipt.
export const REGISTER = `INSERT INTO waitlist (email, confirmation, due_at)
  VALUES (?, 'queued', unixepoch()) ON CONFLICT(email) DO NOTHING`;

// Trusted lifecycle operations only. No public endpoint accepts an email for removal.
export async function removeRegistration(query: Query, email: string) {
  await query("DELETE FROM waitlist WHERE email = ?", email);
}

// Stop intake and delivery first. Repeat until the returned count is zero.
export async function purgeClosedBatch(query: Query, confirmation: "waitlist-closed") {
  if (confirmation !== "waitlist-closed") throw new Error("Closure confirmation required");
  const rows = await query(`DELETE FROM waitlist WHERE rowid IN
    (SELECT rowid FROM waitlist LIMIT 100) RETURNING 1 AS removed`);
  return rows.length;
}
