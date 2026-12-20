# Documenting SDR Website interfaces

Use for the `apps/dashboard` and `apps/admin` same-origin BFF HTTP endpoints (`/api/*`) and shared
request/response contracts in `packages/api-client`. First identify the caller (the `apps/dashboard`
or `apps/admin` SPA via TanStack Query or an internal health check) and inspect the live Hono route
handlers, shared types, and tests. Mark a contract as **planned** when it is on the roadmap but not
implemented. Never infer support from a roadmap entry.

## Describe observable behavior

1. State scope, status (implemented vs. planned), Clerk authentication requirements, and exact
   `/api/*` route path.
2. Name path params, query params, JSON request fields, and headers exactly. Distinguish required,
   optional, and defaulted values, plus allowed enum values (such as SDR API key scopes).
3. Show a minimal synthetic request and expected JSON response matching the live implementation.
4. Include actionable error responses (`400`, `401`, `403`, `404`, `429`, `502`/`503`), status
   codes, and UI recovery behavior.
5. Link [apps/docs/architecture/bff-api.md](../../apps/docs/architecture/bff-api.md) and
   [apps/docs/architecture/overview.md](../../apps/docs/architecture/overview.md) when behavior or
   schema evolves.

## Choose the right details

- **BFF Routes (`/api/*`):** match paths, request/response envelopes, and status codes to the
  `apps/dashboard` and `apps/admin` Worker handlers and `packages/api-client` types.
- **Auth & Bindings:** document Clerk session cookie/token expectations, Cloudflare Service Binding
  names (e.g., `SDR_API`), and environment variable names (`VITE_CLERK_PUBLISHABLE_KEY`,
  `CLERK_SECRET_KEY`). Never include real keys or internal production URLs.
- **One-time secret payloads:** explicitly call out endpoints that return a newly created SDR API
  key once and never return the raw secret again on subsequent list/read calls.

Use synthetic inputs and show only relevant fields. Never document internal helper functions as a
public contract.
