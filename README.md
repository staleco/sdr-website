# SDR Website (`@staleco/sdr-web`)

Client monorepo for **SDR (Systems & Data Reference)** by Stale Co. Hosts the public marketing site
and the authenticated user accounts portal (Clerk sessions, SDR API key management, scopes, and
usage telemetry). The SDR DS&A/systems reference catalog, HTTP API, Go CLI, and MCP server live in
the separate `SDR` repository.

## Workspaces

| Workspace                                      | Package                       | Purpose                                                                      |
| ---------------------------------------------- | ----------------------------- | ---------------------------------------------------------------------------- |
| [`apps/marketing`](apps/marketing)             | `@staleco/sdr-marketing`      | Public static marketing site (React, Vite, TanStack Router, CSS Modules)     |
| [`apps/accounts`](apps/accounts)               | `@staleco/sdr-accounts`       | Authenticated accounts portal + thin Web-standard Hono BFF Worker (`/api/*`) |
| [`packages/style`](packages/style)                 | `@staleco/sdr-style`         | SDR CSS custom-property tokens, base styles, brand mark, and theme helpers   |
| [`packages/components`](packages/components)       | `@staleco/sdr-components`    | Shared React + CSS Module UI primitives built on `@staleco/sdr-style`        |
| [`packages/api-client`](packages/api-client)   | `@staleco/sdr-api-client`     | Typed HTTP client and shared DTOs for same-origin `/api/*` BFF calls         |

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
pnpm dev            # Run marketing (5173) and accounts + BFF Worker (5174) locally
```

Copy [`.env.example`](.env.example) to local ignored env files (`.env.local` for browser `VITE_*`
vars, `.dev.vars` for Worker secrets) before testing live Clerk authentication.

## Documentation

- [Documentation Index](docs/README.md)
- [Architecture Overview](docs/architecture/overview.md)
- [Architecture Decision Records (ADRs)](docs/decisions/README.md)
- [BFF API Reference](docs/architecture/bff-api.md)
- [Design System](docs/architecture/design-system.md)
- [Deployment Guide](docs/setup/deployment.md)
- [Roadmap](docs/roadmap.md)
