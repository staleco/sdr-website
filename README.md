# SDR Website (`@staleco/sdr-web`)

Client monorepo for **SDR (Systems & Data Reference)** by Stale Co. Hosts the public marketing site,
dedicated Clerk auth app (`accounts.*`), authenticated user dashboard (`dashboard.*` — API keys,
scopes, usage telemetry, and settings), and isolated internal admin portal (`admin.*`). The SDR
DS&A/systems reference catalog, HTTP API, Go CLI, and MCP server live in the separate `SDR`
repository.

## Workspaces

| Workspace                                      | Package                       | Purpose                                                                           |
| ---------------------------------------------- | ----------------------------- | --------------------------------------------------------------------------------- |
| [`apps/marketing`](apps/marketing)             | `@staleco/sdr-marketing`      | Public static marketing site (React, Vite, TanStack Router, CSS Modules)          |
| [`apps/accounts`](apps/accounts)               | `@staleco/sdr-accounts`       | Dedicated Clerk Sign-In / Sign-Up static SPA (`accounts.*`)                       |
| [`apps/dashboard`](apps/dashboard)             | `@staleco/sdr-dashboard`      | Authenticated user dashboard + thin Web-standard Hono BFF Worker (`/api/*`)       |
| [`apps/admin`](apps/admin)                     | `@staleco/sdr-admin`          | Isolated internal admin portal + Admin Hono BFF Worker (`/api/admin/*`)           |
| [`packages/style`](packages/style)             | `@staleco/sdr-style`          | SDR CSS custom-property tokens, base styles, brand mark, and theme helpers        |
| [`packages/components`](packages/components)   | `@staleco/sdr-components`     | Shared React + CSS Module UI primitives built on `@staleco/sdr-style`             |
| [`packages/api-client`](packages/api-client)   | `@staleco/sdr-api-client`     | Typed HTTP clients and shared DTOs for same-origin `/api/*` BFF calls             |

## Requirements

- Node.js `>=22` (developed on Node `v24.20.0`)
- `pnpm` `12.5.1` (pinned in [`package.json`](package.json))

## Common commands

```bash
pnpm install        # Install workspace dependencies
pnpm lint           # Run Biome lint & formatting checks
pnpm typecheck      # Run strict TypeScript checks across workspaces
pnpm build          # Build all workspaces (also generates TanStack route trees)
pnpm test           # Run all workspace Vitest suites
pnpm dev            # Run marketing (5173), accounts (5174), dashboard (5175), admin (5176) locally
```

Copy [`.env.example`](.env.example) to local ignored env files (`.env.local` for browser `VITE_*`
vars, `.dev.vars` for Worker secrets) before testing live Clerk authentication.

## Commits & Versioning (Commitizen Python)

Conventional Commits and synchronized monorepo versioning are configured for Python Commitizen in
[`.cz.toml`](.cz.toml) using root [`package.json`](package.json) as the version provider across
all workspace manifests:

```bash
uvx --from commitizen cz commit                              # Interactive Conventional Commit
uvx --from commitizen cz check --rev-range origin/main..HEAD # Validate commit messages
uvx --from commitizen cz bump --dry-run                      # Preview SemVer bump & changelog
```

Using `uvx --from commitizen cz` avoids collisions with any global Node `cz` binary on `PATH`.

## Documentation

- [Documentation Index](apps/docs/README.md)
- [Architecture Overview](apps/docs/architecture/overview.md)
- [Architecture Decision Records (ADRs)](apps/docs/decisions/README.md)
- [BFF API Reference](apps/docs/architecture/bff-api.md)
- [Design System](apps/docs/architecture/design-system.md)
- [Deployment Guide](apps/docs/setup/deployment.md)
- [Features Matrix](apps/docs/FEATURES.md)
- [Roadmap](apps/docs/roadmap.md)
