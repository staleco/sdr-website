# BFF API Reference (`apps/accounts`)

All browser data requests from `apps/accounts` target same-origin `/api/*` routes handled by the
thin Hono BFF Worker in `apps/accounts/src/worker/app.ts`.

## Response envelopes

- **Success:** `{ "data": <payload> }`
- **Error:** `{ "error": { "code": "<machine_code>", "message": "<human_message>" } }`

## Implemented endpoints (Phase 1)

### `GET /api/health`

- **Auth:** Public
- **Response (`200`):**

```json
{
  "data": {
    "status": "ok",
    "service": "sdr-accounts-bff"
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

## Planned endpoints (Phases 3–4)

- `GET /api/keys` — list masked SDR API key metadata (`prefix`, `scopes`, timestamps) via `SDR_API`.
- `POST /api/keys` — mint a scoped SDR API key; returns the raw secret **once** in memory only.
- `DELETE /api/keys/:id` — revoke an SDR API key owned by the authenticated Clerk user.
- `GET /api/usage` — fetch per-account usage telemetry and rate-limit status.
