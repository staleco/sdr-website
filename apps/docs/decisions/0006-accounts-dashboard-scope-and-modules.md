# 0006: Define Accounts Dashboard Scope, Modules, and BFF Data Boundaries

- **Status:** Proposed
- **Date:** 2026-12-20

## Context

`apps/dashboard` is the authenticated user portal for **SDR (System Design Record)**, backed by
Clerk sessions (established via `apps/accounts`) and a thin Web-standard Hono BFF Worker
communicating with the private `SDR` backend Worker over a Cloudflare Service Binding (`SDR_API`)
per [ADR-0002](0002-thin-bff-worker-and-service-binding.md) and
[ADR-0007](0007-split-accounts-dashboard-and-admin-apps.md).

Before designing the `Website - Dashboard` and `Website - Settings` interfaces or implementing
Phase 3–4 endpoints (`/api/me`, `/api/keys`, `/api/usage`), we need a clear technical boundary for:

- How waitlisted (invite-only) accounts and planned free-tier limits are enforced and represented.
- Which operational modules belong on the Dashboard versus Settings, and what is explicitly out of
  scope for v1.
- The API key scope model, secret lifecycle, telemetry granularity, and BFF endpoint shape so
  `packages/api-client`, TanStack Query caches, and `SDR_API` stay tightly aligned.

## Decision

Scope the v1 `apps/dashboard` portal around four operational Dashboard modules, a separate Settings
surface, resource-oriented BFF endpoints, and fail-closed waitlist gating backed by `SDR_API`.

### 1. Account Provisioning and Waitlist Gating (`GET /api/me`)

- `GET /api/me` verifies the Clerk session server-side and queries `SDR_API` over the Service
  Binding as the single source of truth for account state:
  - Proposed illustrative response payload (`200`):

```json
{
  "data": {
    "userId": "user_test_123",
    "status": "waitlisted",
    "tier": "free",
    "limits": {
      "maxActiveKeys": 5,
      "requestsPerDay": 1000
    }
  }
}
```

- Supported account states: `waitlisted`, `active`, `inactive`, and `suspended`.
- When `status !== "active"`, `SDR_API` and the BFF fail closed (`403`) on key-minting endpoints,
  and the Dashboard renders an explicit gate state (**Waitlist Pending**, **Inactive Account**, or
  **Suspended**) instead of the key management workspace.

### 2. API Key Lifecycle and Scope Taxonomy (`/api/keys`)

- **Cardinality & expiration:** Active users can create multiple named API keys (for example,
  separate keys for the local Go CLI, direct HTTP automation, and an AI agent MCP client), capped
  by their tier limit (illustrative free-tier default: `5` active keys). Every `POST /api/keys`
  request requires an expiration from the allowed set: `30d` (default), `90d`, `180d`, `366d`, or
  `never`.
- **Single-surface v1 scopes:** Standardize on three minimal, client-scoped permissions:
  - `cli:read` — Read System Design Records from the SDR CLI.
  - `api:read` — Query System Design Records via the HTTP API.
  - `mcp:connect` — Connect AI coding agents to the SDR MCP server.
- **Security invariant:** `SDR_API` stores only the hashed key + display prefix (`sdr_live_...`,
  for example `sdr_live_example`); `POST /api/keys` returns the raw secret **once** in TanStack
  Query mutation state (never cached in query state such as `["keys"]`, `localStorage`,
  `sessionStorage`, cookies, URLs, or logs).

### 3. Usage Telemetry Granularity (`GET /api/usage`)

- Scope v1 telemetry to **aggregated counters and quota headroom** compatible with lightweight
  Cloudflare Workers storage (Workers Analytics Engine or D1 rollups):
  - Time-windowed request counts (`window=24h | 7d | 30d`).
  - Breakdown by client surface (`cli`, `mcp`, `http`) and per-key request totals.
  - Current quota/rate-limit window (`used`, `limit`, `resetsAt`).
- **Defer per-request query logs** (individual prompts/endpoints, full payload inspection, and
  paginated log search) out of v1 to avoid high storage overhead and privacy/retention complexity.

### 4. Resource-Oriented BFF Endpoints

Keep discrete resource endpoints matching the planned contract in
[BFF API Reference](../architecture/bff-api.md) rather than introducing a monolithic
`/api/dashboard` endpoint:

- `GET /api/me` — account identity, access status, tier, and active limits.
- `GET /api/keys` — list masked key metadata (`id`, `name`, `prefix`, `scopes`, `createdAt`,
  `lastUsedAt`, `expiresAt`).
- `POST /api/keys` — mint a scoped key (returns raw secret once in mutation response).
- `DELETE /api/keys/:id` — revoke an owned key immediately.
- `GET /api/usage?window=7d|30d` — aggregated usage series, surface breakdown, and quota headroom.

This allows TanStack Query to invalidate `["keys"]` independently on create/revoke without
refetching usage telemetry and isolates one-time secrets from cached queries.

### 5. Dashboard vs. Settings Module Boundaries and Non-Goals

- **Dashboard (`/`) owns operational SDR resources:**
  1. **Access & Quota Strip** — tier, rate-limit headroom, total requests, and active key count (or
     waitlist gate when `status === "waitlisted"`).
  2. **API Keys Workspace** — key inventory table, mint flow, one-time in-memory secret reveal, and
     revocation.
  3. **Usage Telemetry** — windowed request chart and `cli` / `mcp` / `http` breakdown.
  4. **In-Flow Quick Connect** — copyable Go CLI login and MCP server (`POST /mcp`) setup snippets
     using placeholder tokens (never reading stored secrets).
- **Settings (`/settings`) owns identity and workspace preferences:**
  - Clerk profile, email/OAuth/MFA, active sessions, Light/Dark theme preference (`packages/style`),
    and account deletion.
- **Explicitly out of scope for v1** (tracked by release gate in [Features](../FEATURES.md)):
  - **User-authored private SDR documents** — v1 `apps/dashboard` manages access and telemetry for
    Stale Co.'s curated SDR catalog; authoring custom SDRs is deferred to a future ADR/phase.
  - **Billing & subscriptions (Stripe)** — deferred until paid tiers are defined beyond the planned
    free tier.
  - **Teams & organization RBAC** — single-developer accounts only in v1.
  - **In-portal documentation browsing** — SDR reference reading stays in the Docs site, CLI, and
    MCP clients per [ADR-0001](0001-monorepo-and-workspace-boundaries.md).

## Alternatives Considered

- **Store waitlist/access status solely in Clerk `publicMetadata`:** Avoids an upstream `SDR_API`
  hop on `GET /api/me`, but duplicates access state outside `SDR_API` (which must still enforce
  quotas and revocation on every API/MCP request).
- **Single aggregated `GET /api/dashboard` BFF endpoint:** Reduces initial round trips to one HTTP
  request, but couples slow telemetry queries to fast key mutations, complicates TanStack Query
  cache invalidation, and blurs failure states when telemetry is unavailable while key revocation
  still works.
- **Fine-grained per-topic scopes (`systems:read`, `dsa:read`, `algorithms:read`) and full request
  logs in v1:** Premature complexity before tier boundaries and real query patterns are validated.
- **Include user-authored SDR document CRUD in v1 Dashboard:** Expands `apps/dashboard` into a
  document editor/storage product before core account, key, and MCP access workflows ship.

## Consequences

### Positive

- Gives `Website - Dashboard` and `Website - Settings` a clear, minimal information architecture
  backed 1:1 by planned `/api/*` BFF endpoints.
- Preserves strict secret hygiene (one-time mutation-only secret reveal) and fail-closed waitlist
  enforcement in `SDR_API`.
- Keeps telemetry lightweight and Cloudflare Workers-native while leaving room for richer
  observability later.

### Trade-offs & Risks

- `GET /api/me` depends on `SDR_API` availability over the Service Binding; degraded upstream
  responses must fail closed for key operations and render clear error states.
- Free-tier numerical limits (`maxActiveKeys`, `requestsPerDay`) remain placeholders until
  finalized in `SDR_API` and documented in [BFF API Reference](../architecture/bff-api.md).
- Deferring user-authored SDRs means future authoring support will require a new ADR and route
  namespace (for example, `/records`).

## Open Review Questions (Before Accepting)

- Confirm the v1 scope list (`cli:read`, `api:read`, `mcp:connect`) or specify additional scopes.
- Confirm whether per-request query logs remain deferred past v1.
- Confirm whether user-authored private SDRs remain deferred past v1.
- Confirm whether `GET /api/me` lazy-provisions new Clerk users as `waitlisted` in `SDR_API`.

## References

- [ADR-0001: Monorepo and Workspace Boundaries](0001-monorepo-and-workspace-boundaries.md)
- [ADR-0002: Thin Web-Standard Hono BFF Worker and Service Binding](0002-thin-bff-worker-and-service-binding.md)
- [BFF API Reference](../architecture/bff-api.md)
- [Features Matrix](../FEATURES.md)
- [Roadmap](../roadmap.md)
- [Security Boundaries](../../../.codex/engineering/SECURITY_BOUNDARIES.md)
