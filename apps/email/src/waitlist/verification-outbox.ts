import type { Outcome } from "../email/delivery/send.ts";
import { createLink } from "./links.ts";
import type { Query } from "./registrations.ts";

// The digest also identifies the lease. A retry rotates the link, never the deadline.
const CLAIM = `UPDATE waitlist_requests SET
  delivery = 'sending', digest = ?1, attempts = attempts + 1, due_at = ?2 + 120000
  WHERE rowid = (SELECT rowid FROM waitlist_requests
    WHERE due_at <= ?2 AND expires_at > ?2 AND attempts < 3 ORDER BY due_at, rowid LIMIT 1)
  RETURNING email, attempts, expires_at, message`;

export async function expireVerifications(query: Query, now: number) {
  await query(
    `UPDATE waitlist_requests SET delivery = 'failed', due_at = NULL
     WHERE rowid IN (SELECT rowid FROM waitlist_requests
       WHERE due_at <= ?1 AND (expires_at <= ?1 OR attempts = 3) LIMIT 100)`,
    now,
  );
}

export async function claimVerification(query: Query, clock: () => number) {
  const { token, hash } = await createLink();
  const [row] = await query(CLAIM, hash, clock());
  if (!row) return;
  const { email, attempts, expires_at: expiresAt, message } = row;
  if (typeof email !== "string" || typeof attempts !== "number" || typeof expiresAt !== "number") {
    throw new Error("Invalid verification claim");
  }
  if (clock() >= expiresAt) return;
  if (message !== "signup" && message !== "add" && message !== "invite") {
    throw new Error("Invalid verification message");
  }
  return { token, hash, to: email, attempts, expiresAt, message } as const;
}

type Claim = NonNullable<Awaited<ReturnType<typeof claimVerification>>>;

export async function finishVerification(
  query: Query,
  claim: Claim,
  outcome: Outcome,
  now: number,
) {
  const next = now + (claim.attempts === 1 ? 60_000 : 300_000);
  if (outcome === "retry" && claim.attempts < 3 && next < claim.expiresAt) {
    await query(
      `UPDATE waitlist_requests SET delivery = 'queued', due_at = ?
       WHERE digest = ? AND delivery = 'sending'`,
      next,
      claim.hash,
    );
    return;
  }
  await query(
    `UPDATE waitlist_requests SET delivery = ?, due_at = NULL
     WHERE digest = ? AND delivery = 'sending'`,
    outcome === "sent" ? "sent" : "failed",
    claim.hash,
  );
}
