# SDR-NNNN: [Name the operation or flow]

- **Status:** Proposed
- **Last reviewed:** YYYY-MM-DD
- **Decision:** ADR-NNNN: Name the decision
- **Supersedes:** SDR-NNNN: Name the earlier record

> Copy this file to `NNNN-short-system-name.md` and delete the guidance. Keep one
> operation or flow in focus. Link the referenced ADR and earlier record. Delete the
> `Decision` line when no ADR applies and the `Supersedes` line unless this record
> replaces an earlier design. Use relative links from `docs/systems/`, for example
> [the BFF contract](../architecture/bff-api.md) and [client tests](../../packages/api-client/src/client.test.ts).
> See [Record a design](README.md#record-a-design) for numbering, status, and review rules.

## Problem and workload

Who starts the operation, and what result do they need? Give typical and peak input
sizes, the request pattern, and the operation that dominates cost. When traffic is unknown,
give the enforced limits or fixture sizes and label them as such.

## Constraints and assumptions

List the limits on time, memory, consistency, availability, and access. Define every
variable and unit used below, and label estimates.

## Design and execution flow

Describe where input enters and is validated, which components read, transform, or store
data, and what the caller receives. Name side effects that can finish later. Add a
diagram only when it clarifies a boundary or ordering requirement. Distinguish working
code from injected examples and [planned integrations](../roadmap.md).

## Data structures, algorithms, and alternatives

Name the data structures the design keeps in memory or storage and the algorithm behind
each dominant operation. Compare the chosen approach with a viable alternative:

| Approach | Operation | Time | Extra space | Assumptions |
| --- | --- | --- | --- | --- |
| [Chosen data structure or algorithm] | [Operation] | [Cost and class] | [Cost] | [Conditions] |
| [Alternative] | [Same operation] | [Cost and class] | [Cost] | [Conditions] |

State whether each cost is worst-case, average, expected, or amortized, and why the
trade-off fits. Extra space excludes the input and output the operation must process.
If no alternative was viable, name the rejected option and why instead of inventing a
weaker one.

## Failure modes

What can fail or become stale? For each case, give the caller-visible effect, how to
detect it, and the recovery or fallback behavior.

## Evidence and validation

- **Correctness:** Link tests or fixtures and state which properties they verify.
- **Performance:** Separate derived bounds from measurements. For measurements, give the
  workload, environment, metric, and baseline. For predictions, describe the experiment
  that would confirm or disprove them.
- **Revisit when:** Identify the observable change that would make another design preferable.

## Related records

Link relevant ADRs, interface contracts, implementation files, and any record this
replaces.

[System index](README.md#system-index)
