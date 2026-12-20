# SDR Website Roadmap

## Phase 1 — Monorepo Scaffold (Implemented)

- `pnpm` + Turborepo monorepo with root Biome and strict TypeScript config.
- Shared `--sdr-*` style foundations (`packages/style`) and CSS Module UI primitives
  (`packages/components`), initially scaffolded together and refactored into separate packages.
- `packages/api-client` typed same-origin `/api/*` client and `ApiError`.
- `apps/marketing` static React + Vite + TanStack Router shell with `wrangler.jsonc`.
- `apps/accounts` React + Vite + TanStack Router + TanStack Query + Clerk shell and thin
  Web-standard Hono BFF Worker (`GET /api/health`, Clerk-guarded `GET /api/me`).

## Phase 2 — Design System Sync & Marketing Site (Implemented)

- Synced exact SDR Obsidian Dark and Archival Paper Light tokens, Typography Trio
  (`Schibsted Grotesk`, `Geist Mono`, `Caveat`), locked `Reference Index Grid` brand mark/favicon,
  and shared primitives (`BrandMark`, `Button`, `LinkButton`, `Card` bevels, `Pill`, `ThemeToggle`)
  from the SDR Figma `Style` system (`2:2`).
- Built multi-page `apps/marketing` (`/`, `/capabilities`, `/access`) with shared Studio chrome,
  Signal-A asymmetric hairline bands, and `VITE_ACCOUNTS_URL` links to `apps/accounts`.

## Phase 3 — Clerk Auth & Account Profile (Planned)

- Complete Clerk sign-in/sign-up UI, TanStack Router `beforeLoad` auth guards, and verified
  same-origin redirect handling.
- Wire `/api/me` and account provisioning through the `SDR_API` Cloudflare Service Binding.

## Phase 4 — SDR API Keys & Usage Telemetry (Planned)

- Implement BFF routes (`/api/keys`, `/api/usage`) backed by `SDR_API`.
- Build key creation modal with one-time in-memory secret reveal/copy, scope management
  (`mcp:connect`, etc.), revocation flows, and usage/rate-limit views with TanStack Query.

## Phase 5 — Production Hardening (Planned)

- End-to-end tests for critical auth/key flows, security header review, custom domains, and
  production Cloudflare Workers deployment checklists.
