# SDR-0002: Join and leave the public waitlist

- **Status:** Implemented
- **Last reviewed:** 2026-12-23
- **Decision:** [ADR-0012: Waitlist email verification](../decisions/0012-waitlist-email-verification.md)

## Problem and workload

A visitor submits one address. Only the recipient's explicit confirmation should create
membership, even if a mail scanner opens the link or two tabs submit it together.
Signup bursts and repeated submissions have no measured peak. The critical operation
is turning one eligible request into one member and one queued welcome.

| Result | What it establishes |
| --- | --- |
| Signup `200`, `accepted: true` | The request was handled. Existing members and blocked resends get the same answer. |
| Verification `200`, `status: "joined"` | This request created membership. It grants no SDR account or early access. |
| Unsubscribe `204` | Removal finished or the well-formed link matched nothing. |

## Constraints and assumptions

The static Marketing app calls the Email Worker on the same origin without Clerk.
The [public handler](../../apps/email/src/waitlist/app.ts) accepts at most 4,096 bytes of
uncompressed JSON without a query string. The [parser](../../apps/email/src/waitlist/submission.ts)
limits email to 254 characters and the challenge token to 2,048. The three POSTs share
[ten attempts per key per minute](../../apps/email/wrangler.jsonc) per Cloudflare location.
The Worker waits six seconds; the [browser](../../apps/marketing/src/lib/waitlist.ts)
allows eight seconds for the POST after the challenge. An issued write can outlive either.

## Design and execution flow

```mermaid
sequenceDiagram
    participant B as Marketing browser
    participant W as Email Worker
    participant D as Waitlist D1
    participant M as Mail provider
    B->>W: Submit signup and challenge
    W->>W: Validate input and verify challenge
    W->>D: Conditionally queue email verification
    W-->>B: Accepted, including duplicate or blocked resend
    opt New or replaced request
        W->>D: Scheduled claim and store verification digest
        W->>M: Send verification link
    end
    Note over B: Opening a link alone changes nothing
    B->>W: Explicit confirmation
    W->>D: Insert eligible member and consume request
    alt New member
        W-->>B: joined
        W->>D: Scheduled welcome claim and store removal digest
        W->>M: Send welcome with removal link
    else No insert
        W-->>B: already_confirmed, expired or invalid
    end
    B->>W: Explicit unsubscribe with well-formed token
    W->>D: Delete matching membership and dependent records
    W-->>B: 204 even if already removed
```

1. `POST /waitlist/signup` checks origin, intake and dispatch availability, rate limit,
   and input. [Siteverify](../../apps/email/src/waitlist/turnstile.ts) must confirm the
   configured hostname and `waitlist_signup` action before a write.
2. A [conditional upsert](../../apps/email/src/waitlist/verification.ts) skips existing
   members. New requests and accepted replacements start a 24-hour window. Replacements
   need 60 seconds between issuances and share a five-resend rolling 24-hour budget
   with Admin. A blocked resend leaves the existing link intact. A public replacement
   clears the digest and selects the public template, even after an invitation.
3. [Scheduled delivery](0003-transactional-email-dispatch.md) issues a private link.
   The [link pages](../../apps/marketing/src/lib/use-waitlist-link.ts) clear the URL
   fragment and keep its token in memory. Opening `/verify` or `/unsubscribe` alone
   makes no change. D1 stores [digests](../../apps/email/src/waitlist/links.ts), not raw links.
4. On a click, `POST /waitlist/verify` inserts from the pending row only if the digest
   matches and `expires_at` is strictly later than now. The insert queues a welcome.
   A trigger records a replay marker and deletes the request and resend history in
   the same statement. Only confirmation of an invitation records acceptance.
5. `POST /waitlist/unsubscribe` [deletes the matching member](../../apps/email/src/waitlist/unsubscribe.ts).
   Dependent links and queued work disappear. Removal links have no age limit. An
   in-flight message can still arrive, but an old link cannot remove a new registration.

## Data structures, algorithms, and alternatives

The [member table](../../apps/email/migrations/0001_waitlist.sql) and
[request table](../../apps/email/migrations/0003_waitlist_verification.sql) use
case-insensitive email keys. `waitlist.status` describes invitation history, not
pending verification. Let `n` be the total number of member and pending rows.
Assume bounded keys, B-tree indexes, and an indexed digest lookup. Space below is
Worker scratch space, excluding database pages and durable indexes.

| Approach | Operation | Time | Extra space | Assumptions |
| --- | --- | --- | --- | --- |
| Separate requests and members (chosen) | Confirm a digest | O(log(n + 1)) worst-case index work | O(1) | Fixed number of indexed writes and bounded resend history. |
| One table with a verified flag | Confirm a digest | O(log(n + 1)) worst-case index work | O(1) | Conditional update, indexed digest and equivalent replay tracking. |

Separate tables cost additional writes and a joined admin view. They keep unverified
addresses out of every membership read by construction. The unique member key and
conditional insert decide the winner without a browser-side lock.

## Failure modes

| Detection | Caller sees | Recovery |
| --- | --- | --- |
| Challenge rejected, throttled, or verification service unavailable | `403`, `429`, or `503` | Respect the cooldown and retry signup with a fresh challenge. |
| Response lost after a write | Unknown result | Retry confirmation. A consumed link can report `already_confirmed` before its original deadline without queuing a second welcome. |
| Pending deadline reached or link replaced | `expired` for a retained expired request, otherwise `invalid` for an unknown digest | Request a fresh link and use the newest message. |
| Dispatch paused | New signup unavailable | Existing confirmation and removal still work. Welcome delivery waits for dispatch to resume. |

## Evidence and validation

- **Correctness:** [Request tests](../../apps/email/src/waitlist/app.test.ts) check
  admission and bounded bodies. [Verification tests](../../apps/email/src/waitlist/verification.test.ts)
  exercise simultaneous confirmation, expiry, rollback, resend limits and re-registration.
  [Browser tests](../../apps/marketing/src/routes/verify.test.tsx) cover explicit action.
- **Performance:** [Staging readiness](../setup/waitlist-readiness.md) records operational
  checks. The index costs are derived. Replay identical synthetic signup and duplicate
  confirmation bursts against both schemas; compare rows written, p95 latency and
  the count of welcomes per member.
- **Revisit when:** Write contention approaches the request deadline or joined reads
  dominate the cost of maintaining separate pending state.

## Related records

- [Public contract](../architecture/overview.md#waitlist-intake), [local intake](../setup/deployment.md#local-waitlist-intake), [troubleshooting](../setup/waitlist-troubleshooting.md), and [operating controls](../setup/deployment.md#waitlist-operating-controls)
- [Waitlist administration](0004-waitlist-administration.md) and [consented analytics](0009-analytics-consent.md)
- [Retention policy](../decisions/0011-waitlist-email-and-retention.md): automatic removal on verified account completion still needs an upstream signal.

[System index](README.md#system-index)
