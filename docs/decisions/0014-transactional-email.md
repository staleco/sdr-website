# 0014: Share transactional email delivery while isolating waitlist state

- **Status:** Accepted
- **Date:** 2026-12-22

## Context

The [waitlist Worker](0010-waitlist-intake.md) handled all transactional email. Account
creation receipts will need the same branding and sender after the waitlist closes.
Waitlist confirmation, retention and unsubscribe rules apply only to waitlist messages.

## Decision

Rename the workspace to `apps/email` and the Workers to `sdr-email` and `sdr-email-staging`.
Share rendering, preview delivery, the restricted Cloudflare sender and per-attempt failures.
Keep the existing D1 databases, migrations, public routes and `WaitlistAdmin` RPC contract.
The waitlist module owns its outboxes and credentials.

Reserve a separate private, event-specific interface for a trusted account backend.
Before enabling it, validate the provisioning event, deduplicate retries durably and define
independent storage, dispatch controls and retention. Clerk owns identity verification.

## Alternatives considered

- A second Worker would isolate releases but duplicate sender setup and delivery controls.
- A general send endpoint would let callers supply content and recipients outside the
  intended transaction. Named operations let the Worker control the message.

## Consequences

One deployment updates the shared sender and waitlist code. Test both before rollout.
Closing the waitlist must retire only waitlist data and jobs, preserving the shared sender.
See [architecture](../architecture/overview.md#transactional-email) and
[deployment](../setup/deployment.md#waitlist-staging).
