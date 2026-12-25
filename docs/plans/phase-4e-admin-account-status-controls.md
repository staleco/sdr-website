# Phase 4E — Admin account status controls plan

Proposed offline implementation plan for `apps/admin` account status operations over the
private `SDR_API` Service Binding. This plan does not change production or staging
configuration and does not authorize live provisioning, deployments or external API calls.

## Scope

Add administrator account status controls to `apps/admin` while preserving the existing
waitlist workflow and security boundaries:

- Search administrator-visible SDR accounts with a bounded query and pagination.
- Change account status between `waitlisted`, `active`, `inactive` and `suspended`.
- Fail closed with `503 unavailable` when `SDR_API` is unbound so existing staging
  `apps/admin/wrangler.jsonc` configuration remains valid.
- Keep all account mutations behind the existing Admin BFF `/api/admin/*` middleware
  (`verifySession`, `ADMIN_USER_IDS`, hostname-wide Cloudflare Access in staging and
  production, same-origin POST validation, bounded JSON bodies, `Cache-Control: no-store`
  and server-derived actor identity).

## Security invariants

- Never trust a browser-supplied actor, role or account identifier.
- Forward only the verified admin actor (`X-SDR-Admin-Id`) to `SDR_API`.
- Require a matching `Origin` header on every Admin POST (`403` on mismatch).
- Require uncompressed `application/json` with at most 1,024 bytes (`415` for type,
  `413` for oversized bodies, `400` for malformed requests).
- Allow only `waitlisted`, `active`, `inactive` and `suspended` status values.
- Use a 6,000 ms upstream deadline and fail closed on upstream timeouts or malformed
  responses without forwarding raw upstream error bodies.
- Preserve the separation between account membership and waitlist membership: account
  status changes do not automatically confirm, invite or remove waitlist entries.

## Proposed `SDR_API` contract

The upstream `SDR` paths and payloads remain a proposed internal contract until confirmed
against the `SDR` backend repository:

- `POST https://sdr-api.internal/internal/admin/accounts/search`
  - Body: `{ "status": "all" | "waitlisted" | "active" | "inactive" | "suspended",
    "search": "<literal substring>", "after": <safe integer> }`
  - Response: bounded account summaries with status, tier, limits and pagination cursor.
- `POST https://sdr-api.internal/internal/admin/accounts/status`
  - Body: `{ "userId": "<clerk user id>", "status": "<next status>" }`
  - Response: updated account summary (or `{ "ok": true }` with resulting status).

## Implementation steps

1. **Shared Admin account contracts (`packages/api-client`)**
   - Add `AdminAccountSummary`, `AdminAccountSearch`, `AdminAccountPage`,
     `AdminAccountStatusChange` and strict runtime validators in
     `packages/api-client/src/admin-accounts.ts`.
   - Export the new module through `packages/api-client/package.json` (for example
     `./accounts`) and re-export public types from `packages/api-client/src/index.ts`.
   - Add `searchAccounts(filter, signal)` and `updateAccountStatus(change)` to
     `createAdminApiClient()` in `packages/api-client/src/client.ts` targeting
     `POST /api/admin/accounts/search` and `POST /api/admin/accounts/status`.

2. **Admin BFF handlers (`apps/admin/src/worker/`)**
   - Add `apps/admin/src/worker/accounts.ts` and mount
     `POST /api/admin/accounts/search` and `POST /api/admin/accounts/status` behind the
     existing `/api/admin/*` middleware in `apps/admin/src/worker/app.ts`.
   - Validate `Origin`, content type, body size, query absence, search bounds and status
     transitions; forward to `SDR_API` with a 6,000 ms deadline and server-derived actor.
   - Reuse the bounded body/deadline/error helpers pattern from the Dashboard Worker
     (or a small Web-standard helper inside `apps/admin/src/worker/`).
   - Return `503 unavailable` when `SDR_API` is unbound and `502 invalid_response` when
     upstream payloads fail schema validation.

3. **Admin `/accounts` route and Operations card (`apps/admin/src/`)**
   - Add account query keys in `apps/admin/src/lib/query-keys.ts`.
   - Add `apps/admin/src/accounts/Accounts.tsx` with status filters, bounded search,
     cursor pagination, explicit confirmation dialog for status changes and graceful
     unavailable state on `503`.
   - Add `apps/admin/src/routes/accounts.tsx`.
   - Add an **Accounts** link in `apps/admin/src/routes/__root.tsx` navigation and
     `apps/admin/src/routes/index.tsx` Operations page.

4. **Offline tests**
   - Add `packages/api-client/src/admin-accounts.test.ts` covering request validation,
     serialization and malformed upstream response rejection.
   - Add `apps/admin/src/worker/accounts.test.ts` covering `401`/`403` authorization,
     cross-origin rejection, `413` body bound, invalid status/search rejection,
     `503` when `SDR_API` is unbound, timeout handling, actor forwarding and sanitized
     upstream failures.
   - Add `apps/admin/src/accounts/Accounts.test.tsx` covering filters, pagination,
     confirmation dialog, error recovery and unavailable fallback.
   - Re-run existing `apps/admin/src/worker/waitlist.test.ts` to verify waitlist isolation
     and same-origin handling remain intact.

5. **Documentation**
   - Update `docs/architecture/bff-api.md` with the new Admin endpoints and error rows.
   - Update `docs/architecture/overview.md` with the Admin account operations scope.
   - Update `docs/roadmap.md` and `docs/FEATURES.md` with offline status and explicit
     live `SDR` contract / deployment verification gates.

6. **Verification**
   - Run `pnpm lint`.
   - Run `git diff --check`.
   - Validate relative Markdown links and heading anchors across edited docs.
   - Run scoped TypeScript checks:
     `pnpm typecheck --filter=@staleco/sdr-api-client --filter=@staleco/sdr-admin --concurrency=1`.
   - Run focused tests:
     - `pnpm --filter @staleco/sdr-api-client exec vitest run src/admin-accounts.test.ts src/client.test.ts`
     - `pnpm --filter @staleco/sdr-admin exec vitest run --no-file-parallelism src/worker/accounts.test.ts src/worker/app.test.ts src/worker/waitlist.test.ts src/accounts/Accounts.test.tsx`
   - Build staging Admin and check generated Worker/assets:
     `CLOUDFLARE_ENV=staging VITE_CLERK_PUBLISHABLE_KEY="pk_test_synthetic" pnpm --filter @staleco/sdr-admin build --mode staging`
     and `APPLICATION=admin DEPLOY_TARGET=staging node apps/email/scripts/deployment.ts --check-bff-build`.

## Prerequisites and boundaries

- No new npm dependencies, live credentials, external API calls or deployment changes are
  required for this offline slice.
- `apps/admin/wrangler.jsonc` remains unchanged without a public route, and staging
  `SDR_API` binding plus live account operations remain deferred.
- The separate `SDR` backend repository must confirm the `/internal/admin/accounts/*`
  request and response contract before live activation.

## Related documents

- [BFF API Reference](../architecture/bff-api.md)
- [Architecture Overview](../architecture/overview.md)
- [Roadmap](../roadmap.md)
- [Feature Matrix](../FEATURES.md)
