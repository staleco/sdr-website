# SDR-0003: Dispatch queued waitlist email

- **Status:** Implemented
- **Last reviewed:** 2026-12-23
- **Decision:** [ADR-0014: Transactional email](../decisions/0014-transactional-email.md)

## Problem and workload

Signup queues verification; confirmation queues a welcome with a removal link. A burst
of new requests must leave room for welcomes, and a slow provider must not hold open
the signup request. The [scheduled Worker](../../apps/email/src/index.ts) processes
zero to ten messages per invocation across both queues. Provider waits can dominate
elapsed time. Arrival rates and peak backlog are unmeasured.

## Constraints and assumptions

- The [minute schedule](../../apps/email/wrangler.jsonc) is a trigger, not a delivery
  deadline. Ten sequential ten-second timeouts could consume 100 seconds of waiting
  alone. Overlapping invocations must claim work independently.
- The queue state lives on the row that requested delivery. [Verification timestamps](../../apps/email/migrations/0003_waitlist_verification.sql)
  use Unix milliseconds; [welcome timestamps](../../apps/email/migrations/0002_waitlist_email.sql)
  use Unix seconds. Existing members receive no retroactive welcome.
- Database updates cannot commit atomically with provider acceptance. A `sent` state
  records a successful send call, not proof of inbox delivery.

## Design and execution flow

1. [Maintenance](../../apps/email/src/waitlist/production.ts) runs retention even when
   dispatch is paused. Each pass removes up to 100 rows **per category**: pending
   requests seven days after last issuance, replay markers at expiry, and admin events
   after 30 days. Missing delivery configuration with dispatch enabled fails the run
   after cleanup.
2. The [processor](../../apps/email/src/waitlist/mail.ts) expires exhausted or overdue
   work, then tries verification first. After a send attempt it moves that queue to
   the back and spends one slot. It drops an empty queue for the rest of the run.
   Two continuously eligible queues get five attempts each in a complete run.
3. Each queue selects by `due_at, rowid` and claims one eligible row with
   `UPDATE … RETURNING`. The claim increments attempts and sets a two-minute lease.
   A [verification claim](../../apps/email/src/waitlist/verification-outbox.ts)
   rotates the digest without extending expiry. A [welcome claim](../../apps/email/src/waitlist/outbox.ts)
   records each removal digest while the member still owns the claim.
4. The Worker renders the selected [template](../../apps/email/src/email/templates/waitlist)
   and awaits a [bounded delivery attempt](../../apps/email/src/email/delivery/send.ts).
   Completion matches the claim digest. A stale result cannot acknowledge a newer claim.

## Data structures, algorithms, and alternatives

Let `n` be rows in one queue's table and `k` the due index entries examined before
finding eligible work or exhausting the range. Compare candidate selection with fixed
size fields, excluding rendering, claim writes, storage-engine buffers and provider I/O.

| Approach | Operation | Time | Extra space | Assumptions |
| --- | --- | --- | --- | --- |
| Partial B-tree on non-null `due_at` (chosen) | Find next eligible row | O(log(n + 1) + k) index steps, O(n) worst case | O(1) Worker state | Ordered index walk; each candidate can also require a table lookup. |
| Stream an unordered table scan | Find next eligible row | O(n) worst case | O(1) running minimum | Compare every eligible `(due_at, rowid)` pair. |

The index costs storage and maintenance on reschedule but skips completed work. A
ten-attempt cap bounds sends, not rows examined. Keeping work in D1 avoids coordinating
the membership write with a separate queue; the price is polling delay.

## Failure modes

| Detection | Effect | Recovery |
| --- | --- | --- |
| Transient error or ten-second timeout | Delivery uncertain; duplicates possible | Retry after one then five minutes, at most three attempts. Verification retries must precede expiry. |
| Suppression or provider validation error | Delivery marked failed | Stop immediately; resolve the recipient or template problem before new work. |
| Worker exits with a claim | Row stays `sending` until due | Reclaim after the lease if eligible; otherwise expire it. |
| A delayed message arrives after retry or removal | Old verification link may fail | Use the latest verification. Issued removal links survive retries until membership ends. |

## Evidence and validation

- **Correctness:** [Verification tests](../../apps/email/src/waitlist/verification.test.ts)
  check shared capacity, rotation and expiry. [Mail tests](../../apps/email/src/waitlist/mail.test.ts)
  exercise overlapping drains, stale acknowledgements and removal. [Production adapter tests](../../apps/email/src/waitlist/production.test.ts)
  cover paused dispatch and cleanup.
- **Performance:** The wait budget and scan bounds are derived. Replay identical mixed
  queues against indexed and scan-based selection with a controlled sender. Compare
  rows read, oldest due age by queue and elapsed time at different failure rates.
- **Revisit when:** Due age grows across consecutive runs, verification expires in the
  queue, or slow sends routinely overlap the next invocation.

## Related records

- [Public waitlist](0002-waitlist-and-transactional-email.md), [admin invitations](0004-waitlist-administration.md), and [operating controls](../setup/deployment.md#waitlist-operating-controls)
- [Transactional email boundary](../architecture/overview.md#transactional-email): the
  [account notification interface](../../apps/email/src/account-notifications.ts) is type-only.
  Provisioning notifications still need independent deduplication, storage and retention.

[System index](README.md#system-index)
