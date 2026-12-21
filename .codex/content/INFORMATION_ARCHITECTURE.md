# Placing SDR Website knowledge

Identify the audience before choosing a file. Update the existing authoritative page when one
exists, and link to it rather than duplicating details in multiple places. (Links to root `README`
and `docs/` files are target locations populated as the monorepo is scaffolded.)

| Question the reader needs answered                                            | Where to edit                                                                                  |
| ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| What works today and how do I run SDR Website workspaces locally?             | [README](../../README.md)                                                                      |
| What same-origin `/api/*` BFF endpoints, auth rules, and responses exist?     | [BFF API Reference](../../docs/architecture/bff-api.md)                                        |
| What are SDR's brand colors, typography, and CSS token names?                 | [Design System](../../docs/architecture/design-system.md)                                      |
| What does SDR mean, and how do data structures and algorithms inform design? | [What is a System Design Record?](../../docs/what-is-sdr.md)                                   |
| How does a system work, and why does its design fit the workload?             | [System Design Records](../../docs/systems/README.md)                                          |
| Why was a monorepo, Clerk, or BFF + Service Binding design choice made?       | [Architecture](../../docs/architecture/overview.md) and [ADRs](../../docs/decisions/README.md) |
| How do I configure Clerk, Service Bindings, and deploy on Cloudflare Workers? | [Deployment Guide](../../docs/setup/deployment.md)                                             |
| What comes next across marketing, accounts, API keys, and telemetry?          | [Roadmap](../../docs/roadmap.md)                                                               |
| What environment variables configure local dev and Workers bindings?          | [`.env.example`](../../.env.example) and [Deployment Guide](../../docs/setup/deployment.md)    |
| How should an agent work on a task in this repository?                        | [AGENTS.md](../../AGENTS.md) for common rules; `.codex/` for task guidance                     |

## Ownership checks

- Keep product decisions, BFF contracts, and roadmap plans in `docs/`, not buried in `.codex/`.
- Use `docs/systems/` (SDRs) to describe and justify the current design against its workload,
  constraints, and evidence. Preserve architectural decisions and their historical rationale in
  `docs/decisions/` (ADRs). Link related records.
- Distinguish the private package name (`@staleco/sdr-web`) from repository ownership (`staleco`).
- Keep SDR core DS&A reference content, CLI docs, and MCP docs in the `SDR` repository; link or
  reference them conceptually rather than duplicating them here.
- Keep real secrets, developer `.env*`/`.dev.vars` files, and machine-specific settings out of
  documentation and version control.
- When renaming or moving a doc, check incoming relative links across `README.md`, `docs/`,
  `AGENTS.md`, and `.codex/`.
