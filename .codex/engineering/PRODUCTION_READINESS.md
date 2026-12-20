# Reviewing SDR Website readiness

Assess a milestone against [Roadmap](../../apps/docs/roadmap.md),
[BFF API Reference](../../apps/docs/architecture/bff-api.md),
[Design System](../../apps/docs/architecture/design-system.md), and
[Architecture](../../apps/docs/architecture/overview.md). Identify the file state, target runtime, and exact
evidence reviewed. Separate verified behavior, known gaps, missing evidence, and intentionally
deferred phases.

## Review the applicable boundaries

- **Foundation & monorepo:** pinned `pnpm` (`packageManager` in [package.json](../../package.json)),
  lockfile integrity, Turborepo task graph (`turbo.json`), clean Biome check (`pnpm lint`), strict
  TypeScript (`pnpm typecheck`), and clean production builds (`pnpm build`).
- **UI & design system:** `packages/style` tokens and `packages/components` primitives drive
  styling via CSS Modules across `apps/marketing`, `apps/accounts`, `apps/dashboard`, and
  `apps/admin`; semantic HTML, keyboard navigation, and loading/empty/error states are verified.
- **Routing & data layer:** TanStack Router typed routes/search params and TanStack Query key
  factories/invalidation work cleanly without unnecessary request waterfalls; `apps/marketing`
  remains static and free of Clerk/BFF code.
- **BFF & Worker portability:** `apps/dashboard` `/api/*` and `apps/admin` `/api/admin/*` routes
  match [BFF API Reference](../../apps/docs/architecture/bff-api.md), BFF modules remain strictly
  Web-standard (no Node-only runtime imports), and upstream SDR Service Binding failures map cleanly
  to non-leaky status codes.
- **Security & auth:** Clerk session checks fail closed (`401`) in BFFs (`403` for non-admins in
  `apps/admin`), zero secrets exist in `VITE_*` variables or browser storage, newly created SDR API
  keys are shown once in memory only, and post-login redirects are restricted to allowlisted SDR
  origins or same-origin paths.
- **Release & deployment:** check [versioning guidance](RELEASE_VERSIONING.md) and verify
  Cloudflare Workers config (`wrangler.jsonc`), Clerk production keys, and `SDR_API` Service
  Bindings before shipping publicly.

Do not infer readiness from docs or a single unit test alone. Report the smallest missing proof
and distinguish developer-owned verification from agent-run checks under
[AGENTS.md](../../AGENTS.md).
