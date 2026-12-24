# SDR-0006: Isolate Dashboard navigation by session

- **Status:** Implemented
- **Last reviewed:** 2026-12-23
- **Decision:** [ADR-0002: Thin BFF Worker and Service Binding](../decisions/0002-thin-bff-worker-and-service-binding.md)

## Problem and workload

One browser can navigate across protected routes and switch accounts without a full
reload. Reusing a route match or cached identity from the previous session could
show the wrong person's data. The expensive operation is a fresh `GET /api/me`.
Repeated navigations can share one identity result; production navigation rates
and switch frequency are unknown.

## Constraints and assumptions

Clerk supplies the browser's user and session IDs. The BFF returns only a verified
**user ID**. The browser can compare users, not independently match a server-returned
session ID. The [identity query](../../apps/dashboard/src/lib/session.ts) is fresh for
30 seconds. Inactive queries default to 60 seconds before garbage collection. Neither
timer grants access to subsequent server requests.

## Design and execution flow

1. [DashboardApp](../../apps/dashboard/src/DashboardApp.tsx) waits for Clerk. It keys
   `SessionRouter` by user and session IDs, or `signed-out`. A key change mounts a new
   router and `QueryClient` together, including a new session for the same user.
2. The [root route](../../apps/dashboard/src/routes/__root.tsx) runs `requireSession`
   before exposing its outlet. Missing sessions go to [Accounts](0005-authentication-and-redirects.md).
   Signed-in sessions use `fetchQuery` with the [session-specific identity key](../../apps/dashboard/src/lib/query-keys.ts).
3. The query rejects a missing or different `userId`. The layout observes the same
   query and waits until the loaded Clerk profile also matches. A new tree cannot
   read the previous tree's cache, even if an old request finishes late.
4. An injected waitlisted, inactive or suspended workspace replaces the outlet with
   restricted content. Without a workspace snapshot the shell can show verified
   identity, but keys, usage and limits remain unavailable. A successful identity
   check does not establish an active workspace.

## Data structures, algorithms, and alternatives

Let `r` be sequential successful guard calls for one session and `f` the calls that
find no fresh identity. Count requests initiated by the guard, excluding retries,
independent observer refetches and other queries. Assume fixed-size identity records.

| Approach | Operation | Time | Extra space | Assumptions |
| --- | --- | --- | --- | --- |
| Session-local query and router (chosen) | Guard `r` navigations | O(r) local checks, `f` reads | O(1) identity state | `0 ≤ f ≤ r`; worst case all reads miss. |
| Verify afresh on every navigation | Guard `r` navigations | O(r) local checks, `r` reads | O(1) current identity | No reuse even for adjacent routes. |

Freshness reduces round trips but can delay detection of server-side changes. Remounting
also loses local filters and drafts on a switch. It avoids relying on every consumer
to clear its state. This is a visibility boundary, not a promise of immediate garbage
collection or cancellation of all traffic.

## Failure modes

| Detection | Caller sees | Recovery |
| --- | --- | --- |
| Clerk profile missing or inconsistent with verified identity | Loading notice, no protected outlet | Wait for the matching profile. |
| BFF `401` or identity mismatch | Session verification failed | Sign in again. `403` instead shows an access denial. |
| `429` or service error | [Rate-limit or unavailable notice](../../apps/dashboard/src/components/SessionNotice.tsx) | Retry manually via router invalidation. Only non-`ApiError` failures and HTTP 5xx receive up to two automatic retries per query. |

## Evidence and validation

- **Correctness:** [Dashboard tests](../../apps/dashboard/src/DashboardApp.test.tsx)
  exercise initial loading, signed-out returns, switching sessions, mismatched IDs,
  restricted workspaces and recovery. [Worker tests](../../apps/dashboard/src/worker/app.test.ts)
  check the server boundary separately.
- **Performance:** Request counts are derived. Compare a scripted sequence inside
  and outside the freshness window with always-fresh guards. Count identity calls
  and measure navigation latency, including a switch while a read is outstanding.
- **Revisit when:** Access changes must be reflected sooner than the freshness window,
  or the backend starts supplying workspace policy with different freshness needs.

## Related records

- [BFF authentication](0001-api-client-and-bff-flow.md) and [account management](0010-account-management.md)
- [Proposed workspace policy](../decisions/0006-accounts-dashboard-scope-and-modules.md)

[System index](README.md#system-index)
