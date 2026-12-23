# System Design Records (SDRs)

This directory holds System Design Records for **SDR Website** (`@staleco/sdr-web`).

## SDRs vs. ADRs

- **[System Design Record (SDR)](../what-is-sdr.md):** explains how a system works and justifies
  its design against the workload, constraints, and alternatives. Update it in place as the system
  evolves, including the evidence and assumptions that support the current design.
- **[Architecture Decision Record (ADR)](../decisions/README.md):** preserves an architectural
  choice, the alternatives considered, and the consequences at the time of the decision. New ADRs
  supersede old ones.

Link related ADRs for architectural context. In the SDR, explain how those decisions affect the
system's behavior and which trade-offs matter for its current workload.

## Index

| ID | System | Status | Date |
| -- | ------ | ------ | ---- |
| [0001](0001-api-client-and-bff-flow.md) | `api-client` and BFF request flow (browser → BFF Worker → `SDR_API`) | Current | 2026-12-20 |
| [0002](0002-waitlist-and-transactional-email.md) | Waitlist and transactional email (double opt-in, administration and delivery) | Current | 2026-12-23 |

## Adding or updating a record

1. Copy [`0000-template.md`](0000-template.md) to `NNNN-short-kebab-title.md` using the next
   sequential four-digit number.
2. Check the design against the code. Mark unimplemented behavior as **planned** and distinguish
   measured results from estimates and complexity analysis.
3. Add the record to the index table above.
4. Update the record alongside code changes to the system it describes. When a system is replaced,
   mark the old record `Superseded by NNNN` instead of deleting it.
