import { linkDigest } from "./links.ts";
import type { Query } from "./registrations.ts";

const DAY = 86_400_000;

// The deadline belongs to this issuance, not the time a provider accepts the message.
// The resend trigger records only successful updates; a blocked request changes nothing.
const REQUEST = `INSERT INTO waitlist_requests (email, requested_at, expires_at, due_at)
  SELECT ?1, ?2, ?2 + ?3, ?2 WHERE NOT EXISTS (SELECT 1 FROM waitlist WHERE email = ?1)
  ON CONFLICT(email) DO UPDATE SET
    requested_at = excluded.requested_at, expires_at = excluded.expires_at,
    due_at = excluded.due_at, delivery = 'queued', attempts = 0, digest = NULL, message = 'signup'
  WHERE waitlist_requests.requested_at <= ?2 - 60000
    AND (SELECT count(*) FROM waitlist_resends
         WHERE email = ?1 AND requested_at > ?2 - ?3) < 5`;

export async function requestVerification(query: Query, email: string, now = Date.now()) {
  await query(REQUEST, email, now, DAY);
}

// The insert trigger consumes the pending row and records a short-lived replay marker.
// Only the winning statement returns a row, even with simultaneous confirmations.
const JOIN = `INSERT INTO waitlist (email, confirmation, due_at, accepted_invitation)
  SELECT email, 'queued', CAST(?2 / 1000 AS INTEGER), message = 'invite' FROM waitlist_requests
  WHERE digest = ?1 AND expires_at > ?2
  ON CONFLICT(email) DO NOTHING RETURNING 1 AS joined`;

export async function confirmEmail(
  query: Query,
  value: unknown,
  signal: AbortSignal,
  clock = Date.now,
) {
  const hash = await linkDigest(value);
  if (!hash || signal.aborted) return;
  const now = clock();
  const [joined] = await query(JOIN, hash, now);
  if (joined) return "joined";
  if (signal.aborted) return;
  const [link] = await query(
    `SELECT 'expired' AS status FROM waitlist_requests WHERE digest = ?1 AND expires_at <= ?2
     UNION ALL
     SELECT 'already_confirmed' FROM waitlist_verified WHERE digest = ?1 AND expires_at > ?2`,
    hash,
    now,
  );
  if (link?.status === "already_confirmed" || link?.status === "expired") return link.status;
  return "invalid";
}

export async function cleanVerification(query: Query, now: number) {
  await query(
    `DELETE FROM waitlist_admin_events WHERE rowid IN
     (SELECT rowid FROM waitlist_admin_events WHERE occurred_at <= ? ORDER BY occurred_at LIMIT 100)`,
    now - 30 * DAY,
  );
  await query(
    `DELETE FROM waitlist_requests WHERE rowid IN
     (SELECT rowid FROM waitlist_requests WHERE requested_at <= ? ORDER BY requested_at LIMIT 100)`,
    now - 7 * DAY,
  );
  await query(
    `DELETE FROM waitlist_verified WHERE rowid IN
     (SELECT rowid FROM waitlist_verified WHERE expires_at <= ? ORDER BY expires_at LIMIT 100)`,
    now,
  );
}
