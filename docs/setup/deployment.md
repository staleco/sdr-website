# Deployment Guide (Cloudflare Workers)

All four apps deploy to **Cloudflare Workers** using Workers Static Assets (no Pages presets).

## `apps/marketing` (`sdr-marketing`, `<domain>`)

- Config: [`apps/marketing/wrangler.jsonc`](../../apps/marketing/wrangler.jsonc)
- Serves static Vite output (`./dist`) with SPA fallback (`not_found_handling: "single-page-application"`).
- Public build-time variable: `VITE_ACCOUNTS_URL` (defaults to `http://localhost:5174`).
- Requires no Clerk keys or Worker secrets.

### Waitlist analytics

The default build does not read analytics preferences, show a prompt or send analytics requests.
The following public build inputs must all be set for the marketing app to offer a choice:

| Variable | Required value |
| --- | --- |
| `VITE_WAITLIST_ANALYTICS` | Exactly `true` |
| `VITE_POSTHOG_REGION` | `eu` or `us`, matching the reviewed project |
| `VITE_POSTHOG_PROJECT_TOKEN` | Public `phc_` project token, never a personal API key |

Supply these in the build environment so Turbo hashes their values. When changing local env files,
build directly with `pnpm --filter @staleco/sdr-marketing build` to bypass cached output. To
disable collection, remove the switch and rebuild and redeploy. An already open tab can continue
using its original bundle; confirm a provider-side emergency stop before rollout.

Complete [legal publication](#legal-publication) and the [provider checks](../architecture/data-platform.md#activation-and-future-expansion)
before enabling production. Confirm the ingest host in the site's `connect-src` policy, anonymous
capture, IP suppression, disabled geolocation and permitted properties on received events.
Use separate test and production projects. Review campaign codes before distributing links.

### Legal publication

The [waitlist policies](../README.md#legal-copy) are compiled into `/privacy`, `/terms` and
`/cookies`. Rebuild marketing after a copy change. Confirm the operator’s legal identity,
contact address, applicable jurisdictions, effective dates, providers and retention practices
before publication. Verify that waitlist emails accept replies and that removal requests reach a
monitored inbox. The form currently validates locally and does not save or send an address.

The launch files are independent drafts outside the website bundle. Before public account signup,
check the actual Clerk registration fields, identity providers, cookies and session lifetimes.
Confirm the privacy, support and abuse reporting channels, key handling, data locations,
international transfers, retention and deletion schedules. Replace the waitlist imports with
the reviewed launch documents, add `/acceptable-use` and link the appropriate policies from
Accounts. Verify the [analytics activation checks](../architecture/data-platform.md#activation-and-future-expansion)
separately. Publishing a document does not activate analytics.

## `apps/accounts` (`sdr-accounts`, `accounts.<domain>`)

- Config: [`apps/accounts/wrangler.jsonc`](../../apps/accounts/wrangler.jsonc)
- Serves static Vite output (`./dist`) with SPA fallback (`not_found_handling: "single-page-application"`).
- Dedicated Clerk Sign-In / Sign-Up SPA (no BFF Worker or `SDR_API` Service Binding).
- Public build-time variables:
  - `VITE_CLERK_PUBLISHABLE_KEY`
  - `VITE_DASHBOARD_URL` (default post-auth destination and allowlisted redirect origin)
  - `VITE_ADMIN_URL` (optional additional allowlisted redirect origin for internal admins)
  - `VITE_MARKETING_URL` (destination of the SDR logo and wordmark; defaults to `http://localhost:5173` in development)
  - `VITE_PRIVACY_URL` and `VITE_TERMS_URL` (optional footer links; use the marketing `/privacy`
    and `/terms` URLs only when their policies cover account registration)
- Set the public links to absolute HTTP(S) URLs without embedded credentials. Production builds
  omit missing or invalid links. These links do not authorize post-login redirects.
- **Clerk DNS note:** Clerk's hosted Account Portal defaults to `accounts.<domain>`. Disable Clerk's
  hosted Account Portal when deploying `apps/accounts` to `accounts.<domain>` (or deploy to
  `auth.<domain>`).

## `apps/dashboard` (`sdr-dashboard`, `dashboard.<domain>`)

- Config: [`apps/dashboard/wrangler.jsonc`](../../apps/dashboard/wrangler.jsonc)
- Built with `@cloudflare/vite-plugin`, serving the React SPA alongside the thin Hono BFF Worker
  with `run_worker_first: ["/api/*"]`.
- **Public build-time variables (browser):**
  - `VITE_CLERK_PUBLISHABLE_KEY`
  - `VITE_ACCOUNTS_URL` (required production sign-in and sign-out target; use the Accounts
    origin without embedded credentials)
  - `VITE_MARKETING_URL` (optional; links Documentation to the marketing `/capabilities` page)
- **Worker secrets (never prefix with `VITE_`):**
  - `CLERK_SECRET_KEY` — set locally in `.dev.vars` and in production via `wrangler secret put`.
  - `CLERK_PUBLISHABLE_KEY` — optional Worker-side companion to `CLERK_SECRET_KEY`.
- **Service Binding (Phase 3–4):**
  - Uncomment `services` in `apps/dashboard/wrangler.jsonc` to bind `SDR_API` to the deployed `sdr`
    Cloudflare Worker before enabling live account, key-management, and telemetry endpoints.

## `apps/admin` (`sdr-admin`, `admin.<domain>`)

- Config: [`apps/admin/wrangler.jsonc`](../../apps/admin/wrangler.jsonc)
- Built with `@cloudflare/vite-plugin`, serving the isolated admin SPA alongside the Admin Hono BFF
  Worker with `run_worker_first: ["/api/*"]`.
- **Defense in depth:** Protect `admin.<domain>` with **Cloudflare Access (Zero Trust)** at the edge
  in addition to server-side Clerk session and admin privilege checks in the BFF.
- **Public build-time variables (browser):**
  - `VITE_CLERK_PUBLISHABLE_KEY`
  - `VITE_ACCOUNTS_URL`
- **Worker secrets (never prefix with `VITE_`):**
  - `CLERK_SECRET_KEY`
  - `CLERK_PUBLISHABLE_KEY` (optional)
  - `ADMIN_USER_IDS` — comma-separated allowlist of authorized Clerk admin user IDs.
- **Service Binding:**
  - Uncomment `services` in `apps/admin/wrangler.jsonc` to bind `SDR_API` for privileged admin
    operations (waitlist approvals, status updates, tier/limit changes).

## Rollback

Deployments are developer-owned (`wrangler deploy`). Roll back faulty releases with
`wrangler rollback` for the affected Worker (`sdr-marketing`, `sdr-accounts`, `sdr-dashboard`, or
`sdr-admin`).
