# Planning an SDR Website milestone

Use [Roadmap](../../apps/docs/roadmap.md) and [Architecture](../../apps/docs/architecture/overview.md) (once
scaffolded) to identify the next increment. Follow the [approval workflow](../../AGENTS.md) before
making changes.

1. State the user outcome and current repo state. Distinguish what exists today, what is approved,
   and what remains planned. Preserve roadmap phase order unless a change is explicitly approved.
2. Locate the owning workspaces (`apps/marketing`, `apps/accounts`, `apps/dashboard`, `apps/admin`,
   `packages/style`, `packages/components`, `packages/api-client`) and existing components, hooks,
   tokens, BFF handlers, and tests to reuse. Surface any conflict with accepted design choices
   (monorepo boundaries, static marketing site, auth-only `apps/accounts`, Clerk + thin Hono BFF +
   Service Binding, CSS Modules + design tokens) before changing them.
3. Break work into independently reviewable slices. List affected workspaces/files, route or BFF
   DTO changes, any prerequisite endpoints in the `SDR` backend repo, positive and negative test
   cases (including Clerk auth denial and error states), and acceptance evidence.
4. Explain failure behavior and security/compatibility impact (expired Clerk sessions, upstream
   SDR Service Binding outages, rate limits, `VITE_*` exposure, or breaking route/token changes).
5. Identify developer-owned actions (such as full-suite `pnpm test`, Clerk dashboard/key setup,
   Cloudflare Workers/Service Binding provisioning, `wrangler deploy`, or releases). State what
   can be verified locally vs. what requires external confirmation.

Do not invent unrequested infrastructure or premature abstractions for future phases. Record
deliberate deferrals clearly in [Roadmap](../../apps/docs/roadmap.md) and evaluate completed work with
[readiness guidance](PRODUCTION_READINESS.md).
