# 0012: Require email confirmation before joining the waitlist

- **Status:** Superseded in part by [0013](0013-public-waitlist-administration.md) for invitations to join
- **Date:** 2026-12-22

## Context

The [original signup flow](0011-waitlist-email-and-retention.md) registered an address
before sending a receipt. Turnstile limits abuse but cannot tell whether the visitor controls
the mailbox. Someone else can submit the address, and mail scanners can open links automatically.

## Decision

For new signups, supersede the immediate membership and reply-based assistance described in
[ADR-0011](0011-waitlist-email-and-retention.md). Track implementation in the
[roadmap](../roadmap.md#waitlist-intake-v01-in-progress). Preserve existing registrations,
invitation status and unsubscribe links without sending retroactive verification emails.

### Confirmation and expiry

1. After server-side Turnstile verification, the [waitlist module](../../apps/email/src/waitlist) stores an unconfirmed request
   separately from members. `apps/marketing` prompts the visitor to check their inbox.
   Use the same acknowledgement for new, pending and confirmed addresses.
2. A verification link **expires 24 hours after the Worker issues it**. For example, a link
   issued Monday at 09:00 UTC expires Tuesday at 09:00 UTC. Reject it at or after that instant,
   even if cleanup has not run. Opening the email or retrying delivery never restarts the clock.
3. Use a random, single-use verification token distinct from the unsubscribe token. Store
   only its digest. The static page clears the URL fragment and waits for the visitor to
   choose **Confirm my email**. Opening the link alone never changes membership.
4. On an explicit same-origin POST, atomically validate and consume the current token,
   register the member and queue the welcome receipt. Concurrent or repeated confirmations
   must not create another membership, receipt or completion event. Only a successful new
   registration qualifies for [consented analytics](0009-waitlist-analytics.md).

### Resends and retention

- Allow a resend **60 seconds** after the last accepted request, up to **five resends per
  email address in a rolling 24-hour window**. The initial request is separate. Apply the
  same limits to repeat signups for a pending address. Keep the existing abuse checks.
- A newly issued verification link invalidates earlier verification links for that request.
  A blocked request leaves the current link intact. Automatic delivery retries do not count
  as user-requested resends or extend the original deadline.
- Delete unconfirmed requests, verification digests and queued work **seven days after the
  last accepted signup or resend**. Delivery attempts, link visits and rejected requests
  do not extend retention. An expired link cannot be used during this cleanup window.
- Unconfirmed addresses are ineligible for invitations. Confirmed members stay on the list
  until removal, account registration completion or waitlist closure. The 24-hour limit does
  not apply to [unsubscribe links](../architecture/overview.md#waitlist-receipts-and-removal).

### Contact addresses

| Address | Purpose |
| --- | --- |
| `support@sdr.staleco.com` | Technical errors, verification problems and unsubscribe assistance. |
| `hello@sdr.staleco.com` | General enquiries. |
| `no-reply@sdr.staleco.com` | Automated verification and welcome emails only. Omit `Reply-To` and include the no-reply notice. |

Direct people who cannot use a link to support. Never ask them to forward a private link or
token. Verify mailbox access before acting on a manual removal request.

## Alternatives Considered

- **Immediate registration:** simpler, but lets a visitor enroll someone else.
- **Confirm on opening the link:** one less step, but a mail scanner could enroll a recipient.
- **Shorter or indefinite validity:** short windows penalize delayed delivery and people who
  check mail once a day. Indefinite links leave old messages usable long after signup.

## Consequences

### Positive

Visitors can request a fresh link after expiry without contacting support. Pending requests
cannot inflate membership totals.

### Trade-offs & Risks

Delivery delays reduce the time left to confirm. A resend can invalidate an email still in
transit, so direct visitors to the newest link. The Worker must enforce expiry independently
of scheduled cleanup, and the support mailbox needs a monitored owner before public use.

## References

- [Current receipt and removal contract](../architecture/overview.md#waitlist-receipts-and-removal)
- [Public activation prerequisites](../setup/deployment.md#public-activation-prerequisites)
