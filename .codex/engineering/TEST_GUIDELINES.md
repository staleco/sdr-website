# Choosing tests for SDR Website

Follow [AGENTS.md](../../AGENTS.md) for verification permissions. Test the smallest boundary that
detects a meaningful regression without unnecessary dev-server startup or live external network
calls.

## Pick cases by risk

- **BFF routes & auth (`apps/dashboard`, `apps/admin`):** exercise Hono directly via
  `createBffApp(deps).request(...)` with stubbed Clerk session verification and a mocked SDR
  Service Binding (`fetch` stub). Cover unauthenticated denial (`401`), non-admin denial (`403` in
  `apps/admin`), invalid request validation (`400`), happy-path forwarding, upstream
  `404`/`429`/`5xx` mapping, and ensuring secrets/stack traces never leak into responses.
- **Typed API client (`packages/api-client`):** test request serialization, response parsing, and
  `ApiError` handling against mocked `fetch` responses without hitting real servers.
- **Routes, hooks, and UI (`apps/marketing`, `apps/accounts`, `apps/dashboard`, `apps/admin`):**
  use Vitest + React Testing Library with a fresh `QueryClient` (`retry: false`) and mocked
  Clerk/API client boundaries. Cover loading/empty/error states, Clerk route guards (`beforeLoad`
  redirects), redirect allowlists, API key create/revoke cache invalidation, one-time key reveal
  behavior, and keyboard/label accessibility.
- **Shared UI components (`packages/components`):** test interactive primitive behavior (keyboard
  navigation, ARIA attributes, variant rendering, theme toggling) rather than brittle CSS class
  name snapshots.

## Keep fixtures independent

Use synthetic Clerk user IDs (`user_test_123`), synthetic SDR API keys (`sdr_test_key_alpha`),
deterministic timestamps, and isolated `QueryClient` / `createBffApp()` instances. Never read
developer `.env*` or `.dev.vars` files, hit live Clerk or SDR endpoints, or depend on wall-clock
timing or test execution order.

## Keep the suite crisp

- Add tests for new behavior and a reproducer for every bug fix. Change existing assertions only
  when the contract intentionally changes.
- Name each case for the observable outcome. Arrange, act, then assert.
- Query UI elements by accessible role, label, or visible text—avoid brittle internal test IDs or
  frozen copy assertions when semantic queries work.
- Never skip or weaken a failing test to get a green run. Report unrelated gaps separately.

Use `pnpm --filter <workspace> exec vitest run <test-file>` for focused checks, `pnpm lint` for
Biome, and scoped `pnpm typecheck` / `pnpm build` for TypeScript/Vite verification. Full-suite
`pnpm test` is developer-owned unless explicitly requested. For documentation-only edits, inspect
links and references directly rather than adding tests for prose.
