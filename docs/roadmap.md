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
- Implemented [opt-in waitlist analytics](decisions/0009-waitlist-analytics.md), including
  preference controls, selected public interactions and PostHog delivery. Activation is off by
  default. Only a confirmed registration can trigger a completion event.

### Waitlist intake (`v0.1`, in progress)

- Implemented the [website-owned signup Worker](decisions/0010-waitlist-intake.md), D1 migration,
  rate limiting and footer integration for [local development](setup/deployment.md#local-waitlist-intake).
- Moved waitlist operations into the [Email Worker](architecture/overview.md#transactional-email).
  Account notifications depend on trusted provisioning events and separate delivery state.
- Added on-demand Turnstile and server-side verification. The local Node adapter uses test
  keys. Replay rejection and production binding checks remain [activation prerequisites](setup/deployment.md#public-activation-prerequisites).
- Added [confirmation receipts and removal](decisions/0011-waitlist-email-and-retention.md),
  local mail previews and internal cleanup operations. Monitored support,
  cleanup during a pause, backup retention and recovery checks remain activation prerequisites.
- Implemented the [email verification API](architecture/overview.md#waitlist-email-verification),
  link expiry, resend limits and pending-request cleanup. The form now asks visitors to check
  their inbox. Signup no longer emits a registration completion event.
- Added `/verify` and `/unsubscribe` with explicit confirmation, responsive verification and
  welcome emails, support links and updated waitlist policies. Only `joined` can emit the
  [version 3 completion event](architecture/data-platform.md#initial-event-contract) with consent.
- Implemented [admin waitlist management](architecture/overview.md#waitlist-administration):
  search, filters, optional invitations to join, verification requests, resends and removal.
  Public signup requires email confirmation only after the abuse checks.
- Added [production controls](setup/deployment.md#waitlist-operating-controls) for same-origin
  requests, scheduled maintenance and independent signup and mail pauses. Intake and delivery
  default to off. Live [activation checks](setup/deployment.md#public-activation-prerequisites) remain open.
- Deployed [staging Marketing and Email](setup/deployment.md#waitlist-staging), migrated D1
  and verified same-origin routing. Configured [account-member Access](setup/deployment-cloudflare.md#protect-staging-with-cloudflare-access)
  and deployed the sender-only Email binding. Manual deployments select a
  [GitHub Environment](setup/deployment-github.md#environment-settings) after preflight.
- Fixed a [Siteverify compatibility failure](setup/waitlist-troubleshooting.md#what-happened-on-2026-12-23)
  identified with staging diagnostics. [Post-deployment evidence](setup/waitlist-readiness.md#staging-after-the-siteverify-fix)
  established a public signup write. The tester confirmed both emails, the verification
  loader, already-confirmed feedback, unsubscribe and re-registration.
- [Paused staging](setup/waitlist-readiness.md#baseline-and-paused-staging-a1-and-a21)
  after the baseline audit. Synthetic private links survived fresh Access login.
  Diagnostics, intake and dispatch were off at the last check. Scheduled cleanup continued.
- Added clearer unavailable feedback, neutral waitlist wording, keyboard navigation and
  motion controls. Offline checks cover abuse prevention, accessibility, bounded retention
  and queue recovery. The [staging checklist](setup/waitlist-readiness.md#controlled-staging-test)
  tracks the deferred lifecycle retest and remaining browser, provider and D1 checks.
- Simplified deployment to a single production environment (`sdr-production`) for the MVP;
  removed `env.staging` Wrangler targets, staging-only runtime branches (`WAITLIST_DIAGNOSTICS`,
  staging Access cookie credentials), and `sdr-staging` CI branches. Staging will be
  reintroduced post-MVP.
- **Public intake remains blocked.** Complete [production acceptance](setup/waitlist-readiness.md#production-activation)
  before opening signup. Public registration requires recipient confirmation, never an
  account or invitation. Connect account completion to removal only after trusted SDR
  provisioning exists.

## Phase 3 — Clerk Auth & Account Profile (In Progress)

- Implemented Clerk sign-in, sign-up, the account menu, and allowlisted return URLs in `apps/accounts`.
- Implemented the responsive Dashboard shell and Overview at `/`. The root `beforeLoad` guard
  sends signed-out users to Accounts and verifies Clerk identity via `/api/me`. The router and
  query cache are scoped to the current session. Live cross-subdomain handoff still needs verification.
- Implemented [Settings and identity management](architecture/overview.md#settings-and-identity-management)
  at `/settings` and Accounts `/manage`. Verify live Clerk actions, reverification and OAuth returns.
- Connect SDR workspace status, limits and deletion after the backend contracts are confirmed.
  Active and restricted workspace examples use synthetic inputs only in tests.
- Wire account provisioning in `apps/dashboard` through the `SDR_API` Cloudflare Service Binding.
- Implemented offline Admin account status controls (`apps/admin` `/accounts`,
  `POST /api/admin/accounts/search`, `POST /api/admin/accounts/status`, and
  `packages/api-client` `./accounts` contracts) over the proposed `SDR_API` Service Binding
  contract, failing closed with `503 unavailable` while `SDR_API` is unbound. Confirming
  the upstream `SDR` backend `/internal/admin/accounts/*` contract and live `SDR_API`
  binding/deployment checks remain open.

### Shared authentication migration

[ADR-0015](decisions/0015-shared-authentication.md) proposes using `staleco/auth` for
identity while SDR retains product authorization. Keep [Accounts](decisions/0007-split-accounts-dashboard-and-admin-apps.md)
intact. SDR-specific Clerk DNS activation and authentication Worker provisioning are paused.

| Phase | Outcome and dependency |
| --- | --- |
| B1 — Contract review | [SDR inventory and candidate returns](setup/shared-auth-readiness.md) documented. Registry entries, session policy and domains still need agreement. |
| B2 — Server verification | [B2.1–B2.4 and offline acceptance verified](setup/shared-auth-readiness.md#offline-acceptance): both Workers require Clerk sessions from one issuer and their own origin, handle JWKS key rotation with bounded retries, abort pending queries on session switches and isolate Marketing waitlist flows. Live revocation delay and staging checks remain open. |
| B3 — Dashboard and Admin | Implement named sign-in links and session isolation. Require the SDR backend contract for membership and resource checks before exposing product data. |
| B4 — Settings and Marketing | Link shared identity actions to Auth and retain SDR workspace settings. Keep Marketing static and waitlist operations independent of sign-in. |
| B5 — Staging | Align deployment checks with approved origins. After [offline acceptance](setup/shared-auth-readiness.md#offline-acceptance), verify [Dashboard, Admin and Marketing in order](setup/shared-auth-readiness.md#controlled-staging). |
| B6 — Production | Rehearse rollback and coordinate an explicitly approved release with Auth. |
| C — Accounts retirement | Require [migration evidence and recovery without Accounts](setup/shared-auth-readiness.md#production-and-retirement) before separately approving removal. |

## Phase 4 — SDR API Keys & Usage Telemetry (In Progress)

- Implemented protected `/keys` and `/keys/new` screens. The dedicated creation page keeps
  configuration and one-time reveal together on desktop and stacks them on narrow screens.
  Filtering, revocation confirmation, creation and copying use synthetic data in tests only.
- Implemented protected `/usage` with 24-hour, 7-day and 30-day reporting windows, surface
  filters, daily quota and per-key totals. Missing telemetry shows an unavailable state.
- Implemented `packages/api-client` membership, key, and usage contracts, Dashboard BFF
  handlers (`GET /api/me` membership enrichment when `SDR_API` is bound, plus `/api/keys`,
  `/api/keys/:id`, `/api/usage`), fail-closed non-active portal gating (`waitlisted`,
  `inactive`, `suspended`), and session-scoped TanStack Query route wiring on `/`,
  `/keys`, `/keys/new`, `/usage`, and `/settings`; confirming the upstream `SDR` backend
  contract and live `SDR_API` Service Binding remain open.
- Implemented opt-in Dashboard analytics and experiment exposure contracts offline
  (`sdr.dashboard.analytics.consent.v1`, `Settings` consent controls behind
  `VITE_DASHBOARD_ANALYTICS="true"`, `QuickConnect` reach/selection events, and
  `POST /api/analytics` BFF relay with opaque HMAC-SHA256 subject IDs). Completing the
  [launch policy review](setup/deployment.md#legal-publication), publishing the four
  launch documents, finalizing backend activity metrics, and verifying live PostHog
  activation remain open.

## Phase 5 — Production Hardening (In Progress)

- Security headers, CSP generation (`_headers` via Vite builds for static apps; API security
  headers on Dashboard, Admin, and Email Workers), and offline CI bundle-hygiene auditing
  (`apps/email/scripts/deployment.ts --check-hardening` in `.github/workflows/build.yml`) are
  implemented and tested offline. Playwright browser end-to-end tests and re-introducing a
  dedicated staging environment are explicitly deferred until post-MVP; live deployed header
  checks, custom domains, edge HSTS review, and production Cloudflare Workers deployment
  checklists remain open.
- Verify the [data platform activation checks](architecture/data-platform.md#activation-and-future-expansion)
  before enabling production analytics, including during the waitlist. Review dashboard rollout
  separately. Defer warehouse adoption until reporting needs justify it.
