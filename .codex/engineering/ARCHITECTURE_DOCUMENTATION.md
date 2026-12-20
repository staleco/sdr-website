# Documenting SDR Website architecture and migrations

Read [Architecture](../../apps/docs/architecture/overview.md),
[BFF API Reference](../../apps/docs/architecture/bff-api.md), and
[Roadmap](../../apps/docs/roadmap.md) (once scaffolded). Follow
[documentation style](../content/DOCUMENTATION_STYLE.md). Keep agent procedures in `.codex/` and
record product design decisions in SDR Website's `apps/docs/`.

## Choose the right record

- **Architecture overview ([apps/docs/architecture/overview.md](../../apps/docs/architecture/overview.md)):** explain the
  monorepo goal, workspace boundaries (`apps/marketing`, `apps/accounts`, `apps/dashboard`,
  `apps/admin`, `packages/style`, `packages/components`, `packages/api-client`), Clerk + thin Hono
  BFF + Cloudflare Service Binding design, and why reference content/CLI/MCP remain in the `SDR`
  repo.
- **Architecture Decision Records ([apps/docs/decisions/README.md](../../apps/docs/decisions/README.md)):**
  record durable architectural choices, alternatives considered, and consequences; supersede rather
  than silently rewriting past rationale.
- **BFF API Reference ([apps/docs/architecture/bff-api.md](../../apps/docs/architecture/bff-api.md)):** document live same-origin
  `/api/*` routes, Clerk auth expectations, request/response schemas, status codes, and example
  payloads.
- **Design System ([apps/docs/architecture/design-system.md](../../apps/docs/architecture/design-system.md)):** document SDR's CSS
  custom-property tokens in `packages/style`, shared React primitives in `packages/components`, and
  how they stay synchronized with the SDR Figma `Style` system.
- **Deployment Guide ([apps/docs/setup/deployment.md](../../apps/docs/setup/deployment.md)):** document Cloudflare
  Workers setup (`wrangler.jsonc`), Static Assets, Service Binding (`SDR_API`), Clerk domain/env
  configuration, and rollback procedures.
- **Roadmap ([apps/docs/roadmap.md](../../apps/docs/roadmap.md)):** track phased increments, dependencies
  on the `SDR` backend repo, and intentionally deferred capabilities.

## Check boundaries

Document which workspace owns each concern (`apps/marketing` for static public pages,
`apps/accounts` for the dedicated Clerk Auth static SPA, `apps/dashboard` for the user portal +
thin Hono BFF Worker, `apps/admin` for the isolated internal admin portal + Admin BFF Worker,
`packages/style` for framework-agnostic tokens/base styles/brand assets, `packages/components` for
React + CSS Module primitives, and `packages/api-client` for typed `/api/*` calls). Note forbidden
imports and dependencies (no `node:*` runtime imports or filesystem I/O in BFF Workers; no
React/Clerk/BFF imports in `packages/style`; no Clerk/BFF imports in `apps/marketing` or
`packages/components`; no BFF imports in `apps/accounts`; no `apps/*` imports from `packages/*`).

## For infrastructure or contract migrations

Separate structural refactors from BFF or SDR backend contract changes. Explain how to verify auth
and API parity, what changes for operators (Clerk keys, Worker secrets, Service Bindings, custom
domains), and how to roll back safely if a deployment or upstream SDR contract misbehaves.
