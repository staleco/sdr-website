import type { Query } from "../registrations.ts";
import { createLink } from "../unsubscribe.ts";

// One atomic claim per message. An abandoned claim becomes eligible again after two minutes.
const CLAIM = `UPDATE waitlist SET
  confirmation = 'sending', claim = ?, attempts = attempts + 1, due_at = ? + 120
  WHERE rowid = (SELECT rowid FROM waitlist
    WHERE due_at <= ? AND attempts < 3 ORDER BY due_at, rowid LIMIT 1)
  RETURNING attempts`;

export async function expireClaims(query: Query, now: number) {
  await query(
    `UPDATE waitlist SET confirmation = 'failed', due_at = NULL, claim = NULL, attempts = 0
     WHERE rowid IN (SELECT rowid FROM waitlist WHERE due_at <= ? AND attempts = 3 LIMIT 10)`,
    now,
  );
}

export async function claimReceipt(query: Query, now: number) {
  const { token, hash } = await createLink();
  const [row] = await query(CLAIM, hash, now, now);
  if (!row) return;
  if (typeof row.attempts !== "number") throw new Error("Invalid receipt claim");
  // Recheck ownership immediately before delivery. Deletion cancels the claim and all links.
  const [member] = await query(
    `INSERT INTO waitlist_links (digest, email)
     SELECT claim, email FROM waitlist WHERE claim = ? RETURNING email`,
    hash,
  );
  if (!member || typeof member.email !== "string") return;
  return { token, hash, to: member.email, attempts: row.attempts };
}

type Claim = NonNullable<Awaited<ReturnType<typeof claimReceipt>>>;
export type Outcome = "sent" | "retry" | "failed";

export async function finishReceipt(query: Query, claim: Claim, outcome: Outcome, now: number) {
  // Never acknowledge a replacement claim or a new registration for the same address.
  if (outcome === "retry" && claim.attempts < 3) {
    await query(
      "UPDATE waitlist SET confirmation = 'queued', due_at = ?, claim = NULL WHERE claim = ?",
      now + (claim.attempts === 1 ? 60 : 300),
      claim.hash,
    );
    return;
  }
  await query(
    `UPDATE waitlist SET confirmation = ?, attempts = 0, due_at = NULL, claim = NULL,
     sent_at = CASE WHEN ? = 'sent' THEN ? END WHERE claim = ?`,
    outcome === "sent" ? "sent" : "failed",
    outcome,
    now,
    claim.hash,
  );
}
