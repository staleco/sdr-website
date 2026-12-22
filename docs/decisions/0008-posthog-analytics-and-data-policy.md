# 0008: Use PostHog for Opt-In Product Analytics and Experiments

- **Status:** Superseded by [0009](0009-waitlist-analytics.md) for marketing timing and waitlist events
- **Date:** 2026-12-21

## Context

SDR needs to know whether developers discover the product, complete setup and return to use it.
The [dashboard usage proposal](0006-accounts-dashboard-scope-and-modules.md) answers a different
question: how many requests has an account made, and how much quota remains? Browser events can
be declined, blocked or duplicated. They cannot establish successful CLI, MCP or HTTP use.

The [four apps](0007-split-accounts-dashboard-and-admin-apps.md) also handle different risks.
Measuring a documentation link should not expose a sign-in redirect, a one-time key or an
administrator's actions.

## Decision

Start with PostHog for consented product analytics, interface flags and controlled experiments.
Keep the measurement definitions portable so SDR can add a warehouse later without collecting
extra fields today.

1. **Keep service facts in SDR.** The backend owns usage, quotas and successful reference
   requests. Derive weekly active developers from approved backend aggregates. Keep account-level
   usage and operational logs out of PostHog.
2. **Limit collection by app.** After public launch, allow explicit events on selected marketing
   pages. Admit selected dashboard interactions through the authenticated same-origin BFF.
   Exclude authentication, signup, waitlist forms, secret handling and internal administration.
   Never link marketing sessions to accounts.
3. **Default to no collection.** Require opt-in before optional requests, including experiment
   assignment and exposure reporting. Use a local default variant when consent is missing or the
   provider is unavailable. Flags cannot grant access or change limits.
4. **Own the event contract.** Define each event's purpose, trigger, allowed values and version in
   the [data platform guide](../architecture/data-platform.md). Map to vendor fields only at the
   sending boundary. Reject unexpected data and disable automatic capture and session replay.

Evaluate PostHog Cloud EU before activation. Verify the region, network metadata, transfers,
retention, deletion and access controls against the actual configuration. Prefer direct opt-in
delivery for the static marketing site if it meets those requirements. A first-party proxy would
add another place where requests could be logged; review it separately rather than
adding a marketing BFF or bypassing a visitor's choice.

## Alternatives Considered

- **Backend aggregates only:** fewer data flows and enough for usage reporting, but they cannot
  explain where developers abandon setup or which onboarding variant helped.
- **Use PostHog for all reporting:** simpler dashboards, but consent bias would distort usage
  totals and sending service records would expose unnecessary account activity.
- **Build a warehouse now:** flexible reporting at the cost of another copy to secure, expire
  and delete before a reporting need justifies it.

## Consequences

### Positive

- Analytics outages and opt-outs leave account access, key management and quotas intact.
- Versioned metrics and bounded events can move to another destination without changing what
  developers disclose.

### Trade-offs & Risks

- Marketing and dashboard funnels cover separate opted-in populations. SDR cannot attribute a
  particular developer's first request to a marketing visit.
- Dashboard measurement needs server-side consent enforcement and an explicit, reviewed BFF
  contract. Backend activity aggregates require coordination with the separate SDR repository.
- Revisit a warehouse only when a recurring report cannot be served by existing aggregates or
  measured reporting cost or latency warrants it. Require a new decision before exporting data.

## References

- [Data platform and policy](../architecture/data-platform.md)
- [BFF and Service Binding decision](0002-thin-bff-worker-and-service-binding.md)
- [Feature matrix](../FEATURES.md) and [roadmap](../roadmap.md)
