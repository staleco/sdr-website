# SDR Website (`@staleco/sdr-web`)

Client monorepo for **SDR (System Design Record)** by Stale Co. Hosts the public marketing site,
dedicated Clerk auth app (`accounts.*`), authenticated user dashboard (`dashboard.*` — API keys,
scopes, usage telemetry, and settings), and isolated internal admin portal (`admin.*`). The SDR
DS&A/systems reference catalog, HTTP API, Go CLI, and MCP server live in the separate `SDR`
repository.

## Workspaces

| Workspace                                      | Package                       | Purpose                                                                           |
| ---------------------------------------------- | ----------------------------- | --------------------------------------------------------------------------------- |
| [`apps/marketing`](apps/marketing)             | `@staleco/sdr-marketing`      | Public static marketing site (React, Vite, TanStack Router, CSS Modules)          |
| [`apps/waitlist`](apps/waitlist)               | `@staleco/sdr-waitlist`       | Waitlist email verification, receipts and removal (Hono, D1; local intake only) |
| [`apps/accounts`](apps/accounts)               | `@staleco/sdr-accounts`       | Dedicated Clerk Sign-In / Sign-Up static SPA (`accounts.*`)                       |
| [`apps/dashboard`](apps/dashboard)             | `@staleco/sdr-dashboard`      | Authenticated user dashboard + thin Web-standard Hono BFF Worker (`/api/*`)       |
| [`apps/admin`](apps/admin)                     | `@staleco/sdr-admin`          | Isolated internal admin portal + Admin Hono BFF Worker (`/api/admin/*`)           |
| [`packages/style`](packages/style)             | `@staleco/sdr-style`          | SDR CSS custom-property tokens, base styles, brand mark, and theme helpers        |
| [`packages/components`](packages/components)   | `@staleco/sdr-components`     | Shared React primitives and a `/marketing` collection built on SDR styles          |
| [`packages/api-client`](packages/api-client)   | `@staleco/sdr-api-client`     | Typed HTTP clients and shared DTOs for same-origin `/api/*` BFF calls             |

## Requirements

- Node.js `>=22` (developed on Node `v24.20.0`)
- `pnpm` `12.5.1` (pinned in [`package.json`](package.json))
- The bundled `workerd` runtime requires macOS `13.5+` or Linux with glibc `2.35+`

## Common commands

```bash
pnpm install        # Install workspace dependencies
pnpm lint           # Run Biome lint & formatting checks
pnpm typecheck      # Run strict TypeScript checks across workspaces
pnpm build          # Build all workspaces (also generates TanStack route trees)
pnpm test           # Run all workspace Vitest suites
pnpm dev            # Run marketing (5173), accounts (5174), dashboard (5175), admin (5176) locally
```

Copy [`.env.example`](.env.example) to local ignored env files before testing live Clerk
authentication. Root `.env.local` supplies browser `VITE_*` vars to the four SPAs (each app sets
`envDir` to the monorepo root, and only `VITE_*` values are exposed to the client), while
`apps/<app>/.dev.vars` holds Worker secrets.

For [local waitlist intake](docs/setup/deployment.md#local-waitlist-intake), run the Node
server separately and enable intake in marketing. SQLite persists registrations across restarts.
The browser and server use Cloudflare's public Turnstile test keys, so manual signup needs an
internet connection but no account or Wrangler. Automated tests run offline. The default form
sends no address and loads no challenge.

New local requests produce a verification preview in `apps/waitlist/.local/mail/`. Follow its
link and choose **Confirm my email** on `/verify` to [join the waitlist](docs/architecture/overview.md#waitlist-email-verification).
The welcome preview links to `/unsubscribe`, where removal also requires a click. Reopen the
original email after refreshing either page. Use synthetic addresses and keep previews private.
Node never sends real email.

[Marketing analytics](docs/setup/deployment.md#waitlist-analytics) is optional and off by default.
Configured builds offer a choice on public product pages and preferences under Cookies.

For [SDR Accounts](apps/accounts), set `VITE_CLERK_PUBLISHABLE_KEY` to your Clerk development
publishable key. Visit `/sign-in` or `/sign-up` on port `5174`. Both forms accept a `redirect_url`
on the configured dashboard or admin origin; other destinations fall back to the dashboard.
Signed-in users can manage their profile or sign out from the account menu. Use the same Clerk
instance for the dashboard and admin Workers, keeping `CLERK_SECRET_KEY` server-side.

For [SDR Dashboard](apps/dashboard), configure `VITE_ACCOUNTS_URL` for sign-in and sign-out and
`VITE_DASHBOARD_URL` in Accounts for the return origin. With the same publishable key, visit `/`
on port `5175`. Overview, API Keys (`/keys`), Mint API Key (`/keys/new`) and Usage (`/usage`)
check the Clerk user against `GET /api/me` before showing the workspace. The optional `VITE_MARKETING_URL` supplies
the documentation link to `/capabilities`. Inventory, key actions, limits and telemetry show
unavailable states until the [planned APIs](docs/roadmap.md) exist.

`pnpm dev` runs the `apps/dashboard` and `apps/admin` BFFs on `workerd` where the host supports it.
On hosts below macOS `13.5`, where the `workerd` binary cannot load, both BFFs are served on Node
through Vite middleware instead, reading `CLERK_SECRET_KEY`, `CLERK_PUBLISHABLE_KEY`, and
`ADMIN_USER_IDS` from `apps/<app>/.dev.vars` or `.env.local`. Set `SDR_DEV_RUNTIME=workerd` or
`SDR_DEV_RUNTIME=node` to choose explicitly. `pnpm build` always bundles the Cloudflare Workers
runtime. Edits to `.env.local` or `.dev.vars` are picked up on the next request without restarting
the dev server.

## Commits & Versioning (Commitizen Python)

Conventional Commits and synchronized monorepo versioning are configured for Python Commitizen in
[`.cz.toml`](.cz.toml) using root [`package.json`](package.json) as the version provider across
all workspace manifests:

```bash
uvx --from commitizen cz commit                              # Interactive Conventional Commit
uvx --from commitizen cz check --rev-range origin/main..HEAD # Validate commit messages
uvx --from commitizen cz bump --dry-run                      # Preview SemVer bump & changelog
```

Using `uvx --from commitizen cz` avoids collisions with any global Node `cz` binary on `PATH`.

## Documentation

- [Documentation Index](docs/README.md)
- [What is a System Design Record?](docs/what-is-sdr.md)
- [Architecture Overview](docs/architecture/overview.md)
- [Architecture Decision Records (ADRs)](docs/decisions/README.md)
- [BFF API Reference](docs/architecture/bff-api.md)
- [Design System](docs/architecture/design-system.md)
- [Deployment Guide](docs/setup/deployment.md)
- [Features Matrix](docs/FEATURES.md)
- [Roadmap](docs/roadmap.md)
