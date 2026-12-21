# Working in SDR Website

SDR Website is Stale Co.'s client monorepo for [SDR (System Design Record)](docs/what-is-sdr.md).
It hosts the public marketing site and the accounts portal (Clerk sessions, SDR API key management,
scopes, and usage telemetry). Work in this checkout. The GitHub owner is `staleco`. The private
root package name `@staleco/sdr-web` is independent of repository ownership. Use relative links.

## Start here

The current stage is **Phase 2 implemented (unreleased, v0.0.0)**: a `pnpm` + Turborepo monorepo
using TypeScript, React, Vite, TanStack Router, TanStack Query, CSS Modules with Figma-synced SDR
design tokens (Obsidian Dark & Archival Paper Light), Clerk, Biome, and Cloudflare Workers:

- `apps/marketing` — public static marketing site (React + Vite + TanStack Router + CSS Modules; no
  Clerk auth or BFF).
- `apps/accounts` — dedicated Clerk Auth static SPA (`accounts.*`) hosting Sign-In, Sign-Up, and
  allowlisted post-login redirects (no BFF Worker).
- `apps/dashboard` — authenticated user dashboard portal (`dashboard.*`: Overview, API Keys, Usage,
  Settings; React + Vite + TanStack Router + TanStack Query + Clerk + CSS Modules) plus a thin
  Web-standard Hono BFF Worker (`/api/*`) served via `@cloudflare/vite-plugin` that verifies Clerk
  sessions and calls the authenticated SDR backend Worker over a Cloudflare Service Binding.
- `apps/admin` — isolated internal admin portal (`admin.*`) plus an Admin Hono BFF Worker
  (`/api/admin/*`) enforcing both Clerk session verification and server-side admin privilege checks.
- `packages/style` — framework-agnostic SDR design tokens (CSS custom properties), base styles,
  brand mark SVG, and pure DOM theme helpers.
- `packages/components` — shared React + CSS Module UI primitives built on `packages/style`.
- `packages/api-client` — typed clients and shared schemas for same-origin `/api/*` BFF calls.

Verify the actual stage against existing files (and once scaffolded, [README](README.md),
[roadmap](docs/roadmap.md), and [package.json](package.json)) before starting work. A roadmap or
architecture target is not permission to begin its implementation.

1. Identify the stage, requested work, and affected workspaces/boundaries.
2. Inspect `git status`, staged and unstaged diffs, and relevant untracked files (where Git is
   initialized). Preserve user work.
3. Read the applicable sources below. Check existing design choices before proposing a change.
4. Search for existing workspaces, components, routes, tokens, BFF handlers, fixtures, and tests.
   Reuse what fits.
5. Identify the smallest coherent change, any risks, and the evidence needed to verify it.
6. Follow the planning and approval workflow before editing.

Answer these questions from the repository, not from recollection of another project or chat. Read
only the relevant guidance and combine routes for work that crosses boundaries.

## Sources of truth

Once scaffolded, product and architectural decisions live in root and `docs/` files:

- [Architecture](docs/architecture/overview.md) describes monorepo workspace boundaries, BFF + Service
  Binding design, and Cloudflare Workers deployment notes.
- [BFF API Reference](docs/architecture/bff-api.md) specifies the implemented same-origin `/api/*` HTTP
  contract, Clerk session requirements, and error shapes.
- [Design System](docs/architecture/design-system.md) documents SDR brand tokens, CSS custom property
  conventions in `packages/style`, and UI primitives in `packages/components`.
- [Roadmap](docs/roadmap.md) owns phased sequencing across marketing, accounts, API key workflows,
  telemetry, and future capabilities.
- [README](README.md), [package.json](package.json), `apps/`, and `packages/` establish what
  actually works today.
- This file governs agent operations, approvals, and command permissions. `.codex/` contains
  focused instructions for applying those rules. Keep product decisions in `docs/`, not in
  agent files.

If a request conflicts with an accepted design decision, identify the conflict, affected callers,
and trade-off before changing the contract. Do not silently rewrite rationale or treat
intentionally deferred work as a defect.

## Route the task

| Work                                                       | Read first                                                                                                                 |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Code, configuration, refactors, or reviews                 | [Coding standards](.codex/engineering/CODING_STANDARDS.md)                                                                 |
| React, TanStack Router, CSS Modules, and design tokens     | [Frontend & UI conventions](.codex/engineering/FRONTEND_AND_UI_CONVENTIONS.md)                                             |
| BFF `/api/*` routes, `packages/api-client`, TanStack Query | [API & data conventions](.codex/engineering/API_AND_DATA_CONVENTIONS.md)                                                   |
| Tests and verification                                     | [Test guidelines](.codex/engineering/TEST_GUIDELINES.md)                                                                   |
| Markdown and documentation placement                       | [Style](.codex/content/DOCUMENTATION_STYLE.md) and [information architecture](.codex/content/INFORMATION_ARCHITECTURE.md) |
| BFF HTTP interface reference                               | [API documentation](.codex/content/API_DOCUMENTATION_STYLE.md)                                                             |
| Architecture, decisions, and migrations                    | [Architecture documentation](.codex/engineering/ARCHITECTURE_DOCUMENTATION.md)                                             |
| Roadmap, sequencing, or new capabilities                   | [Planning](.codex/engineering/PRODUCTION_PLANNING.md)                                                                      |
| Implemented behavior and acceptance                        | [Readiness](.codex/engineering/PRODUCTION_READINESS.md)                                                                    |
| Clerk auth, BFF trust boundaries, and secret hygiene       | [Security boundaries](.codex/engineering/SECURITY_BOUNDARIES.md)                                                           |
| Local files, codegen outputs, and env file safety          | [Filesystem safety](.codex/engineering/FILESYSTEM_SAFETY.md)                                                               |
| SPA/BFF, SDR Service Binding, route, and token stability   | [Compatibility](.codex/engineering/COMPATIBILITY.md)                                                                       |
| Versioning and release preparation                         | [Release guidance](.codex/engineering/RELEASE_VERSIONING.md)                                                               |

## Plan and approval

Questions, explanations, and read-only investigation do not require a plan. For changes, use normal
conversation rather than a separate plan mode.

1. Investigate read-only. Present a numbered plan listing files to create, modify, or delete and
   why, existing code or documents to reuse, tests to add or update, and verification steps.
   Identify prerequisites, risks, unresolved questions, shortcuts, and technical debt.
2. Stop before editing or running state-changing commands. Wait for explicit approval. If the
   developer requests a revision, update the plan and wait again.
3. Accept `I approve`, `approved`, `go ahead`, `code`, `do it`, or `yes, do it` as approval of the
   immediately preceding plan. Begin that work without re-showing the plan or asking again.

Approval also confirms explicitly listed developer-controlled prerequisites. Do not ask for a second
confirmation of the same information. Ask only when required information was omitted, the scope
materially changes, a separate authorization is needed, or a security condition cannot be
established by attestation.

Ordinary approval does not authorize destructive operations, credential changes, external writes,
remote mutations, deployments, publication, or changes to developer registrations. Those require
specific explicit authorization. The Git restrictions below always apply.

### Shortcuts

- `code` alone applies to the last discussed plan. Without a plan, ask what to build.
- Additional text on an approval modifies the plan before work starts. Honor the recognized
  verification modifiers below. Clarify material scope changes rather than assuming consent.
- `code, full` and `approved, full` expand verification for this slice only.
- `code, fast` and `approved, fast` mean exactly `code, skip verification` and
  `approved, skip verification`. They do not reduce implementation quality or scope.
- `skip verification` alone changes verification for this task, not approval. Do not implement an
  unapproved plan. If `full` conflicts with `fast` or `skip verification`, clarify before acting.

### Draft a commit message

## Delegation Rules

- When a user message begins with `draft` (such as `draft`, `draft staged`, or `draft focus on auth`), do not inspect git or write the message yourself. Immediately delegate the full prompt to the `commit-drafter` subagent.
- If subagents aren't available continue to When Subagents aren't available instructions

### When subagent not available

When the message begins with `draft`, inspect `git status`, `git diff` and `git diff --cached`.
Account for relevant untracked files. Treat additional text as context. Return the draft in one
copyable code block, with no commit command:

- Use Conventional Commits: `type(scope): imperative summary`, at most 72 characters.
- Use only one scope in a draft commit message (do not list multiple or comma-separated scopes;
  choose the single primary scope when changes span areas).
- Treat `release` as a protected scope reserved for release commits
  ([`.github/workflows/release.yml`](.github/workflows/release.yml)); never use `release` as the
  scope in a draft commit message.
- Follow with high-level, outcome-focused bullet points summarizing behavior and intent rather than
  enumerating file paths, not paragraphs.
- Keep each bullet point on a single line with no continuation indents.
- Never create the commit. If Git metadata is unavailable, disclose the missing evidence instead of
  inventing a diff.

## Protect developer work

### Git and concurrent edits

- Never commit, amend, or push. Leave changes uncommitted for developer review. Keep the
  [Git command restrictions](.codex/rules/git.rules) in force.
- Do not stage, reset, stash, discard, overwrite, or reorganize unrelated work. Do not initialize
  Git or change remotes as a workaround for missing metadata.
- A dirty working tree is expected. Do not require a clean tree, a commit, or a stash to begin a
  phase. Incorporate overlapping changes carefully when intent is clear. Stop for a genuine
  conflict or ambiguous scope.
- If Git inspection is unavailable, state the limitation, inspect files directly, and continue only
  where the intended edits are clear. Review changed and newly created files before handoff.

### Protected files and command output

Treat `.env`, `.env.local`, `.env.test.local`, `.env.staging.local`, `.env.production.local`,
`.dev.vars`, and ignored credentials or local configuration as developer-owned and read-only. Never
create, edit, format, replace, rename, truncate, or delete them without explicit approval naming
the exact file and change. Never expose secrets while inspecting files.

Edit [`.env.example`](.env.example) only as a template in an explicitly approved task. Use
controlled file edits and never include real credentials or machine-specific settings.

Keep generated command output in memory or under a fresh directory created with `mktemp -d`. Never
use an existing repository file as a temporary destination. Before using `>`, `>>`, `tee`,
`--output`, `--output-file`, or `--outputFile`, resolve and report the output destination. Never
direct command output to any environment file, including templates.

## Engineering priorities

Correctness, safety, efficient resource use, and maintainability take precedence over speed. Prefer
proven techniques and clear names. Explain significant performance trade-offs and flag even small
shortcuts. Do not leave a TODO in place of a design.

- Use strict TypeScript, ESM, and Biome formatting/linting across all workspaces. Verify installed
  APIs and reuse existing workspace packages before adding dependencies. Keep configuration
  external to domain/UI logic and inject validated values at boundaries.
- Keep files focused, functions and components small, and nesting shallow. Follow the size limits
  and required refactoring pass in [coding standards](.codex/engineering/CODING_STANDARDS.md).
- Bound work, memory, and request/query lifetimes. Avoid mutable global request state in BFF
  handlers and speculative abstractions across packages.
- Preserve behavior during structural refactors. Keep code movement separate from contract changes.
  Do not introduce a temporary compatibility layer without a concrete need and removal criteria.
- During an approved migration, identify any intentionally incomplete intermediate state. Preserve
  data integrity and access controls at every step. Explain unavailable checks and continue only
  within approved scope. Never characterize a partial implementation as final acceptance.

## SDR Website invariants

### Workspace and runtime boundaries

- Keep `apps/marketing` public, static, and decoupled from Clerk authentication and BFF Workers.
- Keep `apps/accounts` focused on Clerk authentication UI and allowlisted post-login redirects with
  no BFF Worker or `SDR_API` Service Binding.
- Keep the `apps/dashboard` and `apps/admin` BFF Workers strictly Web-standard (no Node-only imports
  or runtime filesystem I/O) so they run identically in local `@cloudflare/vite-plugin` dev and
  Cloudflare Workers production.
- Route all browser data requests in `apps/dashboard` and `apps/admin` through `packages/api-client`
  targeting same-origin `/api/*` BFF endpoints; never call internal SDR Worker provisioning
  endpoints directly from browser code.
- Keep styling token-driven via `packages/style` CSS custom properties and `packages/components`
  CSS Module primitives; do not scatter hardcoded brand colors or spacing literals across apps.

### Security and auth contracts

- Verify Clerk sessions server-side in the `apps/dashboard` and `apps/admin` BFF Workers on every
  protected `/api/*` route and fail closed (`401`) on missing, expired, or invalid sessions.
- Enforce server-side admin authorization on every `/api/admin/*` route in `apps/admin` and fail
  closed (`403`) for authenticated non-admin users. Never ship admin routes inside `apps/dashboard`.
- Never prefix secrets (`CLERK_SECRET_KEY`, `ADMIN_USER_IDS`, internal SDR service tokens, admin
  credentials) with `VITE_` or bundle them into client code. Treat all `VITE_*` variables as public.
- Never persist plaintext user SDR API keys in `localStorage`, `sessionStorage`, cookies, or logs;
  display a newly minted key once in memory and treat it as opaque afterward.
- Use only synthetic keys and examples in docs, fixtures, and tests. Never store real user
  credentials, private docs, or production secrets in SDR Website.

## Verification permissions

### Environment and scope

Use bare `pnpm` and the version pinned by `packageManager` in [`package.json`](package.json). Do
not work around mismatches by reinstalling with other versions. Report the mismatch and the
environment needed for validation.

Inspect scripts and their transitive commands before running them. Run resource-intensive checks
serially and wait for each final exit status. Select checks for the changed workspaces and behavior
only. A passing aggregate cannot justify omitting a needed focused check or rerunning unrelated
suites.

### Default checks

When applicable (once the monorepo is scaffolded), agents may run:

- `pnpm typecheck` or `pnpm build` (scoped via Turborepo `--filter` when appropriate) for
  TypeScript and Vite build verification.
- `pnpm lint` (Biome check) for formatting and lint verification.
- `pnpm --filter <workspace> exec vitest run <test-file>` for focused component, route, query, or
  BFF route verification.
- Read-only inspection, including `git diff --check` where Git is available.

`pnpm test` runs the full suite and requires an explicit request for the exact command (including
aliases and wrappers). Do not use an aggregate script to bypass a restriction.

Full suites, deployments (`wrangler deploy`), release or remote registry operations, persistent dev
servers (`pnpm dev` / `pnpm start`), and live external API/Clerk operations are developer-owned
unless the developer requests the exact command. Inspect references directly for documentation
changes. Permission to run a check does not authorize external changes.

### Phased work

For each intermediate slice, limit checks to applicable Biome lint, scoped typechecking/builds, and
focused Vitest files. Defer full-suite and end-to-end acceptance checks. Report exact commands,
outcomes, and planned deferrals separately from environment limitations. If a safety,
data-integrity, or correctness risk cannot be assessed responsibly within scope, stop and explain
it.

`approved, full` or `code, full` permits all locally supported, materially relevant checks for that
slice, including focused multi-file Vitest checks across affected workspaces. It does not authorize
developer-owned commands, unrelated checks, or external actions. Return to normal limits for
subsequent slices.

When the entire approved plan is implemented, run the applicable, permitted local acceptance
checks. Do not claim a deferred or unavailable check passed. Respect developer-owned commands even
at final acceptance.

### Explicit verification skip

With `skip verification` or its approved aliases, run no validation commands for this task,
including typechecks, lints, or tests. Still review the edits manually for correctness, scope, and
unintended changes. Report each skipped check as `Not run — explicitly skipped by developer`.
Resume normal verification on the next task.

## Handoff

Update affected guidance and contracts alongside changes. Apply the
[definition of done](.codex/engineering/CODING_STANDARDS.md#definition-of-done) and report:

1. Files created, modified, or removed and why.
2. Exact verification commands, outcomes, and outstanding evidence. Distinguish planned deferral,
   `Not run — developer-owned verification`, explicit skips, and environmental limitations.
3. Assumptions and unresolved questions.
4. Behavior changes, trade-offs, debt, remaining risks, and any pre-existing violations relevant to
   the task. Keep the report proportional to the work.
