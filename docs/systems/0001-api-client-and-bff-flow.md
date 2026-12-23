# SDR-0001: `api-client` and BFF Request Flow

- **Status:** Current
- **Date:** 2026-12-20
- **Owners:** `packages/api-client`, `apps/dashboard`, `apps/admin`
- **Related ADRs:** [ADR-0002](../decisions/0002-thin-bff-worker-and-service-binding.md),
  [ADR-0006](../decisions/0006-accounts-dashboard-scope-and-modules.md),
  [ADR-0007](../decisions/0007-split-accounts-dashboard-and-admin-apps.md)

## Summary

Authenticated browser apps (`apps/dashboard` and `apps/admin`) call their own same-origin `/api/*`
routes through the typed `@staleco/sdr-api-client` package. Each app's thin Web-standard Hono BFF
Worker verifies the Clerk session (and admin privilege in `apps/admin`) and, once connected,
forwards operations to the `SDR` backend Worker over the private `SDR_API` Cloudflare Service
Binding. [Waitlist management](../architecture/bff-api.md#waitlist-management) uses the
separate `WAITLIST_ADMIN` binding to the `WaitlistAdmin` entrypoint in `apps/email`.

## Context & Scope

- **Problem:** The SDR backend (accounts, API key hashing and minting, quotas,
  `/api/v1/*`, MCP) lives in the separate `SDR` repository. Browser code must manage keys and
  account state without holding secrets, calling provisioning endpoints over the public internet,
  or configuring cross-origin CORS.
- **In scope:** `packages/api-client`, the `apps/dashboard` BFF (`/api/*`), the `apps/admin` BFF
  (`/api/health`, `/api/admin/*`), Clerk session verification, and the `SDR_API` binding boundary.
- **Out of scope:**
  - `apps/marketing` (static, no auth or BFF).
  - `apps/accounts` (static Clerk Sign-In / Sign-Up SPA with allowlisted redirects; no BFF).
  - Internals of the `SDR` backend Worker (owned by the `SDR` repository).

## Components

| Component | Owner (workspace / repo) | Responsibility |
| --------- | ------------------------ | -------------- |
| Dashboard SPA | `apps/dashboard` | User portal (Overview, API Keys, Usage, Settings); calls `/api/*` via `createApiClient()` |
| Admin SPA | `apps/admin` | Internal operations portal; calls `/api/health` and `/api/admin/*` via `createAdminApiClient()` |
| API client | `packages/api-client` | Shared DTOs, `{ data }` / `{ error }` envelopes, typed same-origin fetch clients, `ApiError` |
| Dashboard BFF | `apps/dashboard/src/worker` | Hono Worker; verifies Clerk sessions; returns `401` on failure; forwards to `SDR_API` (planned) |
| Admin BFF | `apps/admin/src/worker` | Hono Worker; verifies Clerk sessions and `ADMIN_USER_IDS`; returns `401` / `403`; forwards to `SDR_API` (planned) |
| Clerk | Hosted vendor | Issues sessions; verified server-side via `@clerk/backend` |
| `WAITLIST_ADMIN` binding | Cloudflare | Private named entrypoint from Admin to waitlist operations on the Email Worker |
| `SDR_API` binding | Cloudflare | Planned private Service Binding from each BFF Worker to the `SDR` Worker |
| SDR backend | `SDR` repository | Source of truth for accounts, keys, quotas, and telemetry |

## Data Flow

```mermaid
sequenceDiagram
    participant SPA as Browser SPA
    participant Client as packages/api-client
    participant BFF as Hono BFF Worker
    participant Clerk as @clerk/backend
    participant SDR as SDR Worker (via SDR_API)

    SPA->>Client: apiClient.getMe() / adminApiClient.getAdminMe()
    Client->>BFF: GET /api/... (same-origin, credentials: same-origin)
    BFF->>Clerk: authenticateRequest(request)
    alt Session missing or invalid
        Clerk-->>BFF: not signed in
        BFF-->>Client: 401 { error: unauthorized }
    else Admin route and user not in ADMIN_USER_IDS
        Clerk-->>BFF: signed in (userId)
        BFF-->>Client: 403 { error: forbidden }
    else Authorized
        Clerk-->>BFF: signed in (userId)
        opt Planned (Phase 3–4)
            BFF->>SDR: env.SDR_API.fetch(...) scoped to verified userId
            SDR-->>BFF: upstream response
        end
        BFF-->>Client: 200 { data }
    end
    Client-->>SPA: unwrapped data or thrown ApiError
```

1. A React component or TanStack Query hook calls a typed method on `createApiClient()` or
   `createAdminApiClient()`.
2. The client sends a same-origin request with `credentials: "same-origin"` and
   `Accept: application/json`, so the Clerk session cookie travels automatically with no CORS.
3. Worker routing (`run_worker_first: ["/api/*"]`) sends the request to the app's Hono BFF.
4. The BFF verifies the session with `@clerk/backend`. If verification fails, or
   `CLERK_SECRET_KEY` is not configured, it returns `401` before any upstream call.
5. In `apps/admin`, the BFF also checks the verified `userId` against the server-only
   `ADMIN_USER_IDS` allowlist and returns `403` for non-admins.
6. **Planned:** Authorized requests are forwarded to `env.SDR_API.fetch(...)` using the verified
   `userId` (never a client-supplied ID), and upstream responses are validated and mapped to the
   standard envelope.
7. The client unwraps `{ data }` or throws a typed `ApiError(status, code, message)`.

## Contracts

- **Envelopes:** success `{ "data": T }`; error `{ "error": { "code", "message" } }`.
- **Client factories** ([`client.ts`](../../packages/api-client/src/client.ts)):
  - `createApiClient()`: `getHealth()` → `GET /api/health`, `getMe()` → `GET /api/me`.
  - `createAdminApiClient()`: `getHealth()` → `GET /api/health`, `getAdminMe()` →
    `GET /api/admin/me`, `searchWaitlist()` and `changeWaitlist()` →
    [waitlist POSTs](../architecture/bff-api.md#waitlist-management).
- **Shared types** ([`types.ts`](../../packages/api-client/src/types.ts)): `HealthResponse`
  (`service: "sdr-dashboard-bff" | "sdr-admin-bff"`), `AccountSessionResponse`,
  `AdminSessionResponse`, `ApiKeySummary`, `CreateApiKeyResponse`.
- **Implemented endpoints:** see [BFF API Reference](../architecture/bff-api.md) for full payloads
  and status codes.

| App | Endpoint | Auth | Success |
| --- | -------- | ---- | ------- |
| `apps/dashboard` | `GET /api/health` | Public | `200` |
| `apps/dashboard` | `GET /api/me` | Clerk session | `200` / `401` |
| `apps/admin` | `GET /api/health` | Public (Cloudflare Access in production) | `200` |
| `apps/admin` | `GET /api/admin/me` | Clerk session + admin allowlist | `200` / `401` / `403` |
| `apps/admin` | `POST /api/admin/waitlist/*` | Clerk session + admin allowlist + matching origin | `200` |
| Both | Unknown `/api/*` | — | `404` |

## Failure Modes

| Failure | Detection | Behavior |
| ------- | --------- | -------- |
| Missing, expired, or invalid Clerk session | `authenticateRequest` reports not signed in | BFF returns `401 unauthorized`; no upstream call |
| `CLERK_SECRET_KEY` not configured | Worker entrypoint check | Session verification returns `null`; every protected route fails closed with `401` |
| Clerk verification throws | `try/catch` in Worker entrypoint | Treated as unauthenticated; `401` |
| Authenticated non-admin on `/api/admin/*` | `userId` not in `ADMIN_USER_IDS` | `403 forbidden` |
| `ADMIN_USER_IDS` empty or unset | Parsed allowlist is empty | Every admin route fails closed with `403` |
| Unknown `/api/*` route | Hono catch-all | `404 not_found` envelope |
| Non-2xx response in the browser | `packages/api-client` | Throws typed `ApiError`; TanStack Query skips retries for `401` / `403` / `404` |
| `SDR_API` unavailable or returns unexpected data | **Planned:** defensive parsing in BFF | **Planned:** map to `502` / `503` envelopes without leaking upstream details |

## Security Considerations

- **Trust boundary:** All browser input (URLs, bodies, headers, cookies) is untrusted until the BFF
  verifies the Clerk session. Identity is derived only from the verified session.
- **Secrets:** `CLERK_SECRET_KEY` and `ADMIN_USER_IDS` are Worker secrets and never use the `VITE_`
  prefix. Browser bundles contain only public `VITE_*` values.
- **Private upstream:** Provisioning and admin operations reach the `SDR` Worker only through the
  `SDR_API` Service Binding, never over a public browser-reachable URL.
- **Admin isolation:** Admin routes exist only in `apps/admin`. Production `admin.*` adds
  Cloudflare Access in front of server-side checks.
- **One-time secrets (planned):** `POST /api/keys` will return a raw key once in TanStack Query
  mutation state only—never in query caches, browser storage, URLs, or logs.

## Trade-offs & Alternatives

- **Chosen:** two hops (browser → same-origin BFF → `SDR_API`). Adds a Worker per authenticated
  app and requires DTO coordination with the `SDR` repository, in exchange for no browser secrets,
  no CORS, and private provisioning endpoints.
- **Rejected:** direct browser calls to the `SDR` API with Clerk JWTs. This would expose
  account and key management on the public API surface and require CORS
  ([ADR-0002](../decisions/0002-thin-bff-worker-and-service-binding.md)).
- **Rejected:** a single BFF shared by dashboard and admin. This would mix admin and user
  authorization surfaces and prevent isolating `admin.*` behind Cloudflare Access
  ([ADR-0007](../decisions/0007-split-accounts-dashboard-and-admin-apps.md)).

## Open Questions / Planned Evolution

- Wire `SDR_API` and implement `GET /api/me` enrichment (`status`, `tier`, `limits`),
  `GET` / `POST` / `DELETE /api/keys`, and `GET /api/usage` per
  [ADR-0006](../decisions/0006-accounts-dashboard-scope-and-modules.md) and
  [Features](../FEATURES.md).
- Add account status transitions and quota overrides to `apps/admin`.
- Define the internal `SDR` Worker contract the BFFs depend on; document required `SDR` repository
  changes as prerequisites.
- Extract shared Clerk verification helpers into `packages/bff-core` if duplication between the two
  BFFs grows.
- Decide whether admin privilege should move from `ADMIN_USER_IDS` to Clerk roles or `SDR_API`
  claims.

## References

- [BFF API Reference](../architecture/bff-api.md)
- [Architecture Overview](../architecture/overview.md)
- [Deployment Guide](../setup/deployment.md)
- [`packages/api-client/src/client.ts`](../../packages/api-client/src/client.ts)
- [`apps/dashboard/src/worker/app.ts`](../../apps/dashboard/src/worker/app.ts) and
  [`app.test.ts`](../../apps/dashboard/src/worker/app.test.ts)
- [`apps/admin/src/worker/app.ts`](../../apps/admin/src/worker/app.ts) and
  [`app.test.ts`](../../apps/admin/src/worker/app.test.ts)
- [Security Boundaries](../../.codex/engineering/SECURITY_BOUNDARIES.md)
