# SDR-0013: Search SDR accounts and update status in Admin

- **Status:** Implemented
- **Last reviewed:** 2026-12-24
- **Decision:** [ADR-0007: Split Accounts, Dashboard, and Admin apps](../decisions/0007-split-accounts-dashboard-and-admin-apps.md)

## Problem and workload

An authorized administrator needs to search SDR accounts by status or Clerk user ID
substring, inspect tier and quota limits, and transition an account among `waitlisted`,
`active`, `inactive`, and `suspended` without altering waitlist membership records. Pages
return at most 20 accounts (`ADMIN_ACCOUNT_PAGE_SIZE = 20`) with a monotonic integer
cursor (`nextAfter`), keeping both request and response payloads strictly bounded.

## Constraints and assumptions

- Every `/api/admin/accounts/*` request runs behind `apps/admin` Clerk session verification,
  `ADMIN_USER_IDS` server-side allowlist enforcement (`401`/`403`), and hostname-wide
  Cloudflare Access in staging and production.
- Both search and status updates use same-origin `POST` (`Origin` checked, `403` on
  mismatch) with uncompressed UTF-8 `application/json` `<= 1,024` bytes (`415`/`413`/`400`),
  no query string, `Cache-Control: no-store`, and a 6,000 ms end-to-end deadline.
- `apps/admin/wrangler.jsonc` does not bind `SDR_API` yet; when unbound, both endpoints
  fail closed with `503 unavailable` without affecting `/api/admin/waitlist/*`.
- Upstream `/internal/admin/accounts/search` and `/internal/admin/accounts/status` schemas
  remain a proposed contract pending confirmation in the separate `SDR` backend repository.

## Design and execution flow

1. The [Admin `/accounts` view](../../apps/admin/src/accounts/Accounts.tsx) queries
   `POST /api/admin/accounts/search` via [`createAdminApiClient`](../../packages/api-client/src/client.ts)
   using a session-scoped `QueryClient` and an in-memory cursor stack for `Previous`/`Next`
   navigation.
2. Selecting a different target status enables **Update**, which opens an accessible inline
   confirmation fieldset ([`AccountList.tsx`](../../apps/admin/src/accounts/AccountList.tsx))
   warning that waitlist membership is not changed automatically (`Escape` cancels and
   restores focus).
3. On confirmation, `updateAccountStatus` posts `{ userId, status }` to
   `POST /api/admin/accounts/status`. [`accounts.ts`](../../apps/admin/src/worker/accounts.ts)
   forwards the validated body to `SDR_API` with the server-derived `X-SDR-Admin-Id` header
   and rejects any upstream response whose `userId` or `status` does not match the request
   (`502 invalid_response`).
4. Settled mutations invalidate `adminBffKeys.accounts()` so totals and rows refresh without
   caching stale account state across sessions.

## Data structures, algorithms, and alternatives

Let `p` be the page size (`<= 20`) and `h` be the visited page history depth in the current
Admin session. Cursor pagination stores visited `after` cursors in a small stack (`number[]`).

| Approach | Operation | Time | Extra space | Assumptions |
| --- | --- | --- | --- | --- |
| POST + integer cursor stack (chosen) | Navigate forward/back across pages | O(1) push/pop per page turn; O(p) render | O(h) integers in component state | Keeps user IDs and search terms out of URLs, browser history, and proxy logs. |
| GET with URL query params and offsets | Navigate pages | O(1) URL update; O(offset + p) backend scan | O(1) client state | Leaks account IDs into URLs/referrers and suffers offset drift under concurrent writes. |

POST with bounded cursor pagination matches [SDR-0004](0004-waitlist-administration.md)
and avoids placing account identifiers in URLs.

## Failure modes

| Detection | Caller sees | Recovery |
| --- | --- | --- |
| Missing/expired session or non-admin user | `401`/`403` before `SDR_API`; sign-in link targeting `/accounts` | Reauthenticate with an allowlisted admin account. |
| `SDR_API` unbound or upstream timeout (`> 6,000 ms`) | `503 unavailable`; warning notice in `/accounts`; Waitlist unaffected | Refresh once `SDR_API` is connected; inspect list before retrying a timed-out write. |
| Malformed upstream payload or mismatched `userId`/`status` | `502 invalid_response` without leaking upstream body | Treat change as unconfirmed and refresh the directory. |
| Concurrent status conflict (`409`) or unknown account (`404`) | Sanitized error banner | Refresh directory before choosing another transition. |

## Evidence and validation

- **Correctness:** [Admin account contract tests](../../packages/api-client/src/admin-accounts.test.ts),
  [API client tests](../../packages/api-client/src/client.test.ts),
  [Admin BFF account tests](../../apps/admin/src/worker/accounts.test.ts),
  [Accounts UI tests](../../apps/admin/src/accounts/Accounts.test.tsx), and
  [Admin app tests](../../apps/admin/src/AdminApp.test.tsx) verify authz denial, origin
  and body bounds, timeout handling, actor forwarding, confirmation/focus recovery, and
  waitlist isolation.
- **Performance:** Derived from hard caps (`20` accounts per page, `1,024`-byte POST limit,
  `6,000 ms` Worker deadline, `8,000 ms` client timeout).
- **Revisit when:** The `SDR` backend confirms `/internal/admin/accounts/*`, or Admin adds
  audit log inspection or bulk status operations.

## Related records

- [BFF API reference](../architecture/bff-api.md#account-status-controls-sdr_api-required),
  [Waitlist administration](0004-waitlist-administration.md), and
  [Phase 4E plan](../plans/phase-4e-admin-account-status-controls.md)

[System index](README.md#system-index)
