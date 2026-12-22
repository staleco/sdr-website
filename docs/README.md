# SDR Website Documentation

Documentation index for **SDR Website** (`@staleco/sdr-web`).

Start with [What is a System Design Record?](what-is-sdr.md) for the product definition and a
worked example of justifying a design choice using data structures and algorithms.

## Architecture (`docs/architecture/`)

- [Architecture Overview](architecture/overview.md) — monorepo workspace boundaries, BFF + Cloudflare Service Binding design
- [Data Platform and Policy](architecture/data-platform.md) — proposed growth metrics, PostHog events, consent, retention and future reporting
- [BFF API Reference](architecture/bff-api.md) — `apps/dashboard` and `apps/admin` same-origin `/api/*` contracts, Clerk session rules, error envelopes
- [Design System](architecture/design-system.md) — shared Figma tokens, typography, brand assets and React components for both themes

## Legal copy

| Policy | Waitlist website | Launch review |
| --- | --- | --- |
| Privacy | [Privacy Policy](legal/waitlist/privacy-policy.md) | [Privacy Policy](legal/launch/privacy-policy.md) |
| Terms | [Terms of Service](legal/waitlist/terms-of-service.md) | [Terms of Service](legal/launch/terms-of-service.md) |
| Cookies | [Cookie Policy](legal/waitlist/cookie-policy.md) | [Cookie Policy](legal/launch/cookie-policy.md) |
| Acceptable use | Covered by the waitlist terms | [Acceptable Use Policy](legal/launch/acceptable-use-policy.md) |

The marketing routes import only the waitlist files at build time. Edit the Markdown directly:
use one `#` title, one summary paragraph, then unique `##` headings and plain paragraphs
separated by blank lines. The [reader](../apps/marketing/src/components/LegalDocument.tsx)
renders text, not HTML or inline Markdown. See the [publication checks](setup/deployment.md#legal-publication)
before switching documents.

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

## Contributing

Conventional Commits and synchronized monorepo versioning use Python Commitizen configured in
[`.cz.toml`](../.cz.toml) with root [`package.json`](../package.json) as the version provider
across all workspace manifests:

```bash
uvx --from commitizen cz commit                              # Interactive Conventional Commit
uvx --from commitizen cz check --rev-range origin/main..HEAD # Validate commit messages
uvx --from commitizen cz bump --dry-run                      # Preview SemVer bump & changelog
```

Using `uvx --from commitizen cz` avoids collisions with any global Node `cz` binary on `PATH`.
