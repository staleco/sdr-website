# 0010: Store Waitlist Registrations in a Dedicated Website Worker

- **Status:** Accepted
- **Date:** 2026-12-21

## Context

Visitors can request access before they have an account. A registration needs durable storage
even when analytics is off. The static marketing site has no server credentials, and the SDR API
serves authenticated developers. Neither needs access to the list.

## Decision

Extend [ADR-0007](0007-split-accounts-dashboard-and-admin-apps.md) with a fifth deployable
workspace, `apps/waitlist` (now [`apps/email`](0014-transactional-email.md)). A Hono Worker handles same-origin
`POST /waitlist/signup` and owns a dedicated Cloudflare D1 database. Marketing stays static.
There is no public lookup, Clerk account creation, SDR API call or PostHog identity link.

Persist only the email, first registration time and status. Use one parameterized insert with
a case-insensitive unique key. A successful insert or conflict confirms membership with the
same response. A retry cannot reset an invitation or change the original registration time.

Follow the [waitlist retention policy](../legal/waitlist/privacy-policy.md#how-long-we-keep-information):
remove entries when the person leaves, completes registration or the list closes. An invitation
alone does not complete registration. Intake implements writes only. Verify removal, retention
and backup handling before collecting real addresses.

## Alternatives Considered

- **Add a marketing BFF:** simplifies routing but gives the static site database privileges.
- **Use the SDR API or Clerk:** couples a public form to account infrastructure and its lifecycle.
- **Count analytics events:** excludes visitors who decline tracking and can count retries.

## Consequences

### Positive

- D1 provides an authoritative list independent of optional analytics and concurrent submissions.
- The Worker can reject invalid or excessive traffic before accessing D1.

### Trade-offs & Risks

- The separate Worker needs a route, database migrations and independent operational checks.
- Case-insensitive matching can merge rare mailboxes distinguished by local-part case.
- A completed submission can represent an existing entry. Only D1 can count unique registrations.
- Rate limits alone cannot verify a human submission or mailbox ownership. Intake is restricted
  to local development pending production abuse protection and operational readiness.

## References

- [Submission contract](../architecture/overview.md#waitlist-intake)
- [Analytics decision](0009-waitlist-analytics.md)
- [Local setup and activation gates](../setup/deployment.md#local-waitlist-intake)
