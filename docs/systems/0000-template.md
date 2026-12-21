# SDR-NNNN: System Name

- **Status:** Draft | Current | Superseded by [SDR-NNNN](NNNN-short-kebab-title.md)
- **Date:** YYYY-MM-DD
- **Owners:** Workspace(s) or team
- **Related ADRs:** [ADR-NNNN](../decisions/NNNN-short-kebab-title.md)

## Summary

State the design decision, who relies on it, and the main reason it fits the problem.

## Context & Scope

- **Problem:** What need this system serves.
- **In scope:** Components and behavior this record covers.
- **Out of scope:** Adjacent systems documented elsewhere (link them).

## Workload & Constraints

Identify the frequent or costly operations, typical and peak input sizes, and relevant limits
on latency, throughput, memory, cost, or correctness. Label assumptions and unknowns.

## Design Justification & Alternatives

Compare the chosen design with viable alternatives under the same assumptions. Explain which
constraint drove the choice, what the design gives up, and when another option would be better.
Link related ADRs for architectural context.

## Performance Evidence

Where performance matters, explain how the data structures and algorithms affect the critical
operations. State time and space costs and distinguish worst-case, average, or amortized bounds.
Separate predictions from measurements. Link benchmarks with their workload and environment,
or describe how to test the prediction. If another constraint dominates, explain how to verify it.

## Components

| Component | Owner (workspace / repo) | Responsibility |
| --------- | ------------------------ | -------------- |
| Example   | `apps/example`           | What it does   |

## Data Flow

```mermaid
sequenceDiagram
    participant A as Caller
    participant B as Service
    A->>B: Request
    B-->>A: Response
```

1. Numbered walkthrough of the primary path.
2. Note where validation, authentication, and authorization happen.

## Contracts

Summarize interfaces, payload shapes, and status codes. Link to the authoritative reference instead
of duplicating full schemas.

## Failure Modes

| Failure | Detection | Behavior |
| ------- | --------- | -------- |
| Example | How it is noticed | How the system fails safely |

Mark failure handling that is not yet implemented as **planned**.

## Security Considerations

- Trust boundaries and where untrusted input enters.
- Secrets, bindings, and where they are allowed to live.
- Authentication and authorization enforcement points.

## Open Questions / Planned Evolution

- What change in workload, constraints, or observed behavior would warrant revisiting the decision?
- Planned changes, with roadmap or feature links.
- Unresolved questions.

## References

- Related ADRs, reference docs, source files, and tests.
