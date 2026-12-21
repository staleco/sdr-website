# 0001: Adopt `pnpm` + Turborepo Monorepo Separating Marketing and Accounts Apps

- **Status:** Accepted (Amended by [ADR-0007](0007-split-accounts-dashboard-and-admin-apps.md))
- **Date:** 2026-12-20

## Context

SDR ([System Design Record](../what-is-sdr.md)) hosts its reference dataset, authenticated
`/api/v1/*` HTTP API, Go + Charm CLI, and MCP server in the separate `SDR` repository. This
repository (`SDR-website`, private root `@staleco/sdr-web`) needs to serve two distinct client
surfaces:

1. A public, static marketing and product discovery site.
2. An authenticated user accounts portal for Clerk sessions, scoped SDR API key management, and
   usage telemetry.

Both surfaces must share SDR's brand palette, typography, and UI primitives while maintaining
strict security isolation between public pages and authenticated account tooling.

## Decision

Structure `SDR-website` as a `pnpm` workspaces + Turborepo monorepo with explicit workspace
boundaries:

- `apps/marketing` (`@staleco/sdr-marketing`) — public static site with zero Clerk SDK or BFF
  dependencies.
- `apps/accounts` (`@staleco/sdr-accounts`) — authenticated portal and its thin BFF Worker.
- Shared internal packages under `packages/*` (`style`, `components`, `api-client`) consumed by
  apps, never importing from `apps/*`.

Keep the SDR reference catalog, API, CLI, and MCP server in the `SDR` repository rather than
merging them into this checkout.

## Alternatives Considered

- **Single standalone Vite app (no Turborepo):** Simpler initial setup, but would either mix public
  marketing pages into the authenticated Clerk/BFF bundle or require duplicating shared tokens and
  components across separate repositories.
- **Combining marketing and accounts into one SPA:** Increases bundle size on public pages and
  blurs the trust boundary between unauthenticated content and Clerk/BFF code.
- **Merging `SDR-website` into the `SDR` backend repository:** Couples frontend release cadence,
  React/Vite dependencies, and marketing iterations with the backend API, CLI, and dataset repo.

## Consequences

### Positive

- Public marketing pages ship zero Clerk or BFF code and deploy independently of accounts.
- Turborepo caches `build`, `typecheck`, and `test` across workspaces while `pnpm` stays consistent
  with the `SDR` backend repo.
- Shared packages enforce one-way dependency boundaries (`apps/*` → `packages/*`).

### Trade-offs & Risks

- Adds light monorepo configuration (`pnpm-workspace.yaml`, `turbo.json`, per-workspace
  `package.json` and `tsconfig.json`).
- Cross-app navigation between marketing and accounts requires explicit URL configuration
  (`VITE_ACCOUNTS_URL`).

## References

- [Architecture](../architecture/overview.md)
- [README](../../README.md)
- [Roadmap](../roadmap.md)
