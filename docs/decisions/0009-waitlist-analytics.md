# 0009: Allow Opt-In Marketing Analytics During the Waitlist

- **Status:** Accepted
- **Date:** 2026-12-21

## Context

The [original analytics decision](0008-posthog-analytics-and-data-policy.md) deferred marketing
events until public launch and excluded waitlist interactions. Registration totals alone cannot
show which campaigns generate interest or where visitors have trouble joining.

## Decision

Replace the launch restriction and blanket waitlist exclusion in decision 2 of ADR-0008.
Retain its other boundaries. Permit explicit, consented events on selected public marketing
pages during the waitlist, subject to the [activation checks](../architecture/data-platform.md#activation-and-future-expansion).
Deployment configuration and a visitor’s opt-in are both required.

The static marketing app sends [versioned events](../architecture/data-platform.md#initial-event-contract)
directly to PostHog. Allow only reviewed campaign codes and referring domains, broad device
categories, page views, navigation actions, waitlist intent and coarse registration outcomes.
Never capture form contents, identities, raw URLs or developer data. No autocapture, replay,
profiles, persistent visitor IDs or cross-app joins. Keep authentication and administration
outside analytics. This decision does not activate dashboard analytics, flags or experiments.

The waitlist service owns registrations. Only a confirmed save qualifies as completion.
The separate SDR backend owns authoritative usage, quotas and weekly active developer counts.

## Alternatives Considered

- **Keep the launch gate:** avoids an additional provider during the waitlist but loses early
  acquisition and usability evidence.
- **Use automatic browser instrumentation:** faster to extend, but risks sending form contents,
  link destinations and identifiers outside the reviewed event contract.

## Consequences

### Positive

- Marketing can compare discovery and registration outcomes within opted-in visits without an
  account graph, another Worker or a client SDK.

### Trade-offs & Risks

- Visits are not unique people. Consent bias, blocking, reloads and dropped requests affect rates.
- Direct requests expose network metadata to the provider. Verify processing, retention, IP
  handling and deletion before activation. A build-time switch requires a new build for rollback.

## References

- [Waitlist privacy policy](../legal/waitlist/privacy-policy.md) and [cookie policy](../legal/waitlist/cookie-policy.md)
- [Deployment settings](../setup/deployment.md#waitlist-analytics)
