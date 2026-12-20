# Working on SDR Website BFF API and data flow

Use alongside [BFF API Reference](../../apps/docs/architecture/bff-api.md),
[Architecture](../../apps/docs/architecture/overview.md), and
[Security boundaries](SECURITY_BOUNDARIES.md) whenever adding or modifying `apps/dashboard` or
`apps/admin` BFF routes, `packages/api-client` methods, or TanStack Query hooks.

## BFF route and response conventions (`apps/dashboard` & `apps/admin`)

- Mount BFF endpoints under same-origin `/api/*` using a thin Hono app paired with Vite via
  `@cloudflare/vite-plugin`.
- Construct the Hono BFF via an injectable factory (`createBffApp(deps)`) so routes can be tested
  directly with `app.request(...)` using stubbed Clerk verification and SDR Service Bindings.
- Keep only explicit health endpoints (e.g., `GET /api/health`) public when needed; protect all
  account, API-key, and telemetry `/api/*` routes with server-side Clerk session verification.
- Return consistent JSON envelopes (`{ data }` / `{ error: { code, message } }`) and map upstream
  SDR Worker errors into clean, non-leaky HTTP status codes (`400`, `401`, `403`, `404`, `429`,
  `502`, `503`).
- Validate every request body, path parameter, and query parameter at the BFF boundary before
  forwarding to the SDR Service Binding (`env.SDR_API`).

## `packages/api-client` conventions

- Funnel all `apps/dashboard` and `apps/admin` browser fetches through `packages/api-client`
  targeting same-origin `/api/*` paths—never call raw `fetch` to SDR backend URLs from React
  components.
- Share typed request/response DTOs and error types between `packages/api-client` and the
  `apps/dashboard` / `apps/admin` BFFs so contract mismatches fail at compile time.
- Parse and normalize non-2xx responses into a typed `ApiError` with status code and machine-
  readable error code so UI components and TanStack Query retry logic behave predictably.

## TanStack Query conventions

- Centralize query keys in domain key factories (e.g., `accountKeys.profile()`,
  `apiKeyKeys.list()`, `usageKeys.summary(range)`) so prefetching and invalidation never drift.
- Do not retry `401`, `403`, or `404` responses automatically; bound retries for transient `5xx`
  or network errors.
- On mutations (create, rotate, or revoke an SDR API key), invalidate the affected query keys
  explicitly and keep newly returned raw API key secrets strictly in transient component/mutation
  state—never write raw secrets into persisted query caches or browser storage.
- Prefer TanStack Router loaders with `queryClient.ensureQueryData` for primary route data to
  avoid request waterfalls.
