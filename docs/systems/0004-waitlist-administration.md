# SDR-0004: Review and change a waitlist entry

- **Status:** Implemented
- **Last reviewed:** 2026-12-23
- **Decision:** [ADR-0013: Public waitlist administration](../decisions/0013-public-waitlist-administration.md)

## Problem and workload

An administrator searches pending requests and members, then acts on one entry. An
address can be confirmed, removed or registered again between reading and clicking.
The selected registration must still be the target. Searches return at most 20 rows;
rare substring matches can require inspecting the entire remaining list. Actual peak
search traffic is unknown.

## Constraints and assumptions

Every [management POST](../architecture/bff-api.md#waitlist-management) requires a
verified admin, matching origin, no query string and at most 1,024 bytes of uncompressed
JSON. Search accepts up to 254 printable non-space ASCII characters. The Admin client
allows eight seconds; the BFF allows six seconds for body reading and dispatch after
authorization. A timeout cannot roll back an issued command.

## Design and execution flow

1. The [Admin screen](../../apps/admin/src/waitlist/Waitlist.tsx) submits filters in
   the body, starting at `after: 0`. The [BFF](../../apps/admin/src/worker/waitlist.ts)
   derives the action from the route and the change actor from the session. It calls
   `WAITLIST_ADMIN` on the Email Worker's [private entrypoint](../../apps/email/src/index.ts).
2. The [review query](../../apps/email/src/waitlist/review.ts) joins each review ID to
   its pending request or member. It filters by ID, status, invitation and literal
   case-insensitive email substring. One statement reads global totals and up to 21
   matches in ascending ID order. The extra match sets `hasMore`, even though the
   client advances from the **last returned** ID. Totals survive an empty page.
3. The browser retains previous cursors for Back. Each page is a fresh snapshot.
   Confirmation and re-registration allocate new IDs. A person can therefore reappear
   later in a traversal, but an obsolete removal cannot delete their replacement.
4. A change inserts a transient [command](../../apps/email/migrations/0004_waitlist_review.sql).
   The statement resolves the target and checks limits. Triggers apply an accepted
   change and record actor, action, target ID and time together, then discard command
   input. Failed auditing rolls back the change. Audit rows become eligible for cleanup
   after 30 days.
5. Add and invite queue different verification templates. Neither grants membership.
   Resend preserves the admin template and cannot replace a public signup. Removal
   deletes the current target and dependent work. A successful response confirms the
   write, not delivery. The UI refreshes after changes unless access was denied.

## Data structures, algorithms, and alternatives

Let `n` be review rows, `k` candidates visited after the cursor, `d` candidates that
must be visited to skip earlier matching pages, and `p` pages traversed. Compare
candidate visits with ordered ID access and bounded field lengths. These counts exclude
join lookups and the two global counts, which can require additional database work.

| Approach | Operation | Time | Extra space | Assumptions |
| --- | --- | --- | --- | --- |
| ID cursor (chosen) | Select next page | O(k) visits after seek, O(n) worst case | O(p) browser cursor history | Ordered range; previous page IDs retained for Back. |
| Offset | Select next page | O(d + k) visits, O(n) worst case | O(1) browser offset | Same filters; earlier matches must be skipped again. |

An ID cursor avoids offset drift when an earlier row disappears. It cannot accelerate
an arbitrary substring search. The page size bounds transferred rows, not D1 reads.

## Failure modes

| Detection | Caller sees | Recovery |
| --- | --- | --- |
| Missing session, denied actor or wrong origin | `401` or `403` | Sign in on the correct Admin origin with an allowed account. |
| Duplicate address, stale ID or ineligible resend | `409` | Refresh before selecting a target again. |
| Ten successful changes per actor in a rolling minute, or shared address limit reached | `429` | Wait for the applicable window; see [resend rules](0002-waitlist-and-transactional-email.md). |
| Malformed reply, unavailable binding or timeout | `502` or `503`, or browser cancellation | Refresh before retrying. During dispatch pauses search and removal still work. |

## Evidence and validation

- **Correctness:** [BFF tests](../../apps/admin/src/worker/waitlist.test.ts) cover
  forged commands and sanitized failures. [Review tests](../../apps/email/src/waitlist/review.test.ts)
  cover literal filters, pagination, stale IDs, concurrent limits and audit rollback.
- **Performance:** Candidate counts are derived. Compare cursor and offset queries on
  identical synthetic data at shallow and deep pages. Record rows read and p95 latency
  for broad, rare and absent matches, with and without global counts.
- **Revisit when:** Selective searches approach the dispatch deadline or counts
  dominate reads. Measure those costs separately before changing indexes or totals.

## Related records

- [BFF authorization](0001-api-client-and-bff-flow.md), [dispatch](0003-transactional-email-dispatch.md), and [shared request schemas](../../packages/api-client/src/waitlist.ts)
- [Local admin socket](../setup/deployment.md#local-waitlist-administration) and [Admin UI tests](../../apps/admin/src/waitlist/Waitlist.test.tsx)

[System index](README.md#system-index)
