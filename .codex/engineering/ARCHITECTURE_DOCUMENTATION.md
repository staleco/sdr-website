# Documenting SDR Website architecture and migrations

Read [Architecture](../../docs/architecture.md), [BFF API Reference](../../docs/bff-api.md), and
[Roadmap](../../docs/roadmap.md) (once scaffolded). Follow
[documentation style](../content/DOCUMENTATION_STYLE.md). Keep agent procedures in `.codex/` and
record product design decisions in SDR Website's `docs/`.

## Choose the right record

- **Architecture page ([docs/architecture.md](../../docs/architecture.md)):** explain the
  monorepo goal, workspace boundaries (`apps/marketing`, `apps/accounts`, `packages/design-system`,
  `packages/api-client`), Clerk + thin Hono BFF + Cloudflare Service Binding design, and why
  reference content/CLI/MCP remain in the `SDR` repo.
- **BFF API Reference ([docs/bff-api.md](../../docs/bff-api.md)):** document live same-origin
  `/api/*` routes, Clerk auth expectations, request/response schemas, status codes, and example
  payloads.
- **Design System ([docs/design-system.md](../../docs/design-system.md)):** document SDR's CSS
  custom-property tokens and how `packages/design-system` stays synchronized with the `SDR` repo's
  brand palette.
- **Deployment Guide ([docs/deployment.md](../../docs/deployment.md)):** document Cloudflare
  Workers setup (`wrangler.jsonc`), Static Assets, Service Binding (`SDR_API`), Clerk domain/env
  configuration, and rollback procedures.
- **Roadmap ([docs/roadmap.md](../../docs/roadmap.md)):** track phased increments, dependencies
  on the `SDR` backend repo, and intentionally deferred capabilities.

## Check boundaries

Document which workspace owns each concern (`apps/marketing` for static public pages,
`apps/accounts` for the Clerk SPA + thin Hono BFF Worker, `packages/design-system` for tokens and
CSS Module primitives, `packages/api-client` for typed `/api/*` calls). Note forbidden imports and
dependencies (no `node:*` runtime imports or filesystem I/O in the BFF Worker; no Clerk/BFF
imports in `apps/marketing` or `packages/design-system`; no `apps/*` imports from `packages/*`).

## For infrastructure or contract migrations

Separate structural refactors from BFF or SDR backend contract changes. Explain how to verify auth
and API parity, what changes for operators (Clerk keys, Worker secrets, Service Bindings, custom
domains), and how to roll back safely if a deployment or upstream SDR contract misbehaves.
