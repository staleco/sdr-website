# BFF API Reference (`apps/dashboard` & `apps/admin`)

All browser data requests from `apps/dashboard` and `apps/admin` target same-origin `/api/*` routes
handled by each app's thin Web-standard Hono BFF Worker (`apps/dashboard/src/worker/app.ts` and
`apps/admin/src/worker/app.ts`). `apps/accounts` is a static Clerk Auth SPA with no BFF Worker.

## Response envelopes

- **Success:** `{ "data": <payload> }`
- **Error:** `{ "error": { "code": "<machine_code>", "message": "<human_message>" } }`

## `apps/dashboard` BFF (`/api/*`)

### `GET /api/health`

- **Auth:** Public
- **Response (`200`):**

```json
{
  "data": {
    "status": "ok",
    "service": "sdr-dashboard-bff"
  }
}
```

### `GET /api/me`

- **Auth:** Required (Clerk session verified server-side via `@clerk/backend`)
- **Success (`200`):**

```json
{
  "data": {
    "userId": "user_test_123"
  }
}
```

- **Unauthenticated (`401`):**

```json
{
  "error": {
    "code": "unauthorized",
    "message": "Authentication required"
  }
}
```

### Unknown `/api/*`

Returns `404` with `{ "error": { "code": "not_found", "message": "API route not found" } }`.

### Planned Dashboard endpoints (Phases 3–4)

- `GET /api/keys` — list masked SDR API key metadata (`prefix`, `scopes`, timestamps) via `SDR_API`.
- `POST /api/keys` — mint a scoped SDR API key; returns the raw secret **once** in memory only.
- `DELETE /api/keys/:id` — revoke an SDR API key owned by the authenticated Clerk user.
- `GET /api/usage` — fetch per-account usage telemetry and rate-limit status.

---

## `apps/admin` BFF (`/api/admin/*`)

### `GET /api/health`

- **Auth:** Public liveness probe (behind Cloudflare Access in production)
- **Response (`200`):**

```json
{
  "data": {
    "status": "ok",
    "service": "sdr-admin-bff"
  }
}
```

### `GET /api/admin/me`

- **Auth:** Required — Clerk session verified server-side via `@clerk/backend` **and** server-side
  admin privilege check (`ADMIN_USER_IDS` Worker secret allowlist or verified admin session claim).
- **Success (`200`):**

```json
{
  "data": {
    "userId": "user_admin_123",
    "role": "admin"
  }
}
```

- **Unauthenticated (`401`):** `{ "error": { "code": "unauthorized", "message": "Authentication required" } }`
- **Forbidden (`403`):** `{ "error": { "code": "forbidden", "message": "Admin access required" } }`

### Unknown `/api/*`

Returns `404` with `{ "error": { "code": "not_found", "message": "API route not found" } }`.
