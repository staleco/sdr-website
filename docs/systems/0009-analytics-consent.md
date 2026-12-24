# SDR-0009: Apply consent to Marketing analytics

- **Status:** Implemented
- **Last reviewed:** 2026-12-23
- **Decision:** [ADR-0009: Opt-in Marketing analytics during the waitlist](../decisions/0009-waitlist-analytics.md)

## Problem and workload

A visitor navigates the public site, follows a link or confirms a registration. For
each interaction, Marketing must decide whether it may send one optional event. A
visitor may withdraw permission in another tab between clicks. Delivery is the slow
operation; no registration or navigation waits for it. Peak event concurrency is unknown.

## Constraints and assumptions

The [sender](../../apps/marketing/src/lib/analytics/posthog.ts) requires an enabled
build, a valid project token format and a known region. Without a sender,
[MarketingAnalytics](../../apps/marketing/src/components/MarketingAnalytics.tsx) renders
its children without starting a visit. A configured sender alone grants no permission.
The stored choice contains only state, policy version **2** and a 90-day expiry.
Event schema **3** is versioned separately.

## Design and execution flow

1. [Preferences](../../apps/marketing/src/lib/analytics/preferences.ts) validate saved
   data, check that a write can be read back and probe writability before restoring a
   grant. The [consent controls](../../apps/marketing/src/components/AnalyticsConsent.tsx)
   refresh on storage changes, focus and `pageshow`.
2. The [visit](../../apps/marketing/src/lib/analytics/visit.ts) tracks completed
   pathname changes with an increasing local number. Before an eligible action it
   checks the current pathname and rereads the grant. A changed expiry or decision
   updates the UI instead of sending that action.
3. The [event parser](../../apps/marketing/src/lib/analytics/events.ts) rebuilds an
   action from two or three allowed own data fields. Home, Capabilities and Access
   allow reviewed interactions. On `/verify` only [a new `joined` result](../../apps/marketing/src/routes/verify.tsx)
   can trigger completion. Signup acceptance, replay, legal pages and unsubscribe
   do not generate completion events.
4. The [controller](../../apps/marketing/src/lib/analytics/controller.ts) creates a
   random in-memory visit ID on the first eligible event. It remembers the last
   page-view number before dispatch. Clicks remain independent. [Discovery fields](../../apps/marketing/src/lib/analytics/discovery.ts)
   reduce approved campaign codes, referrer and device information to categories.
   Search and referrer inputs over 2,048 characters are ignored; user-agent inspection
   uses at most 512 characters.
5. A direct POST omits credentials and referrer and rejects redirects. It carries
   neither form data nor private links. Withdrawal, expiry or `pagehide` cancels
   outstanding sends and drops visit state. Cancellation cannot recall a received event.

## Data structures, algorithms, and alternatives

Let `v` be distinct navigation numbers in one visit and `c` concurrent sends.
Compare page-view deduplication for monotonically increasing completed navigations,
excluding storage, input validation and the network.

| Approach | Operation | Time | Extra space | Assumptions |
| --- | --- | --- | --- | --- |
| Last-view number (chosen) | Check one view | O(1) worst case | O(1) | Only the current navigation can emit. |
| Set of seen numbers | Check one view | O(1) expected | O(v) | Hash lookup; supports delayed events for older navigations. |

The current pathname check makes a visit history unnecessary. Revisiting a page after
leaving it gets a new number. Each in-flight event also holds a timer and cancellation
listener, so live dispatch state is O(c). The five-second timeout limits lifetime,
not the number of simultaneous sends.

## Failure modes

| Detection | Effect | Recovery |
| --- | --- | --- |
| Missing choice, expired grant or obsolete policy | Tracking off | Ask on an eligible page. Refusal keeps analytics off. |
| Storage unavailable or write unconfirmed | No grant restored or new events sent | Check browser storage and save a new decision in Cookies. |
| Background timer delayed | [Consent gate](../../apps/marketing/src/lib/analytics/consent.ts) rechecks the deadline before dispatch | Obtain a fresh choice after expiry. |
| Unknown fields, route mismatch, failed POST or timeout | Event skipped or lost | No buffering or retry. The public action proceeds independently. |

## Evidence and validation

- **Correctness:** [Preference tests](../../apps/marketing/src/lib/analytics/preferences.test.ts)
  cover read-only storage and expiry. [Controller tests](../../apps/marketing/src/lib/analytics/controller.test.ts)
  cover deduplication, cancellation and failed sends. [Route tests](../../apps/marketing/src/routes/analytics.test.tsx)
  and [verification tests](../../apps/marketing/src/routes/verify.test.tsx) distinguish
  signup from confirmation and exercise withdrawal.
- **Performance:** The state bounds are derived. Replay long synthetic visits against
  both deduplicators with a stub sender. Compare retained heap, send count and
  cancellation time under burst clicks and stalled responses.
- **Revisit when:** Events can arrive for past navigations, the policy changes, or
  concurrent sends consume enough resources to justify an explicit limit.

## Related records

- [Event contract](../architecture/data-platform.md#initial-event-contract) and [consent policy](../architecture/data-platform.md#consent-and-identity)
- [Public waitlist](0002-waitlist-and-transactional-email.md) and [sender tests](../../apps/marketing/src/lib/analytics/posthog.test.ts)

[System index](README.md#system-index)
