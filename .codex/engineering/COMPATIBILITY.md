# Reviewing compatibility and migration in SDR Website

Start with [BFF API Reference](../../apps/docs/architecture/bff-api.md),
[Architecture](../../apps/docs/architecture/overview.md), and [Roadmap](../../apps/docs/roadmap.md). Identify what
apps, bookmarks, and upstream `SDR` Worker endpoints rely on a contract before modifying any route,
DTO, token name, or URL.

## Protect SPA ↔ BFF (`packages/api-client`) contracts

1. **Prefer additive evolution:** Adding optional fields to account, API-key, or telemetry DTOs
   must not break existing `apps/dashboard` or `apps/admin` queries or cached client builds during
   a Cloudflare Workers rollout.
2. **Keep error envelopes predictable:** Preserve `{ error: { code, message } }` shapes and HTTP
   status semantics (`400`, `401`, `403`, `404`, `429`, `502`, `503`) so TanStack Query retry and
   UI error handlers behave consistently.
3. **Coordinate skew during deploys:** Static browser assets cached in an open user tab may talk
   to a newly deployed BFF Worker briefly; avoid silent breaking changes to `/api/*` request or
   response shapes in a single uncoordinated step.

## Protect BFF ↔ SDR Worker Service Binding compatibility

- Treat the `SDR` backend repository's internal/account endpoints as an explicit upstream contract.
- Validate and defensively parse responses from `env.SDR_API.fetch(...)` inside the BFF so
  unexpected upstream errors fail safely with clean `502`/`503` responses instead of raw HTML or
  unhandled exceptions.
- Document any required `SDR` backend repo changes as a prerequisite before merging dependent BFF
  or UI changes here.

## Protect public URLs and design tokens

- Keep public `apps/marketing` paths, `apps/accounts` auth routes (`/sign-in`, `/sign-up`), and
  primary `apps/dashboard` deep links (`/keys`, `/usage`, `/settings`) stable, or add explicit
  client/Worker redirects when renaming routes.
- Treat exported CSS custom property names in `packages/style` (e.g., `--sdr-*`) and component
  props in `packages/components` as a shared contract across workspaces; update all consumers in
  the same change when deprecating or renaming a token or prop.
