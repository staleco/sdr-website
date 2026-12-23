# SDR-NNNN: [Name the operation or flow]

- **Status:** Proposed
- **Last reviewed:** YYYY-MM-DD

## Problem and workload

Who initiates the operation, and what result do they need? Describe typical and peak
input sizes, request patterns, and the operation that dominates the cost.

## Constraints and assumptions

Which requirements must hold? Identify relevant limits on time, memory, consistency,
availability, or access. Label estimates and define the variables used below.

## Design and execution flow

1. Where does input enter, and which component validates it?
2. Which components read, transform, or store data? What must stay true at each step?
3. What does the caller receive, and which side effects can finish later?

Include a small diagram if it makes a boundary or ordering requirement clearer.

## Data structures, algorithms, and alternatives

Compare the chosen approach with a viable alternative for the same workload. Specify
whether costs are worst-case, average, or amortized. Explain the trade-off behind the choice.

| Approach | Operation | Time | Extra space | Assumptions |
| --- | --- | --- | --- | --- |
| [Chosen design] | [Operation] | [Cost] | [Cost] | [Conditions] |
| [Alternative] | [Same operation] | [Cost] | [Cost] | [Conditions] |

## Failure modes

What can fail or become stale? Describe the caller-visible effect, how to detect it,
and the recovery or fallback behavior.

## Evidence and validation

- **Correctness:** Link tests or fixtures and state which properties they verify.
- **Performance:** Separate derived bounds from measurements. For measured results,
  include the workload, environment, metric, and baseline. For predictions, describe
  the experiment that would confirm or disprove them.
- **Revisit when:** Identify the observable change that would make another design preferable.

## Related records

Link relevant ADRs, interface contracts, implementation files, and any record this replaces.

[System index](README.md)
