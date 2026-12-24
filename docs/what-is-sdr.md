# What is a System Design Record?

A **System Design Record (SDR)** explains and justifies a system design decision. It describes
the problem, compares viable designs, and shows why the chosen design fits the workload and
constraints. A reader should be able to tell when that choice would stop making sense.

This repository hosts [SDR Website](../README.md), Stale Co.'s public site and account
portal for SDR (System Design Record). The [system index](systems/README.md#system-index)
documents the website itself. The reference dataset, core API, CLI, and MCP server live
in the separate SDR repository. See the [workspace boundaries](architecture/overview.md#workspace-boundaries).

## How an SDR relates to an ADR

Both records explain **why**. An [Architecture Decision Record (ADR)](decisions/README.md)
captures an architectural choice and its consequences. An SDR connects a design choice to how
the system works and the evidence that supports it.

For example, [ADR-0014](decisions/0014-transactional-email.md) explains why the Email
Worker shares delivery across message types. [SDR-0003](systems/0003-transactional-email-dispatch.md)
shows how it picks the next message, shares a ten-message budget between two queues,
and recovers when a send times out.

## What does “most performant” mean?

Start with the operation that matters. A scheduler might need to pick the next job quickly
while new jobs arrive. A reporting system might instead need to process an entire batch within
a fixed memory budget. A design that excels at one can perform poorly at the other.

Data structures determine how the system organizes information. Algorithms determine the work
required to use it. Time and space complexity help narrow the options. Measurements on
representative workloads show whether a candidate meets the actual latency, throughput, and
memory targets.

## Example: selecting the next task

This is a worked example. The website's Email Worker uses indexed database rows instead.

**Decision.** Use a binary max-heap for an in-memory priority queue. Higher numbers mean higher
priority. For equal priorities, run the task that arrived first.

**Workload.** New tasks arrive between dispatches. Inserting a task and removing the
highest-priority task are both frequent. The worker rarely needs to cancel a specific queued task or
list all tasks in priority order.

**Alternatives.** For `n` queued tasks, assume constant-time comparisons, an array with capacity
for the next task, and no requirement to preserve the order of an unsorted array.

| Representation | Insert (worst case) | Remove highest priority (worst case) | Queue storage | Where the work goes |
| --- | --- | --- | --- | --- |
| Unsorted array | O(1) | O(n) | O(n) | Scan for the maximum, then replace it with the last entry. |
| Sorted array, maximum last | O(n) | O(1) | O(n) | Shift entries to keep the array sorted on insertion. |
| Binary max-heap | O(log n) | O(log n) | O(n) | Restore heap order along one path after each change. |

**Why the heap fits.** Each parent's priority is at least as high as either child's. The array
`[90, 70, 80, 20, 40, 50, 60]` stores the tree below one level at a time. The worker can read
`90` at the root in O(1) time. Removing it takes more work: move `60` to the root, then swap
it with `80` to restore the heap property.

```text
Before dispatch                  After dispatch
        90                              80
      /    \                          /    \
    70      80                      70      60
   /  \    /  \                    /  \    /
  20  40  50  60                  20  40  50
```

Both frequent operations avoid a full scan or shift. All three designs use O(n) storage.
The heap does not guarantee arrival order for ties, so the comparison also uses an insertion
sequence number. Finding a particular task by ID still takes O(n) without a separate index.

**Evidence and limits.** These are worst-case operation bounds under the stated assumptions,
not benchmark results. To validate the choice, replay the same arrival and dispatch trace for
each design at typical and peak queue sizes. Compare p99 dispatch latency, tasks per second,
and peak memory. Revisit the choice if queues stay tiny, cancellations become frequent, or
low-priority tasks wait too long.

## Using a record

When proposing a design, a developer or AI agent can use the reference material to identify
alternatives, check their assumptions, and explain the trade-offs in the record. During review,
compare the proposed change with the recorded workload and evidence. If a claim is still a
prediction, say what measurement would confirm or challenge it.

To document a design in this repository, follow the [recording conventions](systems/README.md#record-a-design)
and copy the [SDR template](systems/0000-template.md). As in the
[priority queue example](#example-selecting-the-next-task), explain which operations matter
most and what evidence would change your choice.
