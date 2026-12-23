# SDR-0002: Waitlist and transactional email

- **Status:** Current
- **Date:** 2026-12-23
- **Owners:** `apps/marketing`, `apps/email`, `apps/admin`
- **Related ADRs:** [Analytics](../decisions/0009-waitlist-analytics.md), [intake](../decisions/0010-waitlist-intake.md), [receipts and retention](../decisions/0011-waitlist-email-and-retention.md), [double opt-in](../decisions/0012-waitlist-email-verification.md), [administration](../decisions/0013-public-waitlist-administration.md), [transactional email](../decisions/0014-transactional-email.md)

## Summary

Anyone can request a place on the public waitlist. Only the recipient can confirm it.
The Email Worker records the request, sends a private link asynchronously and creates a
membership on explicit confirmation. An invitation changes the message, not the admission
rule. Joining never provisions an SDR account or grants early access.

Three results answer different questions:

| Result | What it establishes |
| --- | --- |
| Signup `200` with `accepted: true` | The request was handled. An existing member or a blocked resend gets the same answer. |
| Queue state `sent` | The provider accepted the message, or the local adapter created a preview. Inbox delivery is a separate check. |
| Verification `200` with `joined` | This confirmation created the membership and queued one welcome receipt. |

## Context & scope

Marketing stays a public static site independent of Clerk and the SDR backend. Its pages
and the Email API share an origin, so private actions need neither a cross-origin API nor
an account. Staging adds Cloudflare Access at the edge for testers. See the
[readiness checklist](../setup/waitlist-readiness.md) for what has been exercised live.

## Workload & constraints

Expect short signup bursts, repeated submissions, email scanners opening links and
occasional administrative searches. Traffic and sustained throughput are unmeasured.
The critical constraints are explicit consent, safe retries and bounded work:

- The [public handler](../../apps/email/src/waitlist/app.ts) reads at most 4,096 bytes of
  uncompressed JSON and sets a six-second deadline. The browser allows eight seconds for
  the POST after the challenge. A write in progress can outlive a timeout.
- The three public POSTs share a limit of ten attempts per key per 60 seconds per
  Cloudflare location. This is not a global quota. An address has its own resend budget.
- The [mail processor](../../apps/email/src/waitlist/mail.ts) alternates between verification
  and welcome work, with ten messages **total** per scheduled run. A one-minute schedule
  does not guarantee delivery within a minute.

## Components

| Component | Responsibility |
| --- | --- |
| [Marketing](../../apps/marketing/src/lib/waitlist.ts) | Run the challenge on demand, send relative same-origin POSTs and present explicit confirmation and removal actions. |
| [Email Worker](../../apps/email/src/index.ts) | Own waitlist D1, public requests, private review RPC, scheduled delivery and cleanup. |
| [Shared email layer](../../apps/email/src/email) | Render HTML and plain text, include inline artwork, restrict the sender and bound a delivery attempt. Callers cannot supply arbitrary mail. |
| [Admin](../../apps/admin/src/waitlist/Waitlist.tsx) | Browse, search, filter and manage entries via the authenticated Admin BFF and `WAITLIST_ADMIN` binding. |
| [Node adapter](../../apps/email/scripts/local-server.ts) | Run the same handlers and migrations with SQLite, loopback admission, an in-memory limiter, local previews and a private review socket. |

## Data flow

### Request, confirm and leave

```mermaid
sequenceDiagram
    participant B as Browser
    participant W as Email Worker
    participant T as Turnstile
    participant D as Waitlist D1
    participant M as Mail provider
    B->>T: Complete widget challenge
    T-->>B: Short-lived response
    B->>W: POST /waitlist/signup
    W->>T: Siteverify after origin, limit and input checks
    T-->>W: Success, hostname and action
    W->>D: Conditionally queue verification
    W-->>B: 200 accepted
    opt New or accepted replacement request
        W->>D: Scheduled claim and store verification digest
        W->>M: Send verification link
    end
    Note over B: Open /verify, clear fragment, wait for click
    B->>W: POST /waitlist/verify
    W->>D: Consume valid request, insert member and queue receipt
    W-->>B: 200 joined on first confirmation
    W->>D: Scheduled claim and store removal digest
    W->>M: Send welcome with unsubscribe link
    Note over B: Open /unsubscribe, clear fragment, wait for click
    B->>W: POST /waitlist/unsubscribe
    W->>D: Delete matching member and dependent records
    W-->>B: 204 even for an unknown well-formed link
```

1. The Worker checks the exact origin, rate limit and input. Only a successful
   [Siteverify verdict](../../apps/email/src/waitlist/turnstile.ts) for the configured
   host and `waitlist_signup` action reaches the public signup write.
2. A new request or accepted resend starts a 24-hour window. Resends require 60 seconds
   between issuances and allow five replacements per rolling 24 hours, excluding the
   first request. An accepted replacement invalidates the previous link immediately.
   A blocked replacement preserves it.
3. The [link pages](../../apps/marketing/src/lib/use-waitlist-link.ts) clear the URL
   fragment and keep the token in memory. Opening either page alone changes nothing.
   The verification deadline is exclusive: at exactly 24 hours the link has expired.
4. [Confirmation](../../apps/email/src/waitlist/verification.ts) uses one conditional
   insert and triggers. Concurrent confirmations cannot create a second membership or
   queue another welcome. A replay before the original deadline can report
   `already_confirmed`. An expired pending link reports `expired`; replaced or unknown
   links report `invalid`.
5. [Removal](../../apps/email/src/waitlist/unsubscribe.ts) cancels stored work and
   invalidates all associated links. Unsubscribe links have no age limit. A message
   already in flight may arrive after removal.

### Privileged administration

```mermaid
sequenceDiagram
    participant A as Admin browser
    participant B as Admin BFF
    participant E as WaitlistAdmin RPC
    participant D as Waitlist D1
    A->>B: Same-origin management POST
    B->>B: Verify Clerk session, allowlist, origin and input
    B->>E: WAITLIST_ADMIN with server-derived actor
    alt Search
        E->>D: Filter by cursor, status, invitation and search
        D-->>E: Page plus global totals
    else Change
        E->>D: Check limits, apply command and audit a successful write
        D-->>E: Outcome
    end
    E-->>B: Typed result
    B-->>A: No-store response
```

**Add address** queues verification. **Invite to waitlist** queues a branded invitation.
Both enter the same pending state as public signup. Admin resend preserves the template
and applies only to admin-initiated pending requests. An accepted public resubmission
switches the template to public verification. Only confirming an invitation records
invitation acceptance.

Admin changes allow ten successful writes per verified actor per rolling minute, in
addition to the address resend limits. Confirmation or re-registration gives the entry
a new ID, so a stale removal cannot target a later registration.

## Contracts and storage

See the [public API](../architecture/overview.md#waitlist-intake) and
[Admin BFF contract](../architecture/bff-api.md#waitlist-management) for payloads,
status codes and recovery. The Email workspace rename preserved the database identities,
routes and migration history. Existing members do not get retrospective mail.

| Migration | State and invariant |
| --- | --- |
| [0001](../../apps/email/migrations/0001_waitlist.sql) | `waitlist` contains members. Email is a case-insensitive primary key. Its historical `status` is invitation state, not an indication that verification is pending. |
| [0002](../../apps/email/migrations/0002_waitlist_email.sql) | `waitlist.confirmation` tracks welcome delivery. `waitlist_links` retains each issued unsubscribe digest until deletion, even if a send timed out. Receipt queue times use Unix seconds. |
| [0003](../../apps/email/migrations/0003_waitlist_verification.sql) | `waitlist_requests` owns pending work, `waitlist_resends` records accepted replacements and `waitlist_verified` recognizes consumed links. Triggers record resends and consume requests. These times use milliseconds. |
| [0004](../../apps/email/migrations/0004_waitlist_review.sql) | `waitlist_review` maps non-reusable IDs to an entry. Triggers apply and clear transient `waitlist_commands` and record successful changes in `waitlist_admin_events`. |

## Design justification & alternatives

- **Separate pending requests from members.** A single list with a verification flag
  would make every reader responsible for excluding unconfirmed addresses. Separate
  tables make membership unambiguous at the cost of a joined admin view and triggers.
- **Queue work in the same database as the state change.** A synchronous send adds
  provider latency to signup. A separate queue would require coordinating two writes.
  The embedded queues make scheduling atomic with the state change, at the cost of
  polling and delivery delay. Provider acceptance and the database acknowledgement
  cannot be atomic; duplicate deliveries remain possible.
- **Share delivery, isolate authority.** A generic mail endpoint would let callers
  choose content and recipients. Named operations let the Email Worker control the
  templates and sender while each domain owns its credentials and retention.

## Performance evidence

The [schema checks](../setup/deployment-cloudflare.md#verify-the-schema) established the
staging tables, indexes and triggers, not a latency or throughput benchmark. With *n*
rows, indexed email and digest lookups typically take logarithmic B-tree traversal.
Partial `due_at` indexes exclude completed work. A claim returns one row, but may scan
multiple due candidates to find an eligible one.

[Admin search](../../apps/email/src/waitlist/review.ts) requests 21 matches, returns at most
20 and uses the extra match for `hasMore`. The cursor avoids walking an offset, but
case-insensitive substring filtering can examine every remaining entry. Global totals
are computed in the same statement. Measure rows read, page latency, oldest due work
and scheduled failures with synthetic workloads before adding search indexes or
separating queue processing.

## Failure modes

| Failure | Behavior |
| --- | --- |
| Challenge rejected or Siteverify unavailable | `403` or `503` before the signup write. See [troubleshooting](../setup/waitlist-troubleshooting.md). |
| Lost response after a write | Retry with a fresh challenge for signup. Reconfirming the same link cannot queue a second welcome. Refresh admin state before retrying a change. |
| Abandoned claim or transient mail failure | A two-minute claim protects each attempt. Delivery waits up to ten seconds. Retry after one then five minutes, up to three attempts. Suppression or validation failure stops immediately. |
| Verification mail retried | A new digest replaces the old one without extending expiry or using a resend. Stale acknowledgements cannot finish a newer claim. |
| Dispatch paused | Block new mail requests, but retain confirmation, removal, admin search and cleanup. A confirmation can queue a welcome for later. |

## Security considerations

- [Link generation](../../apps/email/src/waitlist/links.ts) uses 32 random bytes per
  credential. D1 stores SHA-256 digests. Keep addresses, form contents, tokens, raw IPs,
  private links and authentication activity out of application logs and analytics.
- Scheduled cleanup removes up to 100 rows per category per run: pending requests seven
  days after the last accepted issuance, replay markers at expiry and admin audit records
  after 30 days. Audit records contain actor, action, target ID and time only.
- Analytics consent is independent of signup, verification and removal. Only `joined`
  qualifies for a consented `waitlist_registration_completed` event under
  [schema 3 and consent policy 2](../architecture/data-platform.md#initial-event-contract).

## Open questions and planned evolution

Confirmed membership lasts until removal, verified account completion or list closure.
Connecting account completion to removal is pending. The type-only
[account notification contract](../../apps/email/src/account-notifications.ts) reserves
`accountCreated({ eventId, verifiedEmail })` for a trusted backend after provisioning.
It needs durable deduplication and separate storage, dispatch controls and retention.
Clerk sign-in and waitlist confirmation are not provisioning events.

## References

- [Local development](../setup/deployment.md#local-waitlist-intake) and [private admin socket](../setup/deployment.md#local-waitlist-administration)
- [Verification tests](../../apps/email/src/waitlist/verification.test.ts), [mail tests](../../apps/email/src/waitlist/mail.test.ts) and [admin tests](../../apps/email/src/waitlist/review.test.ts)
- [Staging and production readiness](../setup/waitlist-readiness.md) and [roadmap](../roadmap.md)
