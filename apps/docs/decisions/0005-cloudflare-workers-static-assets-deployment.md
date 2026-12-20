# 0005: Deploy Both Apps on Cloudflare Workers Static Assets

- **Status:** Accepted
- **Date:** 2026-12-20

## Context

The SDR backend API runs on Cloudflare Workers, and `apps/accounts` requires a private Service
Binding (`SDR_API`) to reach the `SDR` Worker without exposing internal account-management routes
over the public internet. Both `apps/marketing` and `apps/accounts` need a consistent, low-ops
deployment target with clean rollback semantics.

## Decision

Deploy both apps on **Cloudflare Workers** using **Workers Static Assets** configured via
`wrangler.jsonc` (never Cloudflare Pages templates or presets):

- **`apps/marketing` (`sdr-marketing`):** Serves Vite static output (`./dist`) with
  `assets.not_found_handling: "single-page-application"` and no Worker runtime entrypoint.
- **`apps/accounts` (`sdr-accounts`):** Built with `@cloudflare/vite-plugin`, serving the React SPA
  as Workers Static Assets alongside the thin Hono BFF Worker (`src/worker/index.ts`) with
  `assets.run_worker_first: ["/api/*"]` and the `SDR_API` Service Binding.

## Alternatives Considered

- **Cloudflare Pages:** Legacy model for new Workers + static apps; lacks the unified
  `@cloudflare/vite-plugin` + Workers Static Assets workflow recommended for new Cloudflare
  projects.
- **External static host (Vercel or Netlify) for `apps/marketing`:** Splits DNS, deployment
  tooling, and operational ownership across multiple vendors without clear benefit.

## Consequences

### Positive

- Unified Cloudflare Workers platform across `SDR`, `sdr-marketing`, and `sdr-accounts`.
- Native private Service Binding (`env.SDR_API`) between `sdr-accounts` and the `SDR` Worker with
  zero public internet hop.
- Consistent `wrangler deploy` and `wrangler rollback` workflows for both apps.

### Trade-offs & Risks

- Local development and production BFF code must remain strictly Web-standard and compatible with
  `workerd`.
- Production Service Bindings and Clerk Worker secrets (`CLERK_SECRET_KEY`) must be provisioned by
  the developer in Cloudflare before deploying live account routes.

## References

- [Deployment Guide](../setup/deployment.md)
- [Architecture](../architecture/overview.md)
- [ADR 0002: Thin BFF Worker & Service Binding](0002-thin-bff-worker-and-service-binding.md)
