# BFF API Reference (`apps/dashboard` & `apps/admin`)

All browser data requests from `apps/dashboard` and `apps/admin` target same-origin `/api/*` routes
handled by each app's thin Web-standard Hono BFF Worker (`apps/dashboard/src/worker/app.ts` and
`apps/admin/src/worker/app.ts`). `apps/accounts` is a static Clerk Auth SPA with no BFF Worker.

## Response envelopes

- **Success:** `{ "data": <payload> }`
- **Error:** `{ "error": { "code": "<machine_code>", "message": "<human_message>" } }`

## Protected browser requests

The browser sends its Clerk session cookie on same-origin requests. Both Workers accept
only Clerk session tokens, sent by cookie **or** `Authorization: Bearer <session-token>`.
Supplying both, repeating a session cookie name, or sending different sessions under
plain and suffixed names returns `401`. Identical plain and suffixed copies may coexist.
API keys, machine tokens and JWT templates cannot authenticate a user.

The Workers pass only session, client timestamp and development browser cookies to
`@clerk/backend`. They omit refresh and handshake cookies, the query string, fragment,
referrer and body. Admin validates the original request separately before calling the
private waitlist service.

- The URL origin and verified `azp` must each equal the configured `DASHBOARD_ORIGIN`
  or `ADMIN_ORIGIN` for the receiving Worker. The verified `iss` must equal its
  `CLERK_ISSUER`. No sibling, Accounts or Auth origin is implicitly trusted. Admin
  separately checks the current `Origin` header on [waitlist POSTs](#waitlist-management).
- Clerk must report a signed-in user. The nonblank user and session IDs must match the
  verified `sub` and `sid` claims respectively. Session status may be absent. When
  present, it must be `active`.
- Missing or invalid [trust settings](../setup/deployment.md#local-commands), a wrong host,
  missing or inconsistent claims, pending sessions, handshakes and verification errors
  return `401 unauthorized` before any private binding call.
  A verified non-admin receives `403 forbidden` on Admin.
  Sign in again after `401`; repeating the same session cannot resolve `403`.
- `GET /api/me` and `/api/admin/*` responses use `Cache-Control: no-store`, including
  authentication denials. Neither identity endpoint returns a session ID or raw claims.
- All Dashboard `/api/*`, Admin `/api/*` and Email `/waitlist/*` Worker JSON responses
  set `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'`,
  `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`,
  and `Permissions-Policy`. Static asset responses instead receive app-specific
  [generated `_headers` rules](../setup/deployment.md#appsmarketing-sdr-marketing-domain).
- `@clerk/backend` caches signing keys from Clerk's JWKS endpoint for five minutes and
  refreshes on cache expiry or an unknown `kid`. Upstream JWKS failures use the SDK's
  bounded 5-attempt retry without an explicit request timeout and fail closed with `401`.
  Local JWT verification accepts Clerk's default token lifetime (~60s) plus a 5-second
  clock-skew allowance, so it cannot immediately detect server-side revocation before
  expiry; [authoritative freshness rules](../setup/shared-auth-readiness.md#session-and-account-decisions)
  remain pending policy approval.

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
- **Behavior:** When `SDR_API` is unbound (including staging today), returns `{ "userId": "<clerk_user_id>" }` for identity verification only. When `SDR_API` is bound, queries `GET https://sdr-api.internal/internal/accounts/me` with `X-SDR-User-Id` and attaches `account` (`status`, `tier`, `limits`). Fails closed on unenrolled (`404` → `403`), malformed (`502`), or unavailable (`503`) backend responses.
- **Success (`200`, `SDR_API` unbound):**

```json
{
  "data": {
    "userId": "user_test_123"
  }
}
```

- **Success (`200`, `SDR_API` bound):**

```json
{
  "data": {
    "userId": "user_test_123",
    "account": {
      "status": "active",
      "tier": "free",
      "limits": {
        "maxActiveKeys": 5,
        "requestsPerDay": 1000
      }
    }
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

### API keys and usage telemetry (`SDR_API` required)

The Dashboard BFF implements `/api/keys`, `/api/keys/:id`, and `/api/usage` in
[`sdr-api.ts`](../../apps/dashboard/src/worker/sdr-api.ts). All routes verify the
Clerk session, return `Cache-Control: no-store`, and forward only the verified
`userId` via `X-SDR-User-Id` to the private `SDR_API` Service Binding with a
6,000 ms deadline. When `SDR_API` is unbound (including staging today), these
endpoints fail closed with `503 unavailable`. The upstream `SDR_API` paths and
payloads remain a proposed internal contract until confirmed against the `SDR`
backend repository.

- **`GET /api/keys`** (`200`): Returns `{ data: { keys, limits } }` with masked key
  metadata (`id`, `name`, `prefix`, `scopes`, `createdAt`, `lastUsedAt`, `expiresAt`,
  `status`) and `{ maxActiveKeys, defaultExpiration }`. Rejects unexpected query
  strings (`400`) and any upstream key row containing unexpected fields (`502`).
- **`POST /api/keys`** (`201`): Requires a matching `Origin` (`403`),
  uncompressed `application/json` (`415`), no query string (`400`), and `<= 1,024`
  bytes (`413`) matching `{ name, scopes, expiration }`:
  - `name`: nonblank string, 1–64 characters without control newlines.
  - `scopes`: 1–3 unique values from `cli:read`, `api:read`, `mcp:connect`.
  - `expiration`: `30d`, `90d`, `180d`, `366d`, or `never`.
  - Returns `{ data: { key, secret } }` once in memory; never cached or logged.
- **`DELETE /api/keys/:id`** (`200`): Requires a matching `Origin` (`403`), no query
  string, and a valid key identifier (`^[a-zA-Z0-9_-]{1,128}$`, `400`). Returns
  `{ data: { ok: true } }` on upstream `200`/`204`.
- **`GET /api/usage`** (`200`): Accepts optional `?window=24h|7d|30d` (default `30d`;
  rejects extra or unknown params with `400`). Returns `{ data: { window, quota, totals, series, byKey } }`.
- **`POST /api/analytics`** (`204`): Optional opt-in telemetry relay implemented in
  [`analytics.ts`](../../apps/dashboard/src/worker/analytics.ts). Requires a verified
  session (`401`), matching `Origin` (`403`), uncompressed `application/json` `<= 1,024`
  bytes (`415`/`413`/`400`), no query string (`400`), and an allowlisted event
  (`quick_connect_viewed`, `quick_connect_selected`, or `experiment_exposed`). When
  `SDR_API` is bound, denies non-active or unenrolled accounts (`403`). Derives an
  opaque HMAC-SHA256 `distinct_id` (`ANALYTICS_ID_SECRET`) and forwards only when
  `DASHBOARD_ANALYTICS="true"` and valid PostHog bindings are present; otherwise returns
  `204` silently without retrying.

Mapped upstream failures return `400 invalid_request`, `403 forbidden`, `404 not_found`,
`409 conflict`, `429 rate_limited`, `502 bad_gateway`/`invalid_response`, or
`503 unavailable` without forwarding upstream error bodies.

### Unknown `/api/*`

Returns `404` with `{ "error": { "code": "not_found", "message": "API route not found" } }`.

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
  admin privilege check (`ADMIN_USER_IDS` Worker secret allowlist).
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

### Waitlist management

All five operations require the same admin checks as `/api/admin/me`, a matching `Origin`,
and `Content-Type: application/json`. Send at most 1,024 bytes of uncompressed UTF-8 JSON,
with exactly the fields shown and no query string. Responses specify `Cache-Control: no-store`.
The server supplies the actor. The [client](../../packages/api-client/src/client.ts) uses POST
for search as well as changes to keep addresses out of URLs.

| POST path | Example body | Effect |
| --- | --- | --- |
| `/api/admin/waitlist/search` | `{"status":"all","invitation":"all","search":"","after":0}` | Read up to 20 entries by ascending ID, with global totals. |
| `/api/admin/waitlist/add` | `{"email":"reader@example.test"}` | Queue verification for a new address. |
| `/api/admin/waitlist/invite` | `{"email":"reader@example.test"}` | Queue an invitation to join for a new address. |
| `/api/admin/waitlist/resend` | `{"id":12}` | Replace an admin-initiated pending link with a fresh one of the same kind. |
| `/api/admin/waitlist/remove` | `{"id":12}` | Delete a pending request or confirmed membership and its private links. |

`status`: `all`, `pending` or `confirmed`. `invitation`: `all`, `none`, `queued`, `sending`,
`sent`, `failed`, `accepted` or `legacy` (an existing invited member). `search` is a literal,
case-insensitive email substring of 0–254 printable non-space ASCII characters. Start with
`after: 0`; when `hasMore` is true, pass the last positive entry ID. IDs are safe integers.
`date` is the latest request time or the registration time in UTC. `canResend` indicates
eligibility by message type; time limits still apply. Example `200`:

```json
{
  "data": {
    "entries": [
      {"id":12,"email":"reader@example.test","date":"2026-12-22 12:00:00","status":"pending","invitation":"sent","canResend":true}
    ],
    "totals": {"pending":1,"confirmed":0},
    "hasMore": false
  }
}
```

Changes return `200 {"data":{"ok":true}}` for a committed write, not proof of delivery.
Addresses follow [signup validation](overview.md#waitlist-intake). A recipient must
[confirm](overview.md#waitlist-email-verification) before joining.
When [Worker mail dispatch](../setup/deployment.md#waitlist-operating-controls) is paused
or unconfigured, add, invite and resend return `503`. Search and removal stay available.

| Status | Code and recovery |
| --- | --- |
| `400`, `415` | `invalid_request`, `invalid_email`, `unsupported_type`: check fields, size, address and encoding. |
| `401`, `403` | `unauthorized`, `forbidden`: sign in with an authorized account and use the same origin. |
| `409` | `conflict`: refresh for an existing address, stale ID or ineligible resend. |
| `429` | `limited`: ten successful changes per admin per rolling minute. Wait 60 seconds between requests to the same address; five resends per rolling day including public resends. |
| `502`, `503` | `invalid_response`, `unavailable`: check the private service. Refresh before retrying because a timed-out write may commit. |

### Account status controls (`SDR_API` required)

The Admin BFF implements account search and status updates in
[`accounts.ts`](../../apps/admin/src/worker/accounts.ts). Both routes inherit the
`/api/admin/*` Clerk session and `ADMIN_USER_IDS` checks, require a matching `Origin`
(`403`), uncompressed `application/json` (`415`), no query string (`400`), and `<= 1,024`
bytes (`413`), return `Cache-Control: no-store`, and forward only the verified admin ID
via `X-SDR-Admin-Id` to `SDR_API` with a 6,000 ms deadline. When `SDR_API` is unbound
(including staging today), both routes fail closed with `503 unavailable`. The upstream
`/internal/admin/accounts/*` paths and payloads remain a proposed internal contract until
confirmed against the `SDR` backend repository.

| POST path | Example body | Effect |
| --- | --- | --- |
| `/api/admin/accounts/search` | `{"status":"all","search":"","after":0}` | Read up to 20 account summaries with global status totals and cursor metadata (`nextAfter`, `hasMore`). |
| `/api/admin/accounts/status` | `{"userId":"user_member_1","status":"suspended"}` | Transition an account to `waitlisted`, `active`, `inactive`, or `suspended` and return the updated summary. |

- `status` on search accepts `all`, `waitlisted`, `active`, `inactive`, or `suspended`;
  `search` is a literal substring of 0–254 printable non-space ASCII characters; `after`
  is a non-negative safe integer (`0` for the first page, `nextAfter` when `hasMore` is
  `true`).
- Account status updates do not automatically confirm, invite, or remove waitlist entries.
- Upstream failures map to `400 invalid_request`, `403 forbidden`, `404 not_found`,
  `409 conflict`, `429 rate_limited`, `502 bad_gateway`/`invalid_response`, or
  `503 unavailable` without forwarding raw upstream error bodies.

### Unknown `/api/*`

Returns `404` with `{ "error": { "code": "not_found", "message": "API route not found" } }`.
