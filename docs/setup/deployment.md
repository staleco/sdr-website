# Deployment Guide (Cloudflare Workers)

The four browser apps use **Cloudflare Workers Static Assets**. The standalone waitlist Worker
has no static assets or public route.

## Local commands

Requires Node.js `>=22` (developed on Node `v24.20.0`) and `pnpm` `12.5.1` (pinned in
[`package.json`](../../package.json)). The bundled `workerd` runtime requires macOS `13.5+` or
Linux with glibc `2.35+`. Run these from the repository root:

```bash
pnpm install        # Install workspace dependencies
pnpm lint           # Run Biome lint & formatting checks
pnpm typecheck      # Run strict TypeScript checks across workspaces
pnpm build          # Build all workspaces (also generates TanStack route trees)
pnpm test           # Run all workspace Vitest suites
pnpm dev            # Run marketing (5173), accounts (5174), dashboard (5175), admin (5176) locally
```

Copy [`.env.example`](../../.env.example) to root `.env.local` for browser `VITE_*` variables and to
`apps/<app>/.dev.vars` for Worker secrets. Only `VITE_*` values reach the client. `pnpm dev` runs
the dashboard and admin BFFs on `workerd` where the host supports it and falls back to Node
elsewhere; set `SDR_DEV_RUNTIME=workerd` or `SDR_DEV_RUNTIME=node` to force either. Edits to
`.env.local` or `.dev.vars` are picked up on the next request without restarting the dev server.

Conventional Commits and synchronized monorepo versioning use Python Commitizen configured in
[`.cz.toml`](../../.cz.toml):

```bash
uvx --from commitizen cz commit                              # Interactive Conventional Commit
uvx --from commitizen cz check --rev-range origin/main..HEAD # Validate commit messages
uvx --from commitizen cz bump --dry-run                      # Preview SemVer bump & changelog
```

Using `uvx --from commitizen cz` avoids collisions with any global Node `cz` binary on `PATH`.

## `apps/marketing` (`sdr-marketing`, `<domain>`)

- Config: [`apps/marketing/wrangler.jsonc`](../../apps/marketing/wrangler.jsonc)
- Serves static Vite output (`./dist`) with SPA fallback (`not_found_handling: "single-page-application"`).
- Public build-time variable: `VITE_ACCOUNTS_URL` (defaults to `http://localhost:5174`).
- Configure [public waitlist inputs](#waitlist-operating-controls) at build time.
- Requires no Clerk keys or Worker secrets.

### Waitlist analytics

The default build does not read analytics preferences, show a prompt or send analytics requests.
The following public build inputs must all be set for the marketing app to offer a choice:

| Variable | Required value |
| --- | --- |
| `VITE_WAITLIST_ANALYTICS` | Exactly `true` |
| `VITE_POSTHOG_REGION` | `eu` or `us`, matching the reviewed project |
| `VITE_POSTHOG_PROJECT_TOKEN` | Public `phc_` project token, never a personal API key |

Supply these in the build environment so Turbo hashes their values. When changing local env files,
build directly with `pnpm --filter @staleco/sdr-marketing build` to bypass cached output. To
disable collection, remove the switch and rebuild and redeploy. An already open tab can continue
using its original bundle; confirm a provider-side emergency stop before rollout.

Complete [legal publication](#legal-publication) and the [provider checks](../architecture/data-platform.md#activation-and-future-expansion)
before enabling production. Confirm the ingest host in the site's `connect-src` policy, anonymous
capture, IP suppression, disabled geolocation and permitted properties on received events.
Use separate test and production projects. Review campaign codes before distributing links.
Check the [version 3 event contract](../architecture/data-platform.md#initial-event-contract):
only a new confirmation with current consent sends `waitlist_registration_completed`.
Verify that neither private page sends page views, navigation clicks or private links.

### Legal publication

The [waitlist policies](../README.md#legal-copy) are compiled into `/privacy`, `/terms` and
`/cookies`. Rebuild marketing after a copy change. Confirm the operator’s legal identity,
contact address, applicable jurisdictions, effective dates, providers and retention practices
before publication. Waitlist receipts are outbound only. Verify that the website and policies
direct removal requests to the unsubscribe link or a separate monitored contact rather than
asking visitors to reply. The public form does not transmit addresses.

The launch files are independent drafts outside the website bundle. Before public account signup,
check the actual Clerk registration fields, identity providers, cookies and session lifetimes.
Confirm the privacy, support and abuse reporting channels, key handling, data locations,
international transfers, retention and deletion schedules. Replace the waitlist imports with
the reviewed launch documents, add `/acceptable-use` and link the appropriate policies from
Accounts. Verify the [analytics activation checks](../architecture/data-platform.md#activation-and-future-expansion)
separately. Publishing a document does not activate analytics.

## `apps/waitlist` (`sdr-waitlist`)

### Local waitlist intake

Use synthetic addresses only. With Node `22.19+` or the project's Node `24.20.0`, run these
commands from the repository root in separate terminals. Local signup needs no Wrangler,
`workerd`, Cloudflare credentials or manual migration.

```bash
pnpm --filter @staleco/sdr-waitlist dev:local
VITE_WAITLIST_INTAKE=true pnpm --filter @staleco/sdr-marketing dev
```

Open `http://localhost:5173`. Vite proxies `/waitlist/signup`, `/waitlist/verify` and
`/waitlist/unsubscribe` to the [Node server](../../apps/waitlist/scripts/dev.ts)
on `127.0.0.1:8788`. Submit a fresh synthetic address twice within 60 seconds, reloading
between attempts. Both show the same inbox prompt, with one pending request and no membership.
The marketing switch requires exactly
`true` and a loopback hostname. The [shared handler](../architecture/overview.md#waitlist-intake)
separately checks the origin and host. Analytics is independent.

Manual registration requires internet access. After the first valid submission attempt, Vite
development builds load Turnstile with Cloudflare's public success test sitekey by default.
The Node adapter calls Siteverify with the matching public test secret. This response uses
`example.com` and omits the action. To exercise the failure or interactive widget, start
marketing with `VITE_TURNSTILE_SITE_KEY` set to Cloudflare's visible failure test key
`2x00000000000000000000AB` or interactive test key `3x00000000000000000000FF`.
Use test keys only with the local Node adapter. The [offline tests](../../apps/waitlist/src/turnstile.test.ts)
simulate expiry, replay and mismatched actions and hosts. Test keys cannot validate a real
widget's domain restrictions or demonstrate production replay protection.

The server applies the [D1 migrations](../../apps/waitlist/migrations) in order to SQLite
at `apps/waitlist/.local/waitlist.sqlite`. It upgrades older databases in one transaction,
preserving registrations and invitations without sending backdated receipts. This Git-ignored file
persists across restarts and is separate from Cloudflare D1. All local clients share a rolling
limit of ten attempts per minute. Restarting the server resets only the in-memory limit.
The [HTTP tests](../../apps/waitlist/scripts/local-server.test.ts) exercise this adapter
without touching the development database.

For a new address, inspect the newest verification preview in `apps/waitlist/.local/mail/`.
The Node server runs cleanup and checks both queues every second. A permitted resend replaces
the link. The [local mailbox](../../apps/waitlist/scripts/local-mail.ts) writes private HTML
files without contacting an email provider. Discard previews when finished.

Follow **Confirm my email** in the preview. Check that `/verify` clears the fragment and waits
for a second click before sending `POST /waitlist/verify`. Confirm and look for a new welcome
preview. Reopen the verification link and confirm again before expiry: the page should report
an existing membership without another receipt. For expired or replaced links, use **Request
a new link** to return to the form and enter the address again.

For an offline check of the [confirmation API](../architecture/overview.md#waitlist-email-verification),
run `pnpm --filter @staleco/sdr-waitlist exec vitest run scripts/local-server.test.ts`.
The test uses a temporary database, synthetic HTML previews and a loopback HTTP server.

For an existing welcome preview, follow **Unsubscribe** to `http://localhost:5173/unsubscribe`. Opening the page leaves the
entry intact. Confirm removal to send `POST /waitlist/unsubscribe` through the Vite proxy.
Reopen the original email after a refresh because the page clears the URL fragment. A fresh
signup after removal requires verification again; the old link no longer applies.

### Local waitlist administration

Start [local intake](#local-waitlist-intake) and marketing. Use the same Clerk development
instance for Accounts and Admin. Set `VITE_ADMIN_URL` to `http://localhost:5176` for the
Accounts return allowlist and `VITE_ACCOUNTS_URL` to `http://localhost:5174` for Admin.
Provide the admin Worker secrets below, including your development user ID in `ADMIN_USER_IDS`.
In separate terminals:

```bash
pnpm --filter @staleco/sdr-accounts dev
SDR_DEV_RUNTIME=node pnpm --filter @staleco/sdr-admin dev
```

Visit `http://localhost:5176/waitlist`. Manual authentication needs Clerk connectivity.
The Node BFF connects to `apps/waitlist/.local/admin/review.sock` in a private directory
owned by the current OS user. Use the same user for both processes and a checkout path
short enough for the full socket path to fit 103 bytes. No Wrangler, Cloudflare credentials
or public management port are required. A missing socket returns `503`.

Use synthetic addresses. **Add address** queues verification; **Invite to waitlist** queues
an invitation. Inspect the private HTML preview, confirm on `/verify`, then refresh Admin.
Check that the entry moves from pending to confirmed. **Remove** requires confirmation and
invalidates the entry's links. Public signup works without starting Admin or Accounts.

### Waitlist operating controls

The [checked-in Worker](../../apps/waitlist/wrangler.jsonc) has no public route, disables
`workers.dev` and preview URLs, and defaults to **intake off, dispatch off**. Its zero D1 ID
is a placeholder. The Node server uses its own loopback policy and preview mailbox.

| Where | Setting | Effect |
| --- | --- | --- |
| Marketing build | `VITE_WAITLIST_ORIGIN` | Exact HTTPS origin of this deployment, e.g. `https://sdr.example`. Required even when only verifying or unsubscribing. |
| Marketing build | `VITE_WAITLIST_INTAKE`, `VITE_TURNSTILE_SITE_KEY` | Only `true` with a non-test public site key enables signup and public resends. |
| Worker | `WAITLIST_ORIGIN` | Same origin as the build. Used for request admission and email links. Use lowercase DNS names without a port, path or trailing slash. |
| Worker | `TURNSTILE_HOSTNAMES`, `TURNSTILE_SECRET` | Exact hostname list and a Worker secret for server-side verification. Never put the secret in a browser build. |
| Worker | `WAITLIST_INTAKE` | Only `true` accepts public signup and resends, including from cached pages. |
| Worker | `WAITLIST_DISPATCH` | Only `true` enables scheduled sending. Pausing also blocks public signup, admin additions, invitations and resends. |

Set the public values in the build environment so [Turbo](../../apps/marketing/turbo.json)
hashes them. Rebuild to change them. Keep both origin settings in place during pauses.
Verification and unsubscribe use neither the signup flags nor Turnstile. They still need
the correct routes, origin, D1 and rate limiter. A confirmation queues its welcome receipt
even when dispatch is paused. Admin search and removal remain available through the private binding.

### Public activation prerequisites

Complete the following in an isolated environment with controlled recipients before enabling
public intake. The [offline tests](../../apps/waitlist/src/production.test.ts) exercise the
configuration and pause behavior with SQLite and simulated providers.

1. Register a managed widget for the reviewed marketing hosts. Supply the public
   `VITE_TURNSTILE_SITE_KEY` at build time and `TURNSTILE_SECRET` as a Worker secret.
   Set `TURNSTILE_HOSTNAMES` on the Worker to a comma-separated list of exact frontend
   hostnames without schemes, ports, wildcards or loopback names. Include the hostname of
   `WAITLIST_ORIGIN`. The Worker rejects dummy secrets and tokens for other listed hosts.
   Review the site's `script-src` and `frame-src` rules for `https://challenges.cloudflare.com`.
2. Bind a dedicated D1 database per environment, apply all four [migrations](../../apps/waitlist/migrations) in order
   and confirm a unique `SIGNUP_LIMIT` namespace. The limit is ten attempts per 60 seconds per
   key per Cloudflare location, not a global quota. The Worker uses `CF-Connecting-IP` solely
   as a limiter key, falling back to one shared key if absent. Keep request bodies, addresses,
   link credentials and IPs out of logs. Check platform logging and retention independently.
3. Confirm Cloudflare Email Sending eligibility for external recipients and verify the sending
   domain `sdr.stale.com` and its DNS records. Check that `WAITLIST_MAIL` allows only the
   `WAITLIST_FROM` address, `no-reply@sdr.stale.com`. Check provider retention,
   suppression and link rewriting. Keep tracking disabled. In a separate environment, verify
   the sender `Stale Co. <no-reply@sdr.stale.com>`, the absence of a `Reply-To` header and
   the automated email notice in HTML and plain text. Check inline images, light and dark
   layouts, blocked images and intact link fragments in real desktop and mobile mail clients.
   Test removal and delivery failures.
4. Route the reviewed marketing host's `/waitlist/*` path to `sdr-waitlist` ahead of the SPA
   (e.g. `https://sdr.example/waitlist/*`). Preserve the original host. Verify that signup,
   verification and unsubscribe reach the Worker, query strings are rejected and all other
   paths under that prefix return `404`. Keep `/verify` and `/unsubscribe` on the static site.
   Never route admin operations through this host. Check the [private binding](#appsadmin-sdr-admin-admindomain).
   Verify [legal publication](#legal-publication), monitored removal, deletion and restore
   procedures, including reapplying removals before resuming delivery after a restore.
5. Verify that the configured one-minute Cron Trigger runs [bounded cleanup](../architecture/overview.md#waitlist-email-verification)
   with dispatch off. Check capacity for [ten messages per run](../architecture/overview.md#waitlist-receipts-and-removal).
   Monitor scheduled failures, queue age, failed counts and overdue deletions without personal data.
   Enable dispatch only after checking the link destinations and outstanding queue.
   Verify the `waitlist_signup` action and hostname with a real challenge. Check one successful
   redemption and a subsequent replay rejection, allowing for Cloudflare's propagation delay.
   Test duplicate entries, rate limits, outages and retries before accepting public submissions.
6. Verify [email confirmation](../decisions/0012-waitlist-email-verification.md) on D1.
   Test just before and exactly at expiry, delayed delivery, resend limits, replacement links,
   concurrent confirmation and cleanup of unconfirmed requests. Opening a link must not enroll
   anyone. Test both public signup and optional invitations to join. Only confirmed members
   receive welcome emails.
7. Assign an owner to `support@sdr.stale.com` and verify inbound delivery and handling of
   verification and removal requests. Check the [contact addresses](../decisions/0012-waitlist-email-verification.md#contact-addresses)
   in error screens and waitlist policies. Confirm that no automated email sets `Reply-To`.

For an authorized launch, verify the route and schedule with intake off. Enable dispatch,
then Worker intake, then publish the matching marketing build with signup enabled.
Check a controlled signup through confirmation and removal. Analytics is optional.

### Pause, recovery and rollback

- **Pause public signup:** set `WAITLIST_INTAKE` to `false` first. Check for `503` on signup
  from an older page. Disable `VITE_WAITLIST_INTAKE` on the next build. Queued mail and
  admin invitations can continue.
- **Stop sending:** set `WAITLIST_DISPATCH` to `false` too. Leave the Cron Trigger running
  for retention. In-flight sends may finish. Verify confirmation and removal still work.
  Do not change the origin or disable the whole `/waitlist/*` route.
- **Recover:** keep intake and dispatch off. Retain the upgraded schema. For a restore,
  reconcile removals and consumed or replaced links before serving restored data. Check
  queue age, expiry, provider acceptance and outstanding claims before restarting dispatch.
  Existing verification deadlines do not move. Recheck the private pages, then reopen in
  launch order. Never roll back to a handler that bypasses double opt-in.

After changing Worker bindings, regenerate the checked-in declarations on a Wrangler-capable
host with `pnpm --filter @staleco/sdr-waitlist exec wrangler types --include-runtime=false --include-main-module=false --strict-vars=false`.

## `apps/accounts` (`sdr-accounts`, `accounts.<domain>`)

- Config: [`apps/accounts/wrangler.jsonc`](../../apps/accounts/wrangler.jsonc)
- Serves static Vite output (`./dist`) with SPA fallback (`not_found_handling: "single-page-application"`).
- Dedicated Clerk Sign-In / Sign-Up SPA (no BFF Worker or `SDR_API` Service Binding).
- Public build-time variables:
  - `VITE_CLERK_PUBLISHABLE_KEY`
  - `VITE_DASHBOARD_URL` (default post-auth destination and allowlisted redirect origin)
  - `VITE_ADMIN_URL` (optional additional allowlisted redirect origin for internal admins)
  - `VITE_MARKETING_URL` (destination of the SDR logo and wordmark; defaults to `http://localhost:5173` in development)
  - `VITE_PRIVACY_URL` and `VITE_TERMS_URL` (optional footer links; use the marketing `/privacy`
    and `/terms` URLs only when their policies cover account registration)
- Set the public links to absolute HTTP(S) URLs without embedded credentials. Production builds
  omit missing or invalid links. These links do not authorize post-login redirects.
- **Clerk DNS note:** Clerk's hosted Account Portal defaults to `accounts.<domain>`. Disable Clerk's
  hosted Account Portal when deploying `apps/accounts` to `accounts.<domain>` (or deploy to
  `auth.<domain>`).

## `apps/dashboard` (`sdr-dashboard`, `dashboard.<domain>`)

- Config: [`apps/dashboard/wrangler.jsonc`](../../apps/dashboard/wrangler.jsonc)
- Built with `@cloudflare/vite-plugin`, serving the React SPA alongside the thin Hono BFF Worker
  with `run_worker_first: ["/api/*"]`.
- **Public build-time variables (browser):**
  - `VITE_CLERK_PUBLISHABLE_KEY`
  - `VITE_ACCOUNTS_URL` (required production sign-in and sign-out target; use the Accounts
    origin without embedded credentials)
  - `VITE_MARKETING_URL` (optional; links Documentation to the marketing `/capabilities` page)
- **Worker secrets (never prefix with `VITE_`):**
  - `CLERK_SECRET_KEY` — set locally in `.dev.vars` and in production via `wrangler secret put`.
  - `CLERK_PUBLISHABLE_KEY` — optional Worker-side companion to `CLERK_SECRET_KEY`.
- **Service Binding (Phase 3–4):**
  - Uncomment `services` in `apps/dashboard/wrangler.jsonc` to bind `SDR_API` to the deployed `sdr`
    Cloudflare Worker before enabling live account, key-management, and telemetry endpoints.

## `apps/admin` (`sdr-admin`, `admin.<domain>`)

- Config: [`apps/admin/wrangler.jsonc`](../../apps/admin/wrangler.jsonc)
- Built with `@cloudflare/vite-plugin`, serving the isolated admin SPA alongside the Admin Hono BFF
  Worker with `run_worker_first: ["/api/*"]`.
- **Defense in depth:** Protect `admin.<domain>` with **Cloudflare Access (Zero Trust)** at the edge
  in addition to server-side Clerk session and admin privilege checks in the BFF.
- **Public build-time variables (browser):**
  - `VITE_CLERK_PUBLISHABLE_KEY`
  - `VITE_ACCOUNTS_URL`
- **Worker secrets (never prefix with `VITE_`):**
  - `CLERK_SECRET_KEY`
  - `CLERK_PUBLISHABLE_KEY` (optional)
  - `ADMIN_USER_IDS` — comma-separated allowlist of authorized Clerk admin user IDs.
- **Service Bindings:** `WAITLIST_ADMIN` targets the `WaitlistAdmin` named entrypoint on
  `sdr-waitlist`. Limit this capability to the admin BFF. Apply migrations and make that
  entrypoint available before enabling Admin. Verify Access, `401`/`403`, same-origin POSTs,
  audit cleanup and the [waitlist operations](../architecture/bff-api.md#waitlist-management)
  with synthetic data. Keep invocation logging, request body capture and tracing disabled.
  Add `SDR_API` separately for future account operations.

## Rollback

Deployments are developer-owned (`wrangler deploy`). Roll back faulty releases with
`wrangler rollback` for the affected Worker (`sdr-marketing`, `sdr-waitlist`, `sdr-accounts`,
`sdr-dashboard` or `sdr-admin`). Follow the [waitlist pause procedure](#pause-recovery-and-rollback)
first. Rolling back Worker code does not undo D1 migrations or remove registrations.
Check schema compatibility and deployed settings before reopening.
