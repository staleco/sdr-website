# SDR-NNNN: System Name

- **Status:** Draft | Current | Superseded by [SDR-NNNN](NNNN-short-kebab-title.md)
- **Date:** YYYY-MM-DD
- **Owners:** Workspace(s) or team
- **Related ADRs:** [ADR-NNNN](../decisions/NNNN-short-kebab-title.md)

## Summary

Two or three sentences describing what the system does and who relies on it.

## Context & Scope

- **Problem:** What need this system serves.
- **In scope:** Components and behavior this record covers.
- **Out of scope:** Adjacent systems documented elsewhere (link them).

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

## Trade-offs & Alternatives

Describe the main trade-offs of the current design and alternatives considered. Link the ADR that
records the decision when one exists.

## Open Questions / Planned Evolution

- Planned changes, with roadmap or feature links.
- Unresolved questions.

## References

- Related ADRs, reference docs, source files, and tests.
