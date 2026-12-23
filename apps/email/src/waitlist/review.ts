import {
  type ReviewCommand,
  type WaitlistPage,
  type WaitlistSearch,
  isEntry,
  isReviewCommand,
  pageSize,
} from "@staleco/sdr-api-client/waitlist";
import type { Query } from "./registrations.ts";
import { normalizeEmail } from "./submission.ts";

// Global totals and the filtered page share a snapshot, including empty pages.
const SEARCH = `WITH entries AS (
  SELECT r.id, coalesce(r.member, r.request) AS email,
    coalesce(w.registered_at, datetime(p.requested_at / 1000, 'unixepoch')) AS date,
    CASE WHEN w.email IS NULL THEN 'pending' ELSE 'confirmed' END AS status,
    CASE WHEN w.status = 'invited' THEN 'legacy'
         WHEN w.accepted_invitation THEN 'accepted'
         WHEN p.message = 'invite' THEN p.delivery ELSE 'none' END AS invitation,
    p.message IN ('invite', 'add') AS resend
  FROM waitlist_review r
  LEFT JOIN waitlist w ON w.email = r.member
  LEFT JOIN waitlist_requests p ON p.email = r.request
), totals AS (
  SELECT (SELECT count(*) FROM waitlist) AS confirmed,
         (SELECT count(*) FROM waitlist_requests) AS pending
), page AS (
  SELECT * FROM entries WHERE id > ?1 AND (?2 = 'all' OR status = ?2)
    AND (?3 = 'all' OR invitation = ?3) AND instr(lower(email), lower(?4)) > 0
  ORDER BY id LIMIT ?5
)
SELECT * FROM totals LEFT JOIN page ON true ORDER BY id`;

async function search(query: Query, filter: WaitlistSearch): Promise<WaitlistPage> {
  const { after, status, invitation, search } = filter;
  const rows = await query(SEARCH, after, status, invitation, search, pageSize + 1);
  const { pending, confirmed } = rows[0] ?? {};
  if (typeof pending !== "number" || typeof confirmed !== "number") {
    throw new Error("Invalid waitlist counts");
  }
  const entries = [];
  for (const { id, email, date, status, invitation, resend } of rows.slice(0, pageSize)) {
    if (id === null) continue;
    const entry = { id, email, date, status, invitation, canResend: resend === 1 };
    if (!isEntry(entry)) throw new Error("Invalid waitlist entry");
    entries.push(entry);
  }
  return { totals: { pending, confirmed }, entries, hasMore: rows.length > pageSize };
}

// Resolve ids, check both limits and apply the command in one SQLite write.
// Never substitute an address supplied by a browser for an existing target.
const CHANGE = `INSERT INTO waitlist_commands (actor, action, email, target, issued_at, result)
  SELECT ?1, ?2, coalesce(r.member, r.request, ?3), ?4, ?5,
    CASE
      WHEN (SELECT count(*) FROM waitlist_admin_events
        WHERE actor = ?1 AND occurred_at > ?5 - 60000) >= 10 THEN 'limited'
      WHEN ?4 = 0 AND (EXISTS (SELECT 1 FROM waitlist WHERE email = ?3)
        OR EXISTS (SELECT 1 FROM waitlist_requests WHERE email = ?3)) THEN 'conflict'
      WHEN ?4 <> 0 AND r.id IS NULL THEN 'conflict'
      WHEN ?2 = 'resend' AND (p.message IS NULL OR p.message = 'signup') THEN 'conflict'
      WHEN ?2 = 'resend' AND (p.requested_at > ?5 - 60000 OR
        (SELECT count(*) FROM waitlist_resends WHERE email = r.request
          AND requested_at > ?5 - 86400000) >= 5) THEN 'limited'
      ELSE 'ok' END
  FROM (SELECT 1) LEFT JOIN waitlist_review r ON r.id = ?4
    LEFT JOIN waitlist_requests p ON p.email = r.request
  RETURNING result`;

export async function reviewWaitlist(
  query: Query,
  input: unknown,
  now = Date.now(),
  canSend = true,
) {
  if (!isReviewCommand(input)) throw new Error("Invalid review command");
  if (input.action === "search") return search(query, input.filter);
  if (input.action !== "remove" && !canSend) throw new Error("Waitlist mail unavailable");
  return change(query, input, now);
}

async function change(
  query: Query,
  input: Exclude<ReviewCommand, { action: "search" }>,
  now: number,
) {
  const email = "email" in input ? normalizeEmail(input.email) : "";
  if (email === undefined) return "invalid";
  const id = "id" in input ? input.id : 0;
  const [row] = await query(CHANGE, input.actor, input.action, email, id, now);
  const result = row?.result;
  if (result === "conflict" || result === "limited" || result === "ok") return result;
  throw new Error("Invalid waitlist result");
}
