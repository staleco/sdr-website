# 0013: Keep public signup independent of optional admin invitations

- **Status:** Accepted
- **Date:** 2026-12-22

## Context

[ADR-0007](0007-split-accounts-dashboard-and-admin-apps.md) assumed invite-only operations.
[ADR-0012](0012-waitlist-email-verification.md) excluded unconfirmed addresses from invitations.
Stale Co. needs to invite people to join the list while keeping public signup open.

## Decision

Supersede those assumptions for waitlist registration. Anyone can sign up and confirm
without approval. Admins can add a pending address or invite someone to join. Both actions
send a verification link; neither grants access or creates an account. Only an explicit
confirmation creates a new member. Public signup retains Turnstile and its existing limits.

Keep management in `apps/admin`, protected by Clerk, the server allowlist and, in production,
Cloudflare Access. The BFF sends validated commands through a named private binding to the
website-owned waitlist service. Local Node uses an owner-only Unix socket. The service
audits successful changes for 30 days without retaining email addresses in the audit trail.

## Alternatives considered

- Mandatory selection prevents self-service signup. Immediate admin enrollment bypasses
  mailbox consent. Neither satisfies the public signup contract.
- Direct admin database access duplicates lifecycle logic. A public management endpoint
  adds a second internet-facing authorization boundary.

## Consequences

The existing verification queue handles invitations, retries, expiration and welcome mail.
Admins can see pending addresses as well as members, so the UI must isolate session data.
Email substring searches may scan the list even though each page is bounded. The private
binding and the local socket require independent verification.

## References

- [Administration and retention](../architecture/overview.md#waitlist-administration)
- [Management API](../architecture/bff-api.md#waitlist-management)
- [Local setup](../setup/deployment.md#local-waitlist-administration)
