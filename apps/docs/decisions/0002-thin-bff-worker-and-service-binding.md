# 0002: Use a Thin Web-Standard Hono BFF Worker with Clerk and Cloudflare Service Bindings

- **Status:** Accepted
- **Date:** 2026-12-20

## Context

The entire SDR API requires an authenticated user account and scoped API key; there is no anonymous
public catalog access. In `apps/accounts`, users sign in with Clerk to create, inspect, and revoke
SDR API keys and view usage telemetry. Browser code must never hold admin credentials, call
internal provisioning endpoints directly over the public internet, or persist plaintext SDR API
keys in browser storage.

## Decision

Pair the `apps/accounts` React SPA with a thin, strictly Web-standard **Hono BFF Worker** served on
the same origin (`/api/*`) via `@cloudflare/vite-plugin`:

- All browser data calls in `apps/accounts` go through `packages/api-client` targeting same-origin
  `/api/*`.
- Every protected `/api/*` route verifies the user's Clerk session server-side using
  `@clerk/backend` and fails closed with `401` on missing, expired, or invalid sessions.
- The acting user identity is always derived from the verified Clerk session—never from
  client-supplied user IDs or headers.
- Authenticated account, API-key, and telemetry operations are forwarded from the BFF Worker to the
  `SDR` backend Worker over a private Cloudflare **Service Binding** (`env.SDR_API.fetch(...)`).
- Construct the BFF via an injectable factory (`createBffApp(deps)`) with zero Node-only runtime
  imports or filesystem I/O so it runs identically on Cloudflare Workers and in Vitest via
  `app.request(...)`.

## Alternatives Considered

- **Direct browser SPA → SDR API with Clerk JWTs (no BFF):** Avoids a Worker in this repo, but
  exposes account/key-management endpoints on the public API surface, requires cross-origin CORS
  configuration, and prevents using private Cloudflare Service Bindings.
- **Full-stack SSR framework (TanStack Start or React Router Framework mode):** Unnecessary SSR
  complexity for an authenticated dashboard that does not require search-engine indexing.
- **Custom username/password authentication:** High security and maintenance burden compared to
  Clerk's managed OAuth, MFA, and session verification.

## Consequences

### Positive

- Account provisioning and key-management endpoints remain off the public internet behind private
  Cloudflare Service Bindings.
- Zero CORS configuration between `apps/accounts` and its own `/api/*` layer, and zero server
  secrets in `VITE_*` browser bundles.
- Fast, deterministic unit/contract tests via Hono `app.request(...)` without live Clerk or
  Cloudflare infrastructure.

### Trade-offs & Risks

- Introduces a server runtime boundary inside `apps/accounts` that must stay strictly Web-standard.
- Introduces a hosted vendor dependency on Clerk and requires coordinating DTO compatibility
  between the BFF and the `SDR` Worker.

## References

- [Architecture](../architecture/overview.md)
- [BFF API Reference](../architecture/bff-api.md)
- [Security Boundaries](../../../.codex/engineering/SECURITY_BOUNDARIES.md)
