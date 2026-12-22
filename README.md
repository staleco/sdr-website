<p align="center">
  <img src="packages/style/src/assets/brand-mark.svg" width="72" height="72" alt="SDR brand mark" />
</p>

<h1 align="center">SDR Website</h1>

<p align="center">Public site and account portal for <strong>SDR (System Design Record)</strong> by Stale Co.</p>

<p align="center">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white" />
  <img alt="React" src="https://img.shields.io/badge/React-61DAFB?style=flat-square&logo=react&logoColor=20232A" />
  <img alt="Vite" src="https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white" />
  <img alt="TanStack Router" src="https://img.shields.io/badge/TanStack_Router-FF4154?style=flat-square" />
  <img alt="TanStack Query" src="https://img.shields.io/badge/TanStack_Query-FF4154?style=flat-square" />
  <img alt="Clerk" src="https://img.shields.io/badge/Clerk-6C47FF?style=flat-square" />
  <img alt="Hono" src="https://img.shields.io/badge/Hono-E36002?style=flat-square&logo=hono&logoColor=white" />
  <img alt="Cloudflare Workers" src="https://img.shields.io/badge/Cloudflare_Workers-F38020?style=flat-square&logo=cloudflare&logoColor=white" />
  <img alt="pnpm" src="https://img.shields.io/badge/pnpm-F69220?style=flat-square&logo=pnpm&logoColor=white" />
  <img alt="Turborepo" src="https://img.shields.io/badge/Turborepo-EF4444?style=flat-square" />
  <img alt="Biome" src="https://img.shields.io/badge/Biome-60A5FA?style=flat-square" />
</p>

<p align="center">
  <a href="https://sdr.staleco.com">Website</a> ·
  <a href="https://sdr.staleco.com/#waitlist">Waitlist</a> ·
  <a href="docs/README.md">Documentation</a>
</p>

<p align="center">Phase 2 implemented · unreleased (<code>v0.0.0</code>) · see the <a href="docs/roadmap.md">roadmap</a>.</p>

Client monorepo (`@staleco/sdr-web`) for **SDR (System Design Record)** by Stale Co., covering the
public marketing site, Accounts, Dashboard, and Admin.

## Workspaces

| Workspace | Package | Purpose |
| --- | --- | --- |
| [`apps/marketing`](apps/marketing) | `@staleco/sdr-marketing` | Public static marketing site (React, Vite, TanStack Router, CSS Modules) |
| [`apps/waitlist`](apps/waitlist) | `@staleco/sdr-waitlist` | Waitlist email verification, receipts and removal (Hono, D1; local intake only) |
| [`apps/accounts`](apps/accounts) | `@staleco/sdr-accounts` | Dedicated Clerk Sign-In / Sign-Up static SPA (`accounts.*`) |
| [`apps/dashboard`](apps/dashboard) | `@staleco/sdr-dashboard` | Authenticated user dashboard + thin Web-standard Hono BFF Worker (`/api/*`) |
| [`apps/admin`](apps/admin) | `@staleco/sdr-admin` | Isolated internal admin portal + Admin Hono BFF Worker (`/api/admin/*`) |
| [`packages/style`](packages/style) | `@staleco/sdr-style` | SDR CSS custom-property tokens, base styles, brand mark, and theme helpers |
| [`packages/components`](packages/components) | `@staleco/sdr-components` | Shared React primitives and a `/marketing` collection built on SDR styles |
| [`packages/api-client`](packages/api-client) | `@staleco/sdr-api-client` | Typed HTTP clients and shared DTOs for same-origin `/api/*` BFF calls |
| [`packages/dev-runtime`](packages/dev-runtime) | `@staleco/sdr-dev-runtime` | Vite-config helpers that pick the local BFF runtime (`workerd` or Node) for dashboard and admin |

## Quick start

### Requirements

- Node.js `>=22` (developed on Node `v24.20.0`)
- `pnpm` `12.5.1` (pinned in [`package.json`](package.json))
- The bundled `workerd` runtime requires macOS `13.5+` or Linux with glibc `2.35+`

### Commands

```bash
pnpm install        # Install workspace dependencies
pnpm lint           # Run Biome lint & formatting checks
pnpm typecheck      # Run strict TypeScript checks across workspaces
pnpm build          # Build all workspaces (also generates TanStack route trees)
pnpm test           # Run all workspace Vitest suites
pnpm dev            # Run marketing (5173), accounts (5174), dashboard (5175), admin (5176) locally
```

Copy [`.env.example`](.env.example) to root `.env.local` for the browser `VITE_*` variables and to
`apps/<app>/.dev.vars` for Worker secrets. Only `VITE_*` values reach the client; the
[deployment guide](docs/setup/deployment.md) lists what each app needs.

## Running locally

| App | Port | Needs |
| --- | --- | --- |
| Marketing + waitlist | 5173 | Node for [local intake](docs/setup/deployment.md#local-waitlist-intake); Turnstile test keys by default |
| Accounts | 5174 | `VITE_CLERK_PUBLISHABLE_KEY`, `VITE_DASHBOARD_URL` |
| Dashboard | 5175 | `VITE_ACCOUNTS_URL` for sign-in and sign-out; the Clerk user must pass `GET /api/me` |
| Admin | 5176 | The same Clerk instance plus the `ADMIN_USER_IDS` allowlist; [local waitlist management](docs/setup/deployment.md#local-waitlist-administration) uses Node |

The public waitlist form is at [sdr.staleco.com/#waitlist](https://sdr.staleco.com/#waitlist).
`pnpm dev` runs the dashboard and admin BFFs on `workerd` where the host supports it and falls back
to Node elsewhere; set `SDR_DEV_RUNTIME=workerd` or `SDR_DEV_RUNTIME=node` to force either.
Per-app variables, bindings, deploy steps, waitlist verification, mail previews, and analytics are
in the [deployment guide](docs/setup/deployment.md).

## Commits and versioning

Conventional Commits and synchronized monorepo versioning use Python Commitizen configured in
[`.cz.toml`](.cz.toml). Start an interactive Conventional Commit:

```bash
uvx --from commitizen cz commit
```

Check and bump commands are in [Contributing](docs/README.md#contributing).

## Documentation

| Page | What it covers |
| --- | --- |
| [Documentation index](docs/README.md) | Entry point for architecture, legal, systems, setup, and planning docs |
| [What is a System Design Record?](docs/what-is-sdr.md) | Product definition and a worked design-choice example |
| [Architecture overview](docs/architecture/overview.md) | Workspace boundaries and the BFF + Cloudflare Service Binding design |
| [Architecture Decision Records](docs/decisions/README.md) | Durable rationale, alternatives, and consequences |
| [BFF API reference](docs/architecture/bff-api.md) | Same-origin `/api/*` contracts, Clerk session rules, error envelopes |
| [Design system](docs/architecture/design-system.md) | Figma-synced tokens, typography, brand assets, and React components |
| [Deployment guide](docs/setup/deployment.md) | Cloudflare Workers Static Assets, Clerk env vars, bindings, rollbacks |
| [Features matrix](docs/FEATURES.md) | Release-gated feature list across `v0.1`–`v1.0` |
| [Roadmap](docs/roadmap.md) | Phased delivery across marketing, accounts, API keys, telemetry, hardening |

## Related repositories

The separate `SDR` repository owns the SDR DS&A/systems reference catalog, the authenticated
`/api/v1/*` HTTP API, the Go CLI, and the MCP server. This repository consumes them and does not
contain that catalog or API implementation.
