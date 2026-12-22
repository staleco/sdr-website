# SDR Website Roadmap

## Phase 1 — Monorepo Scaffold (Implemented)

- `pnpm` + Turborepo monorepo with root Biome and strict TypeScript config.
- Shared `--sdr-*` style foundations (`packages/style`) and CSS Module UI primitives
  (`packages/components`), initially scaffolded together and refactored into separate packages.
- `packages/api-client` typed same-origin `/api/*` client and `ApiError`.
- `apps/marketing` static React + Vite + TanStack Router shell with `wrangler.jsonc`.
- `apps/accounts` dedicated Clerk Auth SPA (`accounts.<domain>`) with origin-allowlisted post-login redirects.
- `apps/dashboard` React + Vite + TanStack Router + TanStack Query + Clerk portal and thin
  Web-standard Hono BFF Worker (`GET /api/health`, Clerk-guarded `GET /api/me`).
- `apps/admin` isolated internal admin portal and thin Web-standard Hono Admin BFF Worker
  (`GET /api/health`, Clerk + admin-guarded `GET /api/admin/me`).

## Phase 2 — Design System Sync & Marketing Site (Implemented)

- Synced Obsidian Dark and Archival Paper Light foundations, four type families and the locked
  `Reference Index Grid` brand mark/favicon from `SDR - Design System` (`118:194`).
  The [shared component library](architecture/design-system.md) includes navigation, forms,
  controls, tables, charts and feedback for reuse as pages are implemented.
- Built multi-page `apps/marketing` (`/`, `/capabilities`, `/access`) with shared Studio chrome,
  Signal-A asymmetric hairline bands, and `VITE_ACCOUNTS_URL` links to `apps/accounts`.
- Added `/privacy`, `/terms` and `/cookies` from the [waitlist documents](README.md#legal-copy).
  Waitlist registration still validates addresses locally without submitting them. Connect email
  storage, invitations and removal requests before accepting registrations.

## Phase 3 — Clerk Auth & Account Profile (In Progress)

- Implemented Clerk sign-in, sign-up, the account menu, and allowlisted return URLs in `apps/accounts`.
- Implemented the responsive Dashboard shell and Overview at `/`. The root `beforeLoad` guard
  sends signed-out users to Accounts and verifies Clerk identity via `/api/me`. The router and
  query cache are scoped to the current session. Live cross-subdomain handoff still needs verification.
- API Keys and Usage currently link to Overview sections. The active and day-zero layouts use
  synthetic data only in tests. Complete Settings and connect live workspace status and limits.
- Wire account provisioning in `apps/dashboard` and initial waitlist/account status
  operations in `apps/admin` through the `SDR_API` Cloudflare Service Binding.

## Phase 4 — SDR API Keys & Usage Telemetry (Planned)

- Implement BFF routes (`/api/keys`, `/api/usage`) backed by `SDR_API`.
- Build key creation modal with one-time in-memory secret reveal/copy, scope management
  (`mcp:connect`, etc.), revocation flows, and usage/rate-limit views with TanStack Query.
- Under [ADR-0008](decisions/0008-posthog-analytics-and-data-policy.md), the isolated
  [marketing foundation](architecture/data-platform.md#marketing-foundation) implements event
  validation, consent gating and cancellable dispatch with a synthetic sender in tests.
- Keep the 90-day analytics preference store and controls isolated during the waitlist.
  Complete the [launch policy review](setup/deployment.md#legal-publication), publish the four
  launch documents and connect the consent controls before activating analytics.
- Connect the marketing routes to PostHog after those activation prerequisites. Finalize
  backend activity metrics and the dashboard consent and event contracts, then validate
  authenticated analytics, interface flags and experiments with synthetic data.

## Phase 5 — Production Hardening (Planned)

- End-to-end tests for critical auth/key flows, security header review, custom domains, and
  production Cloudflare Workers deployment checklists.
- Verify the [data platform activation checks](architecture/data-platform.md#activation-and-future-expansion)
  before enabling production analytics. Keep marketing collection off until public launch and
  review dashboard rollout separately. Defer warehouse adoption until reporting needs justify it.
