# SDR Website Documentation

Documentation index for **SDR Website** (`@staleco/sdr-web`).

Start with [What is a System Design Record?](what-is-sdr.md) for the product definition and a
worked example of justifying a design choice using data structures and algorithms.

## Architecture (`docs/architecture/`)

- [Architecture Overview](architecture/overview.md) — monorepo workspace boundaries, BFF + Cloudflare Service Binding design
- [Data Platform and Policy](architecture/data-platform.md) — proposed growth metrics, PostHog events, consent, retention and future reporting
- [BFF API Reference](architecture/bff-api.md) — `apps/dashboard` and `apps/admin` same-origin `/api/*` contracts, Clerk session rules, error envelopes
- [Design System](architecture/design-system.md) — shared Figma tokens, typography, brand assets and React components for both themes

## Systems (`docs/systems/`)

- [System Design Records (SDRs)](systems/README.md) — how each system works and why its design fits its workload and constraints
  - [SDR-0001: `api-client` & BFF Request Flow](systems/0001-api-client-and-bff-flow.md) — browser → `packages/api-client` → Hono BFF Worker → `SDR_API`

## Decisions (`docs/decisions/`)

- [Architecture Decision Records (ADRs)](decisions/README.md) — durable rationale, alternatives considered, and consequences

## Setup & Operations (`docs/setup/`)

- [Deployment Guide](setup/deployment.md) — Cloudflare Workers Static Assets, Clerk environment variables, Service Bindings, and rollbacks

## Planning

- [Features Matrix](FEATURES.md) — release-gated feature list across `v0.1`–`v1.0` and deferred capabilities
- [Roadmap](roadmap.md) — phased delivery plan across marketing, accounts, API keys, telemetry, and hardening
