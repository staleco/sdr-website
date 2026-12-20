# SDR Website Documentation

Documentation index for **SDR Website** (`@staleco/sdr-web`).

## Architecture (`apps/docs/architecture/`)

- [Architecture Overview](architecture/overview.md) — monorepo workspace boundaries, BFF + Cloudflare Service Binding design
- [BFF API Reference](architecture/bff-api.md) — `apps/dashboard` and `apps/admin` same-origin `/api/*` contracts, Clerk session rules, error envelopes
- [Design System](architecture/design-system.md) — Figma-synced Obsidian Dark & Archival Paper Light tokens, typography trio, and UI primitives

## Decisions (`apps/docs/decisions/`)

- [Architecture Decision Records (ADRs)](decisions/README.md) — durable rationale, alternatives considered, and consequences

## Setup & Operations (`apps/docs/setup/`)

- [Deployment Guide](setup/deployment.md) — Cloudflare Workers Static Assets, Clerk environment variables, Service Bindings, and rollbacks

## Planning

- [Features Matrix](FEATURES.md) — release-gated feature list across `v0.1`–`v1.0` and deferred capabilities
- [Roadmap](roadmap.md) — phased delivery plan across marketing, accounts, API keys, telemetry, and hardening
