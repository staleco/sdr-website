# What is a System Design Record?

A **System Design Record (SDR)** explains and justifies a system design decision. It describes
the problem, compares viable designs, and shows why the chosen design fits the workload and
constraints. A reader should be able to tell when that choice would stop making sense.

SDR is also the name of Stale Co.'s product. It gives developers and AI agents reference material
on systems, data structures, and algorithms to use when making and reviewing those decisions.

## How an SDR relates to an ADR

Both records explain **why**. An [Architecture Decision Record (ADR)](decisions/README.md)
captures an architectural choice and its consequences. An SDR connects a design choice to how
the system works and the evidence that supports it.

For example, an ADR might explain why a service runs background jobs in a separate worker.
The worker's SDR could explain how it selects the next job, why that selection strategy fits
the traffic, and what happens when the queue grows. Link the two records where they overlap.

## What does “most performant” mean?

Start with the operation that matters. A scheduler might need to pick the next job quickly
while new jobs arrive. A reporting system might instead need to process an entire batch within
a fixed memory budget. A design that excels at one can perform poorly at the other.

Data structures determine how the system organizes information. Algorithms determine the work
required to use it. Time and space complexity help narrow the options. Measurements on
representative workloads show whether a candidate meets the actual latency, throughput, and
memory targets.

## Example: selecting the next task

**Decision.** Use a binary max-heap for an in-memory priority queue. Higher numbers mean higher
priority. For equal priorities, run the task that arrived first.

**Workload.** New tasks arrive between dispatches. Inserting a task and removing the
highest-priority task are both frequent. The worker rarely needs to cancel a specific queued task or
list all tasks in priority order.

**Alternatives.** For `n` queued tasks, assume constant-time comparisons, an array with capacity
for the next task, and no requirement to preserve the order of an unsorted array.

| Representation | Insert | Remove highest priority | Where the work goes |
| --- | --- | --- | --- |
| Unsorted array | O(1) | O(n) | Scan for the maximum, then replace it with the last entry. |
| Sorted array, maximum last | O(n) | O(1) | Shift entries to keep the array sorted on insertion. |
| Binary max-heap | O(log n) | O(log n) | Restore heap order along one path after each change. |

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

For this website, start with the [SDR template](systems/0000-template.md) and follow the
[recording conventions](systems/README.md). The [API client and BFF request flow](systems/0001-api-client-and-bff-flow.md)
is an example where security boundaries drive the design.
