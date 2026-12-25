# SDR-0007: Manage key inventory and one-time reveals in the Dashboard

- **Status:** Implemented
- **Last reviewed:** 2026-12-24
- **Decision:** [ADR-0006: Dashboard scope and modules (proposed)](../decisions/0006-accounts-dashboard-scope-and-modules.md)

## Problem and workload

A developer needs to find a masked key, check capacity, and replace a credential
without exposing the replacement in inventory or browser history. Each filter edit
scans the supplied rows. The [fixture](../../apps/dashboard/src/test/key-fixtures.ts)
has three active keys, including one expiring soon, and two ended keys. This is a
UI example, not a production limit. Peak inventory and history sizes are unknown.

## Constraints and assumptions

This record covers the key management components and route wiring. The protected
[`/keys`](../../apps/dashboard/src/routes/keys.tsx) and
[`/keys/new`](../../apps/dashboard/src/routes/keys_.new.tsx) routes query `GET /api/keys`
via [TanStack Query](../../apps/dashboard/src/lib/dashboard-queries.ts) scoped to the
active Clerk `sessionId`, mapping responses with [`toKeySnapshot`](../../apps/dashboard/src/lib/dashboard-adapters.ts)
and wiring `POST /api/keys` and `DELETE /api/keys/:id` mutations with query invalidation.
When `SDR_API` is unbound (`503`), routes fall back to `null` snapshots (unavailable states).
Live enforcement of ownership, scopes, expiration and capacity requires confirming the
[upstream `SDR_API` contract](../architecture/bff-api.md#api-keys-and-usage-telemetry-sdr_api-required).

## Design and execution flow

1. The [inventory model](../../apps/dashboard/src/keys/model.ts) keeps masked rows
   separate from `CreatedKey.secret`. Count rows without `ended` as active. Available
   slots are `max(0, limit − active)`. An expiring key still uses a slot. Revoked and
   expired rows remain visible in history.
2. [Filtering](../../apps/dashboard/src/keys/FilteredKeys.tsx) intersects status,
   **all** selected scopes, and a trimmed case-insensitive substring of the name,
   masked text or any scope. Counts describe the full snapshot, not the filtered view.
3. The [form](../../apps/dashboard/src/keys/KeyForm.tsx) requires spare capacity,
   a nonblank name, at least one supported scope and a listed expiration. The
   [creation screen](../../apps/dashboard/src/keys/CreateKey.tsx) allows one pending
   mint, passing the draft and an abort signal to the injected action.
4. Success locks the form and focuses the [result](../../apps/dashboard/src/keys/KeyResult.tsx).
   The mounted creation screen owns the secret in memory. Copying requires a user action. Connection
   examples use placeholders. Dismissal clears the reveal and replaces the route;
   `pagehide` clears it synchronously. Unmount or session replacement aborts pending
   work, and a late result with an aborted signal is ignored.
5. The [revocation dialog](../../apps/dashboard/src/keys/KeyTable.tsx) resolves the
   selected ID against visible active rows. It passes only that ID after confirmation.
   The snapshot owner supplies updated inventory.

## Data structures, algorithms, and alternatives

Let `n` be rows, `s` the maximum number of scopes per row and `q` the selected scope
count. Compare the scope predicate across all rows with bounded scope labels.
Exclude the output rows and free-text matching. The latter still scans searchable
fields independently of how scopes are indexed.

| Approach | Operation | Time | Extra space | Assumptions |
| --- | --- | --- | --- | --- |
| Arrays with `every` and `includes` (chosen) | Require all selected scopes | O(n × (1 + q × s)) worst case | O(1) predicate state | No index; a missing or late match can scan a whole row. |
| Set per row | Require all selected scopes | O(n × (1 + q)) expected after build | O(n × (1 + s)) | Expected O(n × (1 + s)) build per snapshot; well-distributed hashes. |

For a small scope vocabulary, arrays avoid a second representation to rebuild on
updates. The full renderer also creates a per-row fields array and O(n) temporary
row references for summaries. An active-key cap alone cannot bound retained history.

## Failure modes

| Detection | Caller sees | Recovery |
| --- | --- | --- |
| Missing snapshot, zero rows or empty filtered result | Unavailable, no keys yet, or no matches respectively | Restore data, mint when enabled, or clear filters. |
| Capacity exhausted or option removed | Submission blocked | Review active keys or reload policy. |
| Mint rejects or user leaves during the request | No confirmed reveal | Check inventory before retrying. Aborting the UI cannot prove a server write was cancelled. Revoke and replace a lost secret. |
| Revoke rejects | Dialog stays open with a generic error | Review the target and retry or cancel. |

## Evidence and validation

- **Correctness:** [Inventory tests](../../apps/dashboard/src/keys/KeyInventory.test.tsx)
  exercise counts, filtering and revocation. [Creation tests](../../apps/dashboard/src/keys/CreateKey.test.tsx)
  check explicit copying, cleanup, late responses, Back navigation and no automatic replay.
  [BFF SDR API tests](../../apps/dashboard/src/worker/sdr-api.test.ts) and
  [api-client dashboard tests](../../packages/api-client/src/dashboard.test.ts) verify
  same-origin key listing, minting, one-time secret envelopes, revocation, `503` unbound
  fallbacks, and schema rejection. [Route tests](../../apps/dashboard/src/DashboardApp.test.tsx)
  check session-scoped queries and unavailable states.
- **Performance:** The comparison is derived. Replay filter edits against growing
  synthetic histories and scope counts in one browser. Compare time to paint and
  retained heap for array scans and indexed rows, including index rebuilds.
- **Revisit when:** The key API is agreed, history becomes paginated, or filtering
  delays typing. Recheck the one-time reveal against the eventual response lifecycle.

## Related records

- [Session isolation](0006-dashboard-session-isolation.md) and [masked per-key reporting](0008-usage-aggregation.md)
- [Dashboard UI contract](../architecture/design-system.md#dashboard-overview-api-keys-and-usage)

[System index](README.md#system-index)
