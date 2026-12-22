# 0007: Split Auth (`apps/accounts`), User Portal (`apps/dashboard`), and Internal Admin (`apps/admin`)

- **Status:** Superseded in part by [0013](0013-public-waitlist-administration.md) for waitlist approval
- **Date:** 2026-12-20

## Context

[ADR-0001](0001-monorepo-and-workspace-boundaries.md) initially split SDR Website into two apps:
`apps/marketing` and `apps/accounts`. As product and subdomain architecture matured around
[ADR-0006](0006-accounts-dashboard-scope-and-modules.md) (`Overview`, `API Keys`, `Usage`,
`Settings`) and invite-only waitlist operations, two structural needs emerged:

1. **Dedicated auth subdomain (`accounts.<domain>`) vs. user portal (`dashboard.<domain>`):**
   Keeping Clerk sign-in, sign-up, OAuth callbacks, and future CLI device-login flows on
   `accounts.<domain>` creates a clean, reusable Stale Co. authentication surface while keeping all
   four authenticated product views (`Overview`, `API Keys`, `Usage`, `Settings`) together on
   `dashboard.<domain>` with zero cross-origin tab reloads and a single same-origin user BFF.
2. **Isolated internal admin surface (`admin.<domain>`):**
   Waitlist approvals, account status transitions (`waitlisted`, `active`, `inactive`, `suspended`),
   tier/limit overrides, and abuse key revocation require privileged operations that must never ship
   in the user-facing dashboard bundle or share the user BFF route namespace.

## Decision

Expand the `SDR-website` monorepo to four deployable apps under `apps/*`, sharing `packages/*`
(`style`, `components`, `api-client`):

1. **`apps/marketing` (`@staleco/sdr-marketing`, dev port `5173`, Worker `sdr-marketing`):**
   - Public static marketing and waitlist discovery site on `<domain>`.
   - Zero Clerk SDK or BFF Worker dependencies.
2. **`apps/accounts` (`@staleco/sdr-accounts`, dev port `5174`, Worker `sdr-accounts`):**
   - Dedicated Clerk Auth UI static SPA on `accounts.<domain>` (`/sign-in`, `/sign-up`, post-auth
     redirects, and future browser-based CLI login flows).
   - Uses `@clerk/clerk-react` with zero BFF Worker or `SDR_API` Service Binding.
   - Validates post-login `redirect_url` targets strictly against an explicit origin allowlist
     (`VITE_DASHBOARD_URL`, optional `VITE_ADMIN_URL`) to prevent open redirects.
3. **`apps/dashboard` (`@staleco/sdr-dashboard`, dev port `5175`, Worker `sdr-dashboard`):**
   - Authenticated user portal (`Overview`, `API Keys`, `Usage`, `Settings`) paired with a thin
     Web-standard Hono BFF Worker (`/api/*`, service `"sdr-dashboard-bff"`) backed by `SDR_API`
     over a private Cloudflare Service Binding per [ADR-0002](0002-thin-bff-worker-and-service-binding.md).
   - Redirects unauthenticated visitors to `VITE_ACCOUNTS_URL` (`/sign-in`).
4. **`apps/admin` (`@staleco/sdr-admin`, dev port `5176`, Worker `sdr-admin`):**
   - Isolated internal operations portal paired with a dedicated Web-standard Hono Admin BFF Worker
     (`/api/admin/*` + `/api/health`, service `"sdr-admin-bff"`) backed by `SDR_API`.
   - Every `/api/admin/*` route fails closed: `401` on missing/invalid Clerk sessions and `403` on
     authenticated users lacking verified server-side admin privilege (`ADMIN_USER_IDS` Worker
     secret allowlist or verified Clerk admin claim—never client-supplied headers or `VITE_*`).
   - Production `admin.<domain>` deployments layer Cloudflare Access (Zero Trust) at the edge in
     front of the Worker.

## Alternatives Considered

- **Keep a single `apps/accounts` app for auth and dashboard, mount `/admin` routes inside it:**
  Fewer Workers to deploy, but bundles admin UI code into the user portal, couples admin and user
  BFF authorization surfaces, and prevents applying Cloudflare Access exclusively to `admin.<domain>`.
- **Split `Settings` into `apps/accounts` while keeping `Overview`/`API Keys`/`Usage` in `apps/dashboard`:**
  Breaks the 4-item user navbar across two browser origins, forcing full page reloads between
  `Overview` and `Settings` and requiring either duplicated user BFFs or cross-origin CORS.
- **Create `packages/admin` instead of `apps/admin`:**
  `packages/*` contains shared libraries consumed by apps, not standalone deployable surfaces.

## Consequences

### Positive

- User portal navigation (`Overview`, `API Keys`, `Usage`, `Settings`) remains single-origin,
  instant, and served by one `/api/*` BFF Worker with zero CORS.
- `apps/accounts` stays ultra-lightweight (static Clerk Auth SPA, no Worker runtime or secrets) and
  reusable across future Stale Co. products and CLI login flows.
- `apps/admin` isolates privileged UI and `/api/admin/*` BFF handlers in an independent Worker that
  can be gated with Cloudflare Access and strict server-side admin verification.

### Trade-offs & Risks

- Four Cloudflare Workers and four local dev ports (`5173`–`5176`) instead of two.
- Clerk's hosted Account Portal defaults to `accounts.<domain>`; hosting `apps/accounts` on
  `accounts.<domain>` requires disabling Clerk's hosted Account Portal (or deploying `apps/accounts`
  to `auth.<domain>`).
- Cross-subdomain redirects between `accounts.<domain>` and `dashboard.<domain>` / `admin.<domain>`
  require maintaining an explicit origin allowlist (`VITE_DASHBOARD_URL`, `VITE_ADMIN_URL`) and
  shared Clerk parent-domain session cookies.

## References

- [ADR-0001: Monorepo and Workspace Boundaries](0001-monorepo-and-workspace-boundaries.md)
- [ADR-0002: Thin Web-Standard Hono BFF Worker and Service Binding](0002-thin-bff-worker-and-service-binding.md)
- [ADR-0006: Accounts Dashboard Scope, Modules, and BFF Data Boundaries](0006-accounts-dashboard-scope-and-modules.md)
- [Architecture Overview](../architecture/overview.md)
- [BFF API Reference](../architecture/bff-api.md)
- [Deployment Guide](../setup/deployment.md)
