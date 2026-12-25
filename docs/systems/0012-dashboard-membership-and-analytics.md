# SDR-0012: Gate Dashboard access by membership and relay opted-in analytics

- **Status:** Implemented
- **Last reviewed:** 2026-12-24
- **Decision:** [ADR-0008: PostHog analytics and data policy](../decisions/0008-posthog-analytics-and-data-policy.md)

## Problem and workload

Every Dashboard navigation must confirm both Clerk authentication and SDR account status
before rendering protected routes or issuing API key, usage, or analytics requests. When
a developer explicitly opts in to Dashboard analytics, Quick Connect reach/selection and
reviewed experiment exposure events must reach PostHog without exposing Clerk user IDs,
cookies, or browser metadata. Each route load issues one `GET /api/me` check (cached per
session); each opted-in interaction posts one bounded JSON payload (`<= 1,024` bytes) to
`POST /api/analytics`.

## Constraints and assumptions

- `apps/dashboard` runs behind the same-origin Hono BFF (`apps/dashboard/src/worker/app.ts`)
  using Web-standard APIs only.
- When `SDR_API` is unbound (including staging today), `GET /api/me` returns `{ userId }`
  for identity verification only and key/usage routes fail closed with `503`. When
  `SDR_API` is bound, `GET /api/me` queries `GET https://sdr-api.internal/internal/accounts/me`
  within a 6,000 ms deadline and fails closed on `404` → `403`, malformed (`502`), or
  unavailable (`503`) responses.
- Dashboard analytics are disabled by default behind `VITE_DASHBOARD_ANALYTICS="true"` on
  the client and `DASHBOARD_ANALYTICS="true"` plus valid PostHog and `ANALYTICS_ID_SECRET`
  bindings on the Worker.
- Live PostHog activation and upstream `/internal/accounts/me` enforcement remain
  [planned integrations](../roadmap.md).

## Design and execution flow

1. The [root route guard](../../apps/dashboard/src/routes/__root.tsx) resolves `GET /api/me`
   via the session-scoped `QueryClient`. If `account.status` is `waitlisted`, `inactive`,
   or `suspended`, the shell replaces child routes with a non-active gate screen and disables
   protected navigation without requesting `/api/keys` or `/api/usage`.
2. Browser analytics preferences live under `sdr.dashboard.analytics.consent.v1` in
   `localStorage` ([preferences](../../apps/dashboard/src/lib/analytics/preferences.ts)),
   defaulting to off and expiring after 90 days. Only explicit Settings opt-in enables sends.
3. Opted-in `QuickConnect` views and method selections call `sendAnalyticsEvent` in
   [`packages/api-client`](../../packages/api-client/src/client.ts), which validates the
   event against the strict allowlist before posting to `POST /api/analytics`.
4. [`analytics.ts`](../../apps/dashboard/src/worker/analytics.ts) verifies the Clerk session,
   matching `Origin` (`403`), uncompressed JSON `<= 1,024` bytes (`415`/`413`/`400`), and
   active account membership when `SDR_API` is bound (`403` for non-active/unenrolled).
5. When server relay is enabled, the Worker derives an opaque `sdr_dash_<hex>` subject ID
   using HMAC-SHA256 (`crypto.subtle`) keyed by `ANALYTICS_ID_SECRET` and sends a single
   best-effort PostHog capture within a 5,000 ms deadline without retries, returning `204`.

## Data structures, algorithms, and alternatives

Let `b` be the request payload size (`<= 1,024` bytes) and `u` be the Clerk user ID length
(`<= 128` bytes). Each analytics relay computes one HMAC-SHA256 digest and checks a fixed
set of allowlisted event and experiment keys.

| Approach | Operation | Time | Extra space | Assumptions |
| --- | --- | --- | --- | --- |
| Stateless HMAC-SHA256 per event (chosen) | Derive opaque `distinct_id` | O(u) worst case (`<= 128` bytes) | O(1) (32-byte digest) | `ANALYTICS_ID_SECRET` stays in Worker secrets; rotating it resets pseudonymous linkage. |
| Persistent random ID table in D1/KV | Lookup or insert `distinct_id` | O(1) plus storage RTT | O(accounts) stored mapping | Adds a stateful storage binding and write latency to every Dashboard Worker deployment. |

Stateless HMAC keeps `apps/dashboard` free of additional storage bindings while preventing
raw Clerk user IDs from ever reaching PostHog.

## Failure modes

| Detection | Caller sees | Recovery |
| --- | --- | --- |
| `SDR_API` returns `404`, malformed JSON, or times out on `/api/me` | `403`, `502`, or `503`; protected routes stay blocked | Fail closed; retry once backend enrollment or availability recovers. |
| Account status is `waitlisted`, `inactive`, or `suspended` | Status gate screen; nav links disabled; `/api/analytics` returns `403` | Admin activates account or user checks status; no product data leaks. |
| PostHog disabled, unconfigured, slow, or rejects | `204` silent no-op; Dashboard UX unaffected | Analytics never block or retry core Dashboard workflows. |
| Browser blocks `localStorage` | Consent remains off; unavailable notice in Settings | Core Dashboard features continue working without analytics. |

## Evidence and validation

- **Correctness:** [Dashboard BFF SDR API tests](../../apps/dashboard/src/worker/sdr-api.test.ts),
  [analytics relay tests](../../apps/dashboard/src/worker/analytics.test.ts),
  [client analytics tests](../../apps/dashboard/src/lib/analytics/analytics.test.ts), and
  [Dashboard app tests](../../apps/dashboard/src/DashboardApp.test.tsx) verify membership
  gating, HMAC derivation, non-active denial, opt-in/withdrawal, and unbound fallbacks.
- **Performance:** Bounds are derived from fixed payload (`1,024` bytes), HMAC input
  (`<= 128` bytes), and timeout (`6,000 ms` membership, `5,000 ms` analytics) limits.
- **Revisit when:** Legal policy publication and live PostHog EU verification complete, or
  the `SDR` backend confirms `/internal/accounts/me` fields and deletion workflows.

## Related records

- [BFF API reference](../architecture/bff-api.md), [Data platform policy](../architecture/data-platform.md),
  and [Session isolation](0006-dashboard-session-isolation.md)

[System index](README.md#system-index)
