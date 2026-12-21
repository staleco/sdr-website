# System Design Records (SDRs)

This directory holds System Design Records for **SDR Website** (`@staleco/sdr-web`).

## SDRs vs. ADRs

- **SDR (System Design Record):** describes **how a system works now**—components, data flow,
  contracts, failure modes, and security boundaries. Update it in place as the system evolves.
- **ADR ([`../decisions/`](../decisions/README.md)):** records **why a decision was made**, with
  alternatives and consequences. ADRs are not rewritten; new ADRs supersede old ones.

An SDR should link the ADRs that justify its design rather than repeating their rationale.

## Index

| ID | System | Status | Date |
| -- | ------ | ------ | ---- |
| [0001](0001-api-client-and-bff-flow.md) | `api-client` and BFF request flow (browser → BFF Worker → `SDR_API`) | Current | 2026-12-20 |

## Adding or updating a record

1. Copy [`0000-template.md`](0000-template.md) to `NNNN-short-kebab-title.md` using the next
   sequential four-digit number.
2. Fill in every section from the actual code, marking unimplemented behavior as **planned**.
3. Add the record to the index table above.
4. Update the record alongside code changes to the system it describes. When a system is replaced,
   mark the old record `Superseded by NNNN` instead of deleting it.
