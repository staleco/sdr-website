# System Design Records

[Documentation](../README.md) → System Design Records

Write a **System Design Record (SDR)** when a reviewer needs to understand how a design
behaves under a workload: which operation dominates, what it costs, how it can fail, and
what evidence supports it. Start with [the priority queue example](../what-is-sdr.md#example-selecting-the-next-task).

An [Architecture Decision Record](../decisions/README.md) explains why we chose an
architectural direction. A system record follows that work through the design. For
example, [ADR-0012](../decisions/0012-waitlist-email-verification.md) explains why joining
the waitlist requires confirmation. [SDR-0002](0002-waitlist-and-transactional-email.md)
traces two clicks on the same link through a conditional insert. The
[verification tests](../../apps/email/src/waitlist/verification.test.ts) check that only
one welcome is queued. Measuring confirmation latency requires a separate experiment.

## When to write one

Write a record when:

- One operation or flow has a workload a reviewer must understand.
- A viable alternative exists and the trade-off needs a rationale.
- Failure behavior or evidence is not obvious from the code or tests.

Skip a record when a change has no meaningful alternative, no observable workload, or is
fully covered by an ADR or existing tests. Link the ADR or test instead.

## Record a design

1. Copy the [SDR template](0000-template.md) to `NNNN-short-system-name.md`. Use the next
   unused four-digit number in this directory, independently of ADR numbers, and keep it
   stable.
2. Name the operation in the title and pick one flow. Split a design that needs several
   workloads into linked records rather than widening one.
3. Fill every applicable section. Delete the `Decision` line when no ADR applies and the
   `Supersedes` line unless this record replaces an earlier design.
4. Start at **Proposed**. When implementation and evidence are in place, mark it
   **Implemented** and set `Last reviewed` to the review date. State which part is
   implemented when an upstream contract is still [planned](../roadmap.md).
5. Add the record number, linked title, and status to the [system index](#system-index)
   and link it from the [documentation index](../README.md#systems-docssystems).

## Status values

| Status | Meaning | Index action |
| --- | --- | --- |
| **Proposed** | The design is recorded but not implemented or not yet supported by evidence. | Add it to the index. |
| **Implemented** | The repository implements the stated operation and the evidence matches that scope. | Keep the index current and update `Last reviewed`. |
| **Superseded** | A newer record replaces this design. | Link both records and keep the old row for history. |

For a replacement design, use a new number. Once implemented, mark the previous record
**Superseded**, cross-link both records, and update the index.

## Review a record

- Confirm the workload and constraints still match the system.
- Recheck that the chosen approach still wins against the stated alternative.
- Separate measured results from predictions, and update the evidence links.
- Revisit the design when a stated trigger occurs, then update `Last reviewed`.

## System index

**Implemented** describes the code, not production readiness. The
[waitlist readiness checklist](../setup/waitlist-readiness.md) tracks live acceptance
and launch gates. SDR-0007, SDR-0008, SDR-0012, and SDR-0013 implement offline client
and BFF flows over the proposed [SDR_API contracts](../architecture/bff-api.md); live
backend confirmation and bindings remain [planned](../roadmap.md).

| ID | Operation | Status |
| --- | --- | --- |
| 0001 | [Authenticate a same-origin BFF request](0001-api-client-and-bff-flow.md) | Implemented |
| 0002 | [Join and leave the public waitlist](0002-waitlist-and-transactional-email.md) | Implemented |
| 0003 | [Dispatch queued waitlist email](0003-transactional-email-dispatch.md) | Implemented |
| 0004 | [Review and change a waitlist entry](0004-waitlist-administration.md) | Implemented |
| 0005 | [Return to an allowed destination after authentication](0005-authentication-and-redirects.md) | Implemented |
| 0006 | [Isolate Dashboard navigation by session](0006-dashboard-session-isolation.md) | Implemented |
| 0007 | [Manage key inventory and one-time reveals in the Dashboard](0007-api-key-lifecycle.md) | Implemented |
| 0008 | [Summarize a Dashboard usage window](0008-usage-aggregation.md) | Implemented |
| 0009 | [Apply consent to Marketing analytics](0009-analytics-consent.md) | Implemented |
| 0010 | [Manage identity and revoke other sessions](0010-account-management.md) | Implemented |
| 0011 | [Synchronize theme preferences](0011-theme-synchronization.md) | Implemented |
| 0012 | [Gate Dashboard access by membership and relay opted-in analytics](0012-dashboard-membership-and-analytics.md) | Implemented |
| 0013 | [Search SDR accounts and update status in Admin](0013-admin-account-status-controls.md) | Implemented |
