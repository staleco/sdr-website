# SDR Website Feature Matrix (Release-Gated)

This document tracks features across **SDR Website** (`apps/marketing`, `apps/email`, `apps/accounts`,
`apps/dashboard`, and `apps/admin`) gated by target release. Implementation sequencing lives in
[Roadmap](roadmap.md); durable technical decisions live in [ADRs](decisions/README.md).

## Release Gates

| Release | Milestone | Target Scope |
| ------- | --------- | ------------ |
| `v0.1`  | Public Marketing & Waitlist | Static marketing site (`apps/marketing`), Figma-synced Website design tokens, waitlist intake |
| `v0.2`  | Auth, Dashboard Gating & Admin | Clerk auth SPA (`apps/accounts`), `apps/dashboard` `GET /api/me` + gates, `apps/admin` waitlist ops |
| `v0.3`  | API Keys & Usage Telemetry | Scoped key minting/revocation (`/api/keys`), one-time reveal, aggregated telemetry (`/api/usage`) |
| `v1.0`  | Production Hardening | End-to-end verification, security headers, custom domains, Cloudflare Workers rollout |
| `Post-v1` | Future Capabilities | Deferred features requiring separate ADRs before implementation |

---

## `v0.1` — Public Marketing & Waitlist (`apps/marketing`, `apps/email`)

- [x] Static React + Vite + TanStack Router marketing shell decoupled from Clerk and BFF
- [x] Obsidian Dark & Archival Paper Light token system (`packages/style`) and primitives (`packages/components`)
- [x] Redesigned Signal-A × Format × Illoca homepage (`Website - Home` Figma sync) with Light/Dark parity
- [x] Public waitlist form with local validation and accessible feedback states
- [x] Optional [waitlist analytics](decisions/0009-waitlist-analytics.md) with consent controls and allowlisted PostHog delivery, disabled by default
- [x] [Waitlist intake](architecture/overview.md#waitlist-intake) with Node and SQLite locally, D1 in the Worker, duplicate-safe retries and rate limits
- [x] On-demand Turnstile challenge and server-side verification before each registration attempt reaches storage
- [x] [Confirmation receipts and removal](architecture/overview.md#waitlist-receipts-and-removal) with local previews, bounded retries, private unsubscribe links and internal retention operations
- [ ] Verify analytics provider settings and production activation separately
- [x] [Email verification API](architecture/overview.md#waitlist-email-verification), inbox feedback, resend limits and pending-request cleanup
- [x] Responsive verification and removal pages, verification and welcome emails, consented completion for new members and updated waitlist policies
- [x] [Production controls](setup/deployment.md#waitlist-operating-controls) for exact HTTPS origins, public intake, scheduled mail and cleanup during pauses
- [x] [Staging configuration](setup/deployment.md#waitlist-staging) with separate Worker targets, database and rate-limit settings, sender restrictions and offline checks
- [x] [Staging signup](setup/waitlist-readiness.md#staging-after-the-siteverify-fix) passed Siteverify, wrote a pending D1 request and delivered the verification email. The tester confirmed membership on the site.
- [x] [Tester-reported lifecycle](setup/waitlist-readiness.md#staging-after-the-siteverify-fix): welcome receipt, already-confirmed feedback, unsubscribe, re-registration and the verification loader
- [x] [Paused staging](setup/waitlist-readiness.md#baseline-and-paused-staging-a1-and-a21): anonymous Access challenges, synthetic private links through fresh login, empty queues and scheduled maintenance
- [x] [Marketing accessibility](setup/waitlist-readiness.md#browser-and-accessibility-checks-a3): skip link, private-page titles, footer motion controls, neutral waitlist wording and unavailable feedback
- [x] Offline checks for [resend and abuse controls](setup/waitlist-readiness.md#resend-limits-and-abuse-prevention-a23) and [retention and delivery recovery](setup/waitlist-readiness.md#exercise-failure-and-recovery)
- [ ] Complete [staging acceptance](setup/waitlist-readiness.md#controlled-staging-test), including the [deferred lifecycle retest](setup/waitlist-readiness.md#follow-one-address-through-the-lifecycle) with browser, D1, queue and inbox evidence
- [ ] **Public intake blocked:** meet the [production launch criteria](setup/waitlist-readiness.md#production-activation) and verify the authorized production lifecycle
- [x] Public capabilities & optional external documentation handoff (`Docs ↗` via `VITE_DOCS_URL` with `/capabilities` fallback and consented `marketing_docs_clicked`, plus `Sign In` via `VITE_ACCOUNTS_URL`)

## `v0.2` — Auth, Dashboard Gating & Admin (`apps/accounts`, `apps/dashboard`, `apps/admin`)

- [x] Dedicated static Clerk Auth SPA (`apps/accounts`) with origin-allowlisted post-login redirects
- [x] Thin Web-standard Hono BFF Workers (`apps/dashboard` `GET /api/health` & `/api/me`; `apps/admin` `GET /api/health` & `/api/admin/me`)
- [x] Clerk sign-in, sign-up, and signed-in account menu in `apps/accounts`
- [x] [Dashboard root guard](../apps/dashboard/src/routes/__root.tsx) checks the Clerk session before loading protected routes
- [x] `GET /api/me` integration with `SDR_API` over Cloudflare Service Binding (offline): enriches `{ userId, account }` when bound and returns `{ userId }` while unbound
- [x] Fail-closed non-active account gates in `apps/dashboard` (offline): gates `waitlisted`, `inactive`, and `suspended` accounts from `GET /api/me` before child routes
- [ ] Confirm upstream `SDR` backend `/internal/accounts/me` contract and verify live `SDR_API` membership gating in production
- [x] [Dashboard Settings and Accounts identity management](architecture/overview.md#settings-and-identity-management) screens
- [ ] Verify live identity changes, reverification and OAuth returns; connect SDR account deletion after the backend contract is available
- [x] [Admin waitlist management](architecture/overview.md#waitlist-administration) with server-side authorization, optional invitations, double opt-in and removal
- [x] [Manual production workflow](setup/deployment-github.md#deployment-choices) for Marketing, Email, Accounts, Dashboard and Admin with origin checks, header audits, and generated Worker validation for both BFFs (staging removed for MVP; returning post-MVP)
- [x] Document the [B1 integration review](setup/shared-auth-readiness.md) and [proposed ownership boundaries](decisions/0015-shared-authentication.md)
- [x] [B2.1](setup/shared-auth-readiness.md#offline-acceptance): check matching Clerk user and session claims in both Workers and return non-cacheable identity responses
- [x] [B2.2](setup/shared-auth-readiness.md#offline-acceptance): upgrade both Workers to Clerk backend 3.41.0 and verify session-only authentication offline
- [x] [B2.3](setup/shared-auth-readiness.md#offline-acceptance): require the configured issuer and each Worker's own origin, and reject ambiguous credentials
- [x] [B2.4 (offline)](setup/shared-auth-readiness.md#offline-acceptance): verify JWKS key rotation, bounded retries, pending-request session cancellation, link contracts and Marketing waitlist independence; live revocation delay remains a staging check
- [ ] Agree on named destinations, isolated environments and revocation policy with `staleco/auth`. SDR-specific Clerk DNS activation and authentication Worker provisioning are paused.
- [ ] Implement and [verify shared sign-in](setup/shared-auth-readiness.md#offline-acceptance), identity management and independent BFF authorization
- [ ] Validate [staging handoffs](setup/shared-auth-readiness.md#controlled-staging), Admin Access and the environment-matched [waitlist binding](setup/waitlist-readiness.md#staging-authentication)
- [ ] Complete [production migration and rollback checks](setup/shared-auth-readiness.md#production-and-retirement) before retiring `apps/accounts`
- [x] [Admin account status controls (offline)](architecture/overview.md#admin-account-status-controls) at `/accounts` with `POST /api/admin/accounts/search` and `POST /api/admin/accounts/status` (`503` fallback while `SDR_API` is unbound)
- [ ] Verify Cloudflare Access and private waitlist binding in production; confirm upstream `SDR` backend `/internal/admin/accounts/*` contract and live `SDR_API` binding before activating account status controls

## `v0.3` — SDR API Keys & Usage Telemetry (`apps/dashboard`, Proposed in [ADR-0006](decisions/0006-accounts-dashboard-scope-and-modules.md))

- [x] **Access & Quota Strip (offline):** Overview, Usage, and Settings surfaces wired to `GET /api/me` and `GET /api/usage` (`503` fallback while `SDR_API` is unbound)
- [x] **API Key Inventory (`GET /api/keys`, offline):** BFF route, `api-client` validation, and `/keys` session-scoped TanStack Query wiring (`503` fallback while `SDR_API` is unbound)
- [x] **Mint Scoped Key (`POST /api/keys`, offline):**
  - BFF route, `api-client` validation, and `/keys/new` non-blocking invalidation (`cli:read`, `api:read`, `mcp:connect`; `30d`, `90d`, `180d`, `366d`, `never`; `no-store` one-time secret response)
  - One-time in-memory secret reveal via component state only (never persisted to TanStack Query cache, `localStorage`, `sessionStorage`, cookies, or logs)
- [x] **Revoke Key (`DELETE /api/keys/:id`, offline):** BFF route, `api-client` validation, and `/keys` revocation dialog + `apiKeyKeys` / `usageKeys` query invalidation
- [x] **Usage Telemetry (`GET /api/usage?window=24h|7d|30d`, offline):** BFF route, `api-client` validation, and `/usage` + Overview window-switching queries (`24h`/`7d`/`30d` series, surface breakdown, quota, per-key totals)
- [x] **In-Flow Quick Connect:** copyable Go CLI login and MCP server (`POST /mcp`) configuration snippets with placeholder tokens (wired on Overview and key creation screens)
- [x] **Dashboard Analytics, Feature Flags & Experiments (offline):** opt-in consent store, `Settings` controls (`VITE_DASHBOARD_ANALYTICS="true"`, off by default), `QuickConnect` events, and `POST /api/analytics` BFF relay with opaque HMAC-SHA256 IDs per [ADR-0008](decisions/0008-posthog-analytics-and-data-policy.md)
- [ ] Confirm upstream `SDR` backend `/internal/keys` and `/internal/usage` contracts, live `SDR_API` Service Binding, and PostHog [data platform safeguards](architecture/data-platform.md) before `v0.3` activation

## `v1.0` — Production Hardening

- [ ] End-to-end browser tests (Playwright, deferred) covering auth guards, waitlist gating, key creation/reveal/revocation, and usage views
- [x] Security headers, CSP generation, and offline CI bundle-hygiene audit (`_headers` via Vite builds for static apps, API security headers on Dashboard, Admin, and Email Workers, and `deployment.ts --check-hardening` in PR builds); live browser/deployed header verification and BFF fail-closed live checks remain open before `v1.0`
- [ ] Security header audit, CSP review, and BFF fail-closed verification (live staging & production)
- [ ] Production Marketing, Dashboard and Admin domains, the agreed authentication host, Clerk production keys, Cloudflare Access on `admin.*`, and `SDR_API` Service Binding verification per [Deployment Guide](setup/deployment.md)

## `Post-v1` — Explicitly Deferred (Future ADRs Required)

- [ ] **Dedicated staging environment (post-MVP)** — restore isolated `env.staging` Wrangler targets, `sdr-staging` GitHub Environment, and pre-production Cloudflare staging Workers once the MVP is live
- [ ] **SDR Skill for AI Agents** — distributable agent skill (installation guide, quickstart, and skill bundle/CLI handoff) that teaches coding agents how to query and apply System Design Records consistently alongside the MCP server
- [ ] **Per-request query logs** — searchable individual API/MCP request history, latency traces, and payload inspection
- [ ] **User-authored System Design Records** — creating, versioning, and storing private user-owned SDR documents inside `apps/dashboard`
- [ ] **Paid tiers & billing** — Stripe checkout, invoicing, and self-serve quota upgrades beyond the planned free tier
- [ ] **Teams & organization RBAC** — multi-member workspaces, shared API keys, and role-based permissions
- [ ] **In-portal reference reading** — browsing SDR catalog content remains in the Docs site, Go CLI, and MCP clients per [ADR-0001](decisions/0001-monorepo-and-workspace-boundaries.md)
