# Deployment Guide (Cloudflare Workers)

The four browser apps use **Cloudflare Workers Static Assets**. The standalone waitlist Worker
has no static assets. Only [staging Marketing](#staging-marketing-domain) declares a hostname.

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

## Waitlist staging

Use the `staging` environment in each workspace's `wrangler.jsonc`. Top-level configuration
keeps the existing production names. The targets below are repository configuration; confirm
the Cloudflare account, zone and deployed resources separately before publishing.

| Workspace root | Staging Worker | Production Worker |
| --- | --- | --- |
| [`apps/waitlist`](../../apps/waitlist/wrangler.jsonc) | `sdr-waitlist-staging` | `sdr-waitlist` |
| [`apps/marketing`](../../apps/marketing/wrangler.jsonc) | `sdr-marketing-staging` | `sdr-marketing` |
| [`apps/accounts`](../../apps/accounts/wrangler.jsonc) | `sdr-accounts-staging` | `sdr-accounts` |
| [`apps/admin`](../../apps/admin/wrangler.jsonc) | `sdr-admin-staging` | `sdr-admin` |

### Build and select a target

Run from the repository root with the public inputs for **one environment** supplied to the
build process. Use a clean build environment: Vite also reads local files, and Turbo hashes
the declared process variables, not the contents of ignored files. These commands only
build and check configuration:

```bash
pnpm --filter @staleco/sdr-waitlist exec vitest run scripts/environments.test.ts
CLOUDFLARE_ENV=staging pnpm build --filter=@staleco/sdr-admin --filter=@staleco/sdr-accounts --filter=@staleco/sdr-marketing --filter=@staleco/sdr-waitlist --concurrency=1 -- --mode staging
```

- **Admin:** pair `CLOUDFLARE_ENV=staging` with Vite `--mode staging`. The Cloudflare Vite
  plugin resolves bindings during the build. The build rejects a mismatched Worker or RPC
  target. Check `apps/admin/dist/sdr_admin/wrangler.json` before deploying the generated
  configuration. A deploy flag cannot change the build's target.
- **Marketing and Accounts:** Vite mode selects browser inputs. Select `--env staging` with
  Wrangler when publishing each workspace's static `dist` output.
- **Waitlist:** Wrangler uses `src/index.ts` and the source configuration. Select `--env staging`
  for staging operations including D1 migrations. The Vite build alone selects no database.
- **Production:** rebuild from the same reviewed revision in a separate job with production
  inputs, default Vite mode and `CLOUDFLARE_ENV` unset. Use Wrangler's top-level configuration
  (`--env ""` for source configs). Both targets write to the same workspace output paths.

### Staging Marketing domain

The first deployment publishes **only the public static Marketing site**. The
[staging configuration](../../apps/marketing/wrangler.jsonc) attaches `staging.sdr.staleco.com`
to `sdr-marketing-staging` on deployment. Waitlist intake and analytics stay off. The
`/waitlist/*` API and the Accounts and Admin sites are separate deployments.

Before publishing, check for a conflicting DNS record, Worker route or Custom Domain on that
exact hostname. Leave the zone wildcard in place. Cloudflare [Custom Domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/)
create DNS and issue the HTTPS certificate automatically. No parent `sdr.staleco.com` record
is required.

After [deployment](#github-and-workers-builds), check **Workers & Pages → sdr-marketing-staging
→ Settings → Domains & Routes**. Confirm the Custom Domain is active, then open
`https://staging.sdr.staleco.com` in a private window. Verify trusted HTTPS, a direct reload
of `/access` and no Turnstile, signup or analytics requests on a test submission.

Cloudflare Access for Marketing is deferred. Before adding it, account for the
[waitlist client](../../apps/marketing/src/lib/waitlist.ts) omitting cookies on `/waitlist/*`.
The [Admin Access requirement](#provision-and-verify-staging) still applies.

### GitHub and Workers Builds

Cloudflare runs the build and Wrangler deployment on its [hosted build image](https://developers.cloudflare.com/workers/ci-cd/builds/build-image/).
No local Wrangler or `workerd` is needed. For the first Marketing deployment:

1. Check that the reviewed commit is on the intended GitHub branch of `staleco/SDR-website`.
   Confirm that `apps/marketing/wrangler.jsonc` on that branch declares the staging Custom Domain.
   Workers Builds cannot see uncommitted changes or local-only commits.
2. After GitHub connection approval, go to **Workers & Pages → Create application → GitHub**.
   Authorize the Cloudflare Workers & Pages app for this repository and select it.
3. Set the Worker name to `sdr-marketing-staging` and root directory to `apps/marketing`.
   Set **Production branch** to the reviewed branch for this staging Worker. Cloudflare
   defaults to the repository's default branch. Disable preview builds and use the Marketing
   commands below. The deploy command's `--env staging` selects the Wrangler environment.
4. Set these **build variables**. Leave Accounts, Turnstile and PostHog keys unset.

   | Variable | Value |
   | --- | --- |
   | `NODE_VERSION` | `24.20.0` |
   | `PNPM_VERSION` | `12.5.1` (matches the [repository pin](../../package.json)) |
   | `VITE_WAITLIST_ORIGIN` | `https://staging.sdr.staleco.com` |
   | `VITE_WAITLIST_INTAKE` | `false` |
   | `VITE_WAITLIST_ANALYTICS` | `false` |

5. **Save and Deploy** starts publication. Select it only after deployment approval.
   Check the build log for the expected commit, workspace lockfile and staging Worker name.
   Verify the [staging domain](#staging-marketing-domain). Subsequent pushes to the selected
   branch can redeploy this Worker automatically.

Use one [Workers Builds project per Worker](https://developers.cloudflare.com/workers/ci-cd/builds/advanced-setups/)
with the corresponding [workspace root](#waitlist-staging). Connect the other Workers only
after their prerequisites and approvals are in place.

| Staging Worker | Build command | Deploy command (publishes) |
| --- | --- | --- |
| `sdr-waitlist-staging` | `pnpm build --mode staging` | `pnpm exec wrangler deploy --env staging` |
| `sdr-marketing-staging` | `pnpm build --mode staging` | `pnpm --dir ../waitlist exec wrangler deploy --cwd ../marketing --env staging` |
| `sdr-accounts-staging` | `pnpm build --mode staging` | `pnpm exec wrangler deploy --env staging` |
| `sdr-admin-staging` | `CLOUDFLARE_ENV=staging pnpm build --mode staging` | `pnpm exec wrangler deploy --config dist/sdr_admin/wrangler.json` |

Marketing uses the installed waitlist Wrangler CLI with the Marketing working directory.
Watch each app, shared packages, the lockfile, root configuration and marketing's waitlist
policy sources. Supply only public app inputs to builds. Configure Worker secrets separately
at runtime. The Admin Vite plugin can copy local secrets into a preview `.dev.vars` file;
exclude it from artifacts and use clean checkouts for deployment.

### Migrate staging D1

The staging `WAITLIST_DB` binding in [Wrangler configuration](../../apps/waitlist/wrangler.jsonc)
points to the provisioned `sdr-waitlist-staging` database. Creating the database and building
the Worker do not apply the schema.

Run these steps from the repository root in an interactive terminal with Wrangler signed in
to the account that owns `staleco.com`. Wrangler authentication is separate from OpenCode.
First check the remote database without modifying it:

```bash
pnpm --filter @staleco/sdr-waitlist exec wrangler d1 info sdr-waitlist-staging --env staging --json
```

Compare the returned `name` and `uuid` with the staging `database_name` and `database_id`
in the configuration. Stop on a mismatch. For the first migration, expect an empty database.
Do not use `d1 migrations list` as a read-only check: Wrangler can create `d1_migrations`.

With D1 write access, apply the [migrations](../../apps/waitlist/migrations) to staging:

```bash
pnpm --filter @staleco/sdr-waitlist exec wrangler d1 migrations apply sdr-waitlist-staging --env staging --remote
```

For a new database, confirm only these four files, in order:

1. `0001_waitlist.sql` — registrations
2. `0002_waitlist_email.sql` — welcome receipts and removal links
3. `0003_waitlist_verification.sql` — pending requests, resends and confirmation
4. `0004_waitlist_review.sql` — admin entry IDs, commands and audit records

Verify that Wrangler reports no pending migrations:

```bash
pnpm --filter @staleco/sdr-waitlist exec wrangler d1 migrations list sdr-waitlist-staging --env staging --remote
```

If a migration fails, keep intake and dispatch off. Earlier successful migrations remain
applied. Check the remaining files against the failure before retrying with Wrangler.
Pasting the SQL into the dashboard would bypass Wrangler's migration history.

### Provision and verify staging

1. Confirm distinct HTTPS hostnames, verify the rate-limit namespace is unused and
   [migrate the staging database](#migrate-staging-d1) before deploying the Worker.
2. Supply staging-only Turnstile settings, a separate Clerk instance and Admin secrets. Use
   the same staging Clerk instance for Accounts and Admin. Configure the Accounts dashboard
   destination and Admin return origin for staging. Never use production as a redirect fallback.
3. Keep intake and dispatch off. Check the sender domain independently of the marketing domain.
   The staging binding permits only a synthetic `.test` recipient. Before a live mail check,
   substitute a controlled recipient allowlist in the private deployment configuration. Keep
   real recipient addresses out of Git and logs. Verify both the sender and recipient restrictions.
4. Provision the waitlist Worker before Admin. Configure Cloudflare Access for the entire Admin
   host before adding its route. Follow the [Marketing domain steps](#staging-marketing-domain).
   Accounts, Admin and Waitlist still have empty staging route lists. Configure separate
   hostnames for Accounts and Admin. Route `staging.sdr.staleco.com/waitlist/*` to
   `sdr-waitlist-staging` when ready. Keep `workers.dev` and preview URLs disabled.
5. Check Access denial, then check `401` without Clerk, `403` for a non-admin and successful
   Admin search through `sdr-waitlist-staging` with an authorized session. Confirm isolation
   using synthetic entries. Complete the [activation checks](#public-activation-prerequisites)
   and rehearse [pause and recovery](#pause-recovery-and-rollback) before approving production.

## `apps/marketing` (`sdr-marketing`, `<domain>`)

- Config: [`apps/marketing/wrangler.jsonc`](../../apps/marketing/wrangler.jsonc)
- Serves static Vite output (`./dist`) with SPA fallback (`not_found_handling: "single-page-application"`).
- `VITE_ACCOUNTS_URL` defaults to `http://localhost:5174` only in development. Deployed builds
  omit Accounts links without a valid HTTPS destination. Waitlist signup works independently.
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
asking visitors to reply. With intake enabled, the form sends addresses only to the
same-origin waitlist endpoint.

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
`workers.dev` and preview URLs, and defaults to **intake off, dispatch off**. Only the
production D1 ID is a placeholder. The Node server uses its own loopback policy and preview mailbox.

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
   domain `sdr.staleco.com` and its DNS records. Check that `WAITLIST_MAIL` allows only the
   `WAITLIST_FROM` address, `no-reply@sdr.staleco.com`. Check provider retention,
   suppression and link rewriting. Keep tracking disabled. In a separate environment, verify
   the sender `Stale Co. <no-reply@sdr.staleco.com>`, the absence of a `Reply-To` header and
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
7. Assign an owner to `support@sdr.staleco.com` and verify inbound delivery and handling of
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
  - `VITE_DASHBOARD_URL` (required outside development; default post-auth destination and allowlisted redirect origin)
  - `VITE_ADMIN_URL` (optional additional allowlisted redirect origin for internal admins)
  - `VITE_MARKETING_URL` (destination of the SDR logo and wordmark; defaults to `http://localhost:5173` in development)
  - `VITE_PRIVACY_URL` and `VITE_TERMS_URL` (optional footer links; use the marketing `/privacy`
    and `/terms` URLs only when their policies cover account registration)
- Use HTTPS DNS names without embedded credentials for deployed links. Missing or invalid
  dashboard configuration disables sign-in. Invalid optional links are omitted. Marketing
  and legal links do not authorize post-login redirects.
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
  - `VITE_ACCOUNTS_URL` (required HTTPS Accounts destination outside development)
- **Required Worker bindings** (configure separately from the browser build):
  - `CLERK_SECRET_KEY` — private Clerk instance secret
  - `CLERK_PUBLISHABLE_KEY` — same publishable key as the browser, required by
    `authenticateRequest` for session verification
  - `ADMIN_USER_IDS` — comma-separated allowlist of authorized Clerk admin user IDs.
- **Service Bindings:** `WAITLIST_ADMIN` targets the `WaitlistAdmin` named entrypoint on
  `sdr-waitlist` or `sdr-waitlist-staging` for [staging](#waitlist-staging). Limit this capability
  to the admin BFF. Apply migrations and make that entrypoint available before enabling Admin.
  Verify Access, `401`/`403`, same-origin POSTs,
  audit cleanup and the [waitlist operations](../architecture/bff-api.md#waitlist-management)
  with synthetic data. Keep invocation logging, request body capture and tracing disabled.
  Add `SDR_API` separately for future account operations.

## Rollback

Deployments are developer-owned (`wrangler deploy`). Roll back faulty releases with
`wrangler rollback` for the affected Worker. Confirm the exact Worker name and previous version
in the [matching environment](#waitlist-staging) first. Follow the
[waitlist pause procedure](#pause-recovery-and-rollback). Rolling back Worker code does not
undo D1 migrations or remove registrations. Check schema compatibility, RPC target, routes,
intake and dispatch settings before reopening.
