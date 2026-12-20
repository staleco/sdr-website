# Deployment Guide (Cloudflare Workers)

Both apps deploy to **Cloudflare Workers** using Workers Static Assets (no Pages presets).

## `apps/marketing`

- Config: [`apps/marketing/wrangler.jsonc`](../../apps/marketing/wrangler.jsonc)
- Serves static Vite output (`./dist`) with SPA fallback (`not_found_handling: "single-page-application"`).
- Requires no Clerk keys or Worker secrets.

## `apps/accounts`

- Config: [`apps/accounts/wrangler.jsonc`](../../apps/accounts/wrangler.jsonc)
- Built with `@cloudflare/vite-plugin`, serving the React SPA alongside the thin Hono BFF Worker
  with `run_worker_first: ["/api/*"]`.

### Required environment variables and bindings

- **Public build-time variable (browser):**
  - `VITE_CLERK_PUBLISHABLE_KEY` — safe to bundle; set in local `.env.local` or build environment.
- **Worker secrets (never prefix with `VITE_`):**
  - `CLERK_SECRET_KEY` — set locally in `.dev.vars` and in production via `wrangler secret put`.
  - `CLERK_PUBLISHABLE_KEY` — optional Worker-side companion to `CLERK_SECRET_KEY`.
- **Service Binding (Phase 4):**
  - Uncomment `services` in `apps/accounts/wrangler.jsonc` to bind `SDR_API` to the deployed `sdr`
    Cloudflare Worker before enabling live key-management and telemetry endpoints.

## Rollback

Deployments are developer-owned (`wrangler deploy`). Roll back faulty releases with
`wrangler rollback` for the affected Worker (`sdr-marketing` or `sdr-accounts`).
