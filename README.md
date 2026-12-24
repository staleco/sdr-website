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
| [`apps/email`](apps/email) | `@staleco/sdr-email` | [Transactional email](docs/architecture/overview.md#transactional-email), waitlist verification, invitations, receipts and removal (Hono, D1; [intake and dispatch](docs/setup/deployment.md#waitlist-operating-controls) default to off) |
| [`apps/accounts`](apps/accounts) | `@staleco/sdr-accounts` | Static Clerk sign-in, sign-up and [identity management](apps/accounts/src/manage) SPA (`accounts.*`) |
| [`apps/dashboard`](apps/dashboard) | `@staleco/sdr-dashboard` | Authenticated portal including [Settings](apps/dashboard/src/settings) + thin Web-standard Hono BFF Worker (`/api/*`) |
| [`apps/admin`](apps/admin) | `@staleco/sdr-admin` | Isolated internal admin portal + Admin Hono BFF Worker (`/api/admin/*`) |
| [`packages/style`](packages/style) | `@staleco/sdr-style` | SDR CSS custom-property tokens, base styles, brand mark, and theme helpers |
| [`packages/components`](packages/components) | `@staleco/sdr-components` | Shared React primitives and a `/marketing` collection built on SDR styles |
| [`packages/api-client`](packages/api-client) | `@staleco/sdr-api-client` | Typed HTTP clients and shared DTOs for same-origin `/api/*` BFF calls |
| [`packages/bff-auth`](packages/bff-auth) | `@staleco/sdr-bff-auth` | Server-only Clerk session verification for Dashboard and Admin, with [per-Worker trust settings](docs/setup/deployment.md#local-commands) |
| [`packages/dev-runtime`](packages/dev-runtime) | `@staleco/sdr-dev-runtime` | Vite-config helpers that pick the local BFF runtime (`workerd` or Node) for dashboard and admin |

## Documentation

| Page | What it covers |
| --- | --- |
| [Documentation index](docs/README.md) | Entry point for architecture, legal, systems, setup, and planning docs |
| [What is a System Design Record?](docs/what-is-sdr.md) | Product definition and a worked design-choice example |
| [Architecture overview](docs/architecture/overview.md) | Workspace boundaries and the BFF + Cloudflare Service Binding design |
| [System Design Records](docs/systems/README.md#system-index) | Website workloads, design alternatives, failure modes, and evidence |
| [Public waitlist](docs/systems/0002-waitlist-and-transactional-email.md) | Double opt-in and removal, with separate records for [delivery](docs/systems/0003-transactional-email-dispatch.md) and [administration](docs/systems/0004-waitlist-administration.md) |
| [Architecture Decision Records](docs/decisions/README.md) | Durable rationale, alternatives, and consequences |
| [BFF API reference](docs/architecture/bff-api.md) | Same-origin `/api/*` contracts, Clerk session rules, error envelopes |
| [Design system](docs/architecture/design-system.md) | Figma-synced tokens, typography, brand assets, and React components |
| [Deployment guide](docs/setup/deployment.md) | Cloudflare Workers Static Assets, Clerk env vars, bindings, rollbacks |
| [Cloudflare deployment setup](docs/setup/deployment-cloudflare.md) | Staging domain, token permissions, D1 and verification |
| [Deploy from GitHub Actions](docs/setup/deployment-github.md) | GitHub Environments, manual deployment and troubleshooting |
| [Waitlist troubleshooting](docs/setup/waitlist-troubleshooting.md) | Trace a failed signup from browser challenge through inbox delivery |
| [Waitlist readiness](docs/setup/waitlist-readiness.md) | Staging evidence, acceptance checklist and production prerequisites |
| [Features matrix](docs/FEATURES.md) | Release-gated feature list across `v0.1`–`v1.0` |
| [Roadmap](docs/roadmap.md) | Phased delivery across marketing, accounts, API keys, telemetry, hardening |

## Related repositories

The separate `SDR` repository owns the SDR DS&A/systems reference catalog, the authenticated
`/api/v1/*` HTTP API, the Go CLI, and the MCP server. This repository consumes them and does not
contain that catalog or API implementation.

## License

Proprietary. Copyright © 2026 Stale Co. All rights reserved. See [LICENSE](LICENSE).
