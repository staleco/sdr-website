# SDR-0008: Summarize a Dashboard usage window

- **Status:** Implemented
- **Last reviewed:** 2026-12-24
- **Decision:** [ADR-0006: Dashboard scope and modules (proposed)](../decisions/0006-accounts-dashboard-scope-and-modules.md)

## Problem and workload

A developer changes the reporting period or isolates one request surface. The page
must keep totals, per-key shares and the chart consistent without changing today's
quota. The [synthetic reports](../../apps/dashboard/src/test/usage-fixtures.ts) contain
24 hourly, seven daily or 30 daily buckets, each with CLI, MCP and HTTP counts, and
up to four key rows. These are examples, not backend limits or measured traffic.

## Constraints and assumptions

The [route](../../apps/dashboard/src/routes/usage.tsx) queries `GET /api/usage`
via [TanStack Query](../../apps/dashboard/src/lib/dashboard-queries.ts) for the active
Clerk `sessionId` and selected window (`24h`, `7d`, or `30d`), mapping payloads with
[`toUsageSnapshot`](../../apps/dashboard/src/lib/dashboard-adapters.ts) and falling back
to `null` when `SDR_API` returns `503`. Each window supplies ordered
aggregate counters, chart scale, success rate, latency, errors and masked key rows.
The caller supplies today's quota and the account-level `firstKey` flag separately.
There are no per-request logs from which to reconstruct missing statistics.

## Design and execution flow

1. [Usage](../../apps/dashboard/src/usage/Usage.tsx) defaults to `30D`. A range
   change selects a new window by key. `summarize` walks its points once, adding each
   surface to a running total and tracking the largest combined bucket.
2. The three totals sum to the request count. Surface and [key shares](../../apps/dashboard/src/usage/ByKey.tsx)
   use the selected count as denominator, rounded independently to whole percentages.
   A zero denominator gives zero. Rounded shares need not add to 100%.
3. The [volume plot](../../apps/dashboard/src/usage/Charts.tsx) remembers its own
   surface filter across range changes. It displays the peak for the visible series.
   On mobile it reduces tick labels, keeping all nonempty-window buckets. The filter
   does not change report totals, key rows or the surface legend.
4. Daily usage and limit come from `quota` regardless of range. In the fixture,
   switching from 30 days to 24 hours changes the total from 14,820 to 568 requests,
   while the dial remains at 420 of 1,000. A rolling day and a quota day differ.

## Data structures, algorithms, and alternatives

Let `b` be buckets in the selected window and `r` the number of summaries requested
for unchanged input. Assume three fixed surfaces and constant-time numeric additions.
Compare summary computation only. Rendering the chart and `k` key rows still requires
visiting O(b + k) items for bounded row fields.

| Approach | Operation | Time | Extra space | Assumptions |
| --- | --- | --- | --- | --- |
| Scan the selected array (chosen) | Produce `r` summaries | O(r × b) worst case | O(1) | Three counters and one peak, no retained copy. |
| Cache one summary per window | Produce `r` summaries | O(b + r) worst case for one unchanged window | O(1) per cached window | First scan builds the summary; changes invalidate it. |

With at most 30 points in the examples, the scan keeps the summary tied to the
current counters without a cache invalidation policy. Caching does not avoid rendering
the individual bars.

## Failure modes

| Detection | Caller sees | Recovery |
| --- | --- | --- |
| Missing snapshot | Unavailable sections and disabled selectors | Supply an authorized report; never infer zero traffic. |
| Empty window with no key rows | First-key guidance only when `firstKey` is true | Otherwise show no activity for that period; try another range. |
| Selected surface has no requests | Empty filtered plot with overall metrics intact | Select All or another surface. |
| Inconsistent supplied rows and buckets | Key shares may disagree with totals | Compare input aggregates. The view does not reconcile conflicting upstream counters. |

## Evidence and validation

- **Correctness:** [Usage tests](../../apps/dashboard/src/usage/Usage.test.tsx) check
  range changes, filtered peaks, stable quota, masked history and quiet windows.
  [BFF SDR API tests](../../apps/dashboard/src/worker/sdr-api.test.ts) and
  [api-client dashboard tests](../../packages/api-client/src/dashboard.test.ts) verify
  window query validation (`24h`/`7d`/`30d`), `503` unbound fallbacks, and response
  schema checks. [Dashboard tests](../../apps/dashboard/src/DashboardApp.test.tsx) cover
  session-scoped route wiring and unavailable states.
- **Performance:** The operation counts are derived. Alternate ranges on fixed
  snapshots, then increase bucket and key counts independently. Compare summary CPU
  time and complete render time with and without caching.
- **Revisit when:** The telemetry contract changes the units or surface set, windows
  become streamed or much longer, or profiling shows repeated summaries dominate updates.

## Related records

- [Key inventory](0007-api-key-lifecycle.md), [BFF API reference](../architecture/bff-api.md), and [Dashboard presentation](../architecture/design-system.md#dashboard-overview-api-keys-and-usage)

[System index](README.md#system-index)
