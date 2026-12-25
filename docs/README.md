# SDR Website Documentation

Documentation index for **SDR Website** (`@staleco/sdr-web`).

Start with [What is a System Design Record?](what-is-sdr.md) for the product definition and a
worked example of justifying a design choice using data structures and algorithms.

## Architecture (`docs/architecture/`)

- [Architecture Overview](architecture/overview.md) — monorepo workspace boundaries, BFF + Cloudflare Service Binding design
- [Transactional email](architecture/overview.md#transactional-email) — shared sender, waitlist operations and the future account notification contract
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

Use the [system index](systems/README.md#system-index) to find a design, its implementation
status, and the evidence behind it. To contribute, follow the
[recording conventions](systems/README.md#record-a-design) and copy the [template](systems/0000-template.md).

- **Public site:** [waitlist membership](systems/0002-waitlist-and-transactional-email.md),
  [mail dispatch](systems/0003-transactional-email-dispatch.md), [analytics consent](systems/0009-analytics-consent.md)
- **Access and administration:** [BFF requests](systems/0001-api-client-and-bff-flow.md),
  [waitlist administration](systems/0004-waitlist-administration.md),
  [account status controls](systems/0013-admin-account-status-controls.md),
  [sign-in returns](systems/0005-authentication-and-redirects.md), [session isolation](systems/0006-dashboard-session-isolation.md)
- **Dashboard and Accounts:** [key lifecycle UI](systems/0007-api-key-lifecycle.md),
  [usage summaries](systems/0008-usage-aggregation.md), [account management](systems/0010-account-management.md),
  [membership gating and analytics](systems/0012-dashboard-membership-and-analytics.md),
  [theme synchronization](systems/0011-theme-synchronization.md)

## Decisions (`docs/decisions/`)

- [Architecture Decision Records (ADRs)](decisions/README.md) — durable rationale, alternatives considered, and consequences
- [Proposed shared authentication](decisions/0015-shared-authentication.md) — Stale Co. identity and SDR product access

## Setup & Operations (`docs/setup/`)

- [Deployment Guide](setup/deployment.md) — Cloudflare Workers Static Assets, Clerk environment variables, Service Bindings, and rollbacks
- [Cloudflare deployment setup](setup/deployment-cloudflare.md) — staging domain, deployment token, D1 migrations and live checks
- [Deploy from GitHub Actions](setup/deployment-github.md) — GitHub Environments, manual Marketing and Email deployments, and troubleshooting
- [Waitlist troubleshooting](setup/waitlist-troubleshooting.md) — browser symptoms, response codes, Siteverify, D1 and missing mail
- [Waitlist readiness](setup/waitlist-readiness.md) — dated staging evidence, controlled testing and production prerequisites
- [Shared authentication readiness](setup/shared-auth-readiness.md) — proposed web returns, session checks, migration and rollback

## Planning

- [Features Matrix](FEATURES.md) — release-gated feature list across `v0.1`–`v1.0` and deferred capabilities
- [Roadmap](roadmap.md) — phased delivery plan across marketing, accounts, API keys, telemetry, and hardening
