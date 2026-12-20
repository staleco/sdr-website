# Writing and reviewing SDR Website code

Start with [Architecture](../../apps/docs/architecture/overview.md),
[Frontend & UI conventions](FRONTEND_AND_UI_CONVENTIONS.md),
[API & data conventions](API_AND_DATA_CONVENTIONS.md), and the [agent workflow](../../AGENTS.md).
Use this checklist for implementation, refactors, and code review.

## Before editing

Trace the caller, owning workspace (`apps/marketing`, `apps/accounts`, `apps/dashboard`,
`apps/admin`, `packages/style`, `packages/components`, `packages/api-client`), and affected
contract. Search for existing components, hooks, tokens, BFF routes, schemas, and tests before
adding new ones. Check installed versions in root and workspace `package.json` files before using
an API, and justify any new dependency before adding it.

## Keep code reviewable

| Measure             | Rule                                                         |
| ------------------- | ------------------------------------------------------------ |
| Source or test file | Aim for 300 lines or fewer; hard stop at 400                 |
| Function / hook     | Aim for fewer than 25 lines; keep within about 40            |
| React component     | Keep focused; extract subcomponents when JSX grows dense     |
| Parameters          | At most four; group related inputs in a typed options object |
| Nesting             | At most three levels; use guard clauses                      |
| Responsibility      | One coherent responsibility per file                         |

Split by domain or UI responsibility, not arbitrary line count. Prefer a named domain module over a
catch-all utility file.

## Make the data flow visible

- Use strict TypeScript, ESM, `import type` for type-only imports, and Biome (`biome.json` at the
  monorepo root) for formatting and linting across all workspaces.
- Keep `apps/dashboard` and `apps/admin` BFF Worker modules strictly Web-standard (standard
  `Request`/`Response`, Hono, `@clerk/backend`, Cloudflare Service Bindings) with zero Node-only
  imports so each Worker runs identically in local `@cloudflare/vite-plugin` dev and Cloudflare
  Workers production.
- Keep `apps/marketing` free of Clerk SDKs and BFF dependencies.
- Validate untrusted inputs (URL search params, form payloads, BFF request bodies, headers, and
  env bindings) at the boundary. Avoid `any`, unchecked casts, and non-null assertions.
- Read Worker bindings/secrets at the BFF entrypoint and inject validated dependencies into
  `createBffApp(deps)` so routes stay testable without live Clerk or Cloudflare infrastructure.
- Do not retain per-request state in mutable globals inside the BFF Worker.

## Handle failures deliberately

Distinguish invalid input (`400`), unauthenticated sessions (`401`), forbidden actions (`403`),
missing resources (`404`), rate limits (`429`), and upstream SDR API failures (`502`/`503`). Never
swallow errors or leak Clerk secrets, SDR API keys, internal bindings, or stack traces into UI
messages, HTTP responses, or logs.

## Mandatory refactoring pass

1. Replace hardcoded colors, spacing, query keys, or route paths with design tokens
   (`packages/style`), shared primitives (`packages/components`), query key factories, or typed
   TanStack Router links.
2. Check workspace dependency direction: `apps/*` may depend on `packages/*`, never the reverse;
   `packages/style` must stay free of React, Clerk, and `packages/api-client`;
   `packages/components` may depend on `packages/style` only (never Clerk or `packages/api-client`).
3. Consolidate duplicate BFF validation, error mapping, or UI primitives. Remove unused imports,
   dead branches, commented-out code, debug output, and bare TODOs.
4. Re-read the change as a reviewer. Check for `VITE_*` secret leaks, missing auth guards,
   portability regressions in the BFF Worker, and accessibility gaps.

## Definition of done

- Scope matches the approved plan. Existing work, ownership, and accepted decisions are preserved.
- Applicable size, readability, portability, error handling, accessibility, and dependency rules
  above are met. Complete the refactoring pass and flag any relevant pre-existing debt.
- [Tests](TEST_GUIDELINES.md) protect changed behavior. Update affected docs in `apps/docs/` and
  `README.md`. No secrets appear in examples, client bundles, or output.
- Run the permitted checks for the task (`pnpm lint`, scoped `pnpm typecheck`/`pnpm build`,
  focused Vitest) and review the final diff, including new files.
- Report changed files and purpose, exact checks and outcomes, assumptions, trade-offs, debt, and
  remaining risks. Identify skipped, deferred, or developer-owned checks accurately.
