# SDR-0001: Authenticate a same-origin BFF request

- **Status:** Implemented
- **Last reviewed:** 2026-12-23
- **Decision:** [ADR-0002: Thin BFF Worker and Service Binding](../decisions/0002-thin-bff-worker-and-service-binding.md)

## Problem and workload

Dashboard and Admin need to know who is using the browser before showing protected
content. A session check is one bodyless GET with a small identity response. Each Admin
waitlist operation repeats authorization, even after a successful identity check.
Traffic peaks are unknown. Session verification is the external dependency; the main
local cost that grows with the installation is parsing the admin allowlist.

## Constraints and assumptions

Each app owns its backend for frontend (BFF). A browser can supply cookies but cannot
assert a user ID or an admin role. Clerk secrets and `ADMIN_USER_IDS` stay in the Workers.
The [Dashboard fetch wrapper](../../apps/dashboard/src/lib/api.ts) allows ten seconds
per attempt. The [Admin client](../../packages/api-client/src/client.ts) allows eight
seconds for identity and waitlist calls. Both bypass the browser cache for these calls.

## Design and execution flow

```mermaid
sequenceDiagram
    participant C as Browser API client
    participant B as App BFF
    participant V as Clerk verifier
    participant E as Email Worker
    C->>B: Same-origin protected request
    B->>V: Authenticate session
    V-->>B: Verified identity or no session
    alt No verified identity
        B-->>C: 401 unauthorized
    else Admin route and user not allowed
        B-->>C: 403 forbidden
    else Identity read
        B-->>C: 200 with identity
    else Authorized waitlist POST
        B->>B: Validate origin and command
        opt Valid command
            B->>E: WAITLIST_ADMIN.review
            E-->>B: Review result
        end
        B-->>C: Result or sanitized error
    end
```

1. `createApiClient().getMe()` calls `GET /api/me`. `createAdminApiClient().getAdminMe()`
   calls `GET /api/admin/me`. The requester sends `credentials: "same-origin"` and
   asks for JSON. The public `/api/health` handlers only report liveness.
2. The [Dashboard Worker](../../apps/dashboard/src/worker/index.ts) or
   [Admin Worker](../../apps/admin/src/worker/index.ts) authenticates the request with
   Clerk. Admin omits the query and body from the verification request.
3. Dashboard returns the verified `userId`. Admin parses `ADMIN_USER_IDS`, checks the
   verified ID, and supplies the actor to the route. Its identity response also includes
   `role: "admin"`. Only the [waitlist operations](0004-waitlist-administration.md)
   invoke `WAITLIST_ADMIN` on the Email Worker.
4. The client reads `.data` on success and throws `ApiError` on non-2xx responses.
   The generic success type is a TypeScript assertion. Dashboard separately checks
   identity equality; waitlist methods validate the page or change acknowledgement.

When `SDR_API` is unbound, `GET /api/me` returns `{ userId }` without calling `SDR_API`.
When `SDR_API` is bound, `GET /api/me` queries `/internal/accounts/me` (returning
`{ userId, account }`, mapping `404` unenrolled accounts to `403`, and failing closed on
outages), and Dashboard implements `GET /api/keys`, `POST /api/keys`, `DELETE /api/keys/:id`,
and `GET /api/usage` over `SDR_API` (forwarding only `X-SDR-User-Id` after session and
same-origin checks), returning `503` while `SDR_API` is unbound. Live membership and
key/usage telemetry depend on confirming the upstream `SDR` backend contract per
[the BFF reference](../architecture/bff-api.md).

## Data structures, algorithms, and alternatives

Let `a` be the number of characters in the comma-separated allowlist. Compare one
membership decision from raw configuration, assuming bounded ID length and well-behaved
hashing. Exclude Clerk and network time.

| Approach | Operation | Time | Extra space | Assumptions |
| --- | --- | --- | --- | --- |
| Split, trim, filter, build a `Set` (chosen) | Check one actor | O(a) expected | O(a) | Includes rebuilding the set; only the final lookup is expected O(1). |
| Scan comma-delimited fields directly | Check one actor | O(a) worst case | O(1) | Compare trimmed spans by index without allocating tokens. |

The set keeps whitespace, duplicate and empty-entry handling easy to review and uses
the current request's configuration. A direct scan would save allocations on large
lists but require custom parsing. Neither approach justifies sharing mutable authorization
state between requests.

## Failure modes

| Detection | Caller sees | Recovery |
| --- | --- | --- |
| Missing secret, invalid session, verification exception or absent ID | `401 unauthorized` | Check configuration or sign in again. |
| Verified ID absent from the allowlist, including an empty list | `403 forbidden` | Use an authorized identity; retrying the same session cannot grant access. |
| No matching route after applicable middleware | `404 not_found` | Check the app origin and path. Admin middleware can reject first. |
| Malformed error response or fetch timeout | `unexpected_error` with HTTP status, or a rejected fetch | Inspect the transport and [session policy](0006-dashboard-session-isolation.md) before retrying. |

## Evidence and validation

- **Correctness:** [Client tests](../../packages/api-client/src/client.test.ts) check
  credentials, envelopes, and forbidden responses. The [Dashboard](../../apps/dashboard/src/worker/app.test.ts)
  and [Admin](../../apps/admin/src/worker/app.test.ts) route tests exercise denial and
  success with injected verification, not live Clerk sessions.
- **Performance:** The bounds are derived. Replay the same synthetic allowed and
  denied IDs against each parser in a local Worker with verification stubbed. Compare
  CPU time and allocations as the list grows; measure end-to-end latency separately.
- **Revisit when:** Parsing becomes a material share of request CPU or membership
  changes require a different authority than a deployment secret.

## Related records

- [BFF API reference](../architecture/bff-api.md), [shared response types](../../packages/api-client/src/types.ts) and [workspace split](../decisions/0007-split-accounts-dashboard-and-admin-apps.md)
- [Dashboard routes](../../apps/dashboard/src/worker/app.ts) and [Admin routes](../../apps/admin/src/worker/app.ts)
- [Proposed shared authentication](../decisions/0015-shared-authentication.md)

[System index](README.md#system-index)
