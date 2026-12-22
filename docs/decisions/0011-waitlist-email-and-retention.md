# 0011: Queue waitlist receipts and remove registrations by private link

- **Status:** Superseded in part by [0012](0012-waitlist-email-verification.md)
- **Date:** 2026-12-21

## Context

[ADR-0010](0010-waitlist-intake.md) made a saved registration authoritative. A visitor needs
a receipt and a way to leave without an account. Mail outages must not invalidate a signup,
and repeated attempts must not let a caller send repeated messages to an address.

## Decision

Supersede the three-field storage and write-only restrictions in ADR-0010. The website Worker
keeps delivery state on the registration itself. One insert registers the visitor and queues
the receipt. Conflicts do neither. Existing rows receive no retrospective mail.

Process the queue in small scheduled batches through Cloudflare Email Sending. The Node adapter
writes private local previews instead. Use the same HTML and plain-text receipt with a random
256-bit unsubscribe token for each delivery attempt. The database stores SHA-256 digests,
never the raw tokens or message bodies. Keep earlier links valid across ambiguous retries.

The static marketing page clears the URL fragment and requires confirmation. A same-origin
POST deletes the matching registration, pending work and links together. Trusted account
completion and list closure operations use the same deletion semantics. No public email lookup,
account creation, tracking pixel or analytics event accompanies delivery or removal.

## Alternatives Considered

- **Send during signup:** couples registration latency to delivery and leaves a crash window
  between the database write and sending.
- **Double opt-in:** verifies mailbox ownership but changes when membership starts. This
  receipt confirms only the saved registration.
- **Remove on GET:** lets link previews and mail security scanners unsubscribe visitors.

## Consequences

### Positive

- The database owns retry state without a second queue service or plaintext token store.
- A previous link cannot remove a later registration for the same address.

### Trade-offs & Risks

- A send accepted before a timeout or crash can arrive twice. Mail already handed off cannot
  be recalled. Provider acceptance does not establish inbox delivery.
- Anyone with the link can remove that entry. Keep links private and monitor replies for
  people without a usable link. Removal does not block future signups.
- A verified sender, monitored mailbox, schedule, backup controls and live acceptance checks
  are prerequisites for public use.

## References

- [Receipt and removal contract](../architecture/overview.md#waitlist-receipts-and-removal)
- [Deployment and activation gates](../setup/deployment.md#public-activation-prerequisites)
- [Retention policy](../legal/waitlist/privacy-policy.md#how-long-we-keep-information)
