# Deployment Guide (Cloudflare Workers)

The four browser apps use **Cloudflare Workers Static Assets**. The standalone Email Worker
has no static assets. For the MVP, the repository uses a single production environment
(`sdr-production` in GitHub Actions and top-level `wrangler.jsonc` targets). The separate
staging environment was removed to avoid pre-launch overhead and will be reintroduced after
the MVP.

For the first Marketing deployment:

1. [Prepare Cloudflare](deployment-cloudflare.md) — check the zone and Custom Domain, then
   create the deployment token. The separate waitlist D1 setup is for the Email Worker.
2. [Deploy from GitHub Actions](deployment-github.md) — configure the target GitHub
   Environment's secrets and variables, run the manual workflow and verify the result.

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

For local Node or Worker development, configure these server settings in each BFF's
`.dev.vars`. Use one development instance for Accounts, Dashboard and Admin.

| Setting | Local value |
| --- | --- |
| `CLERK_SECRET_KEY` | Development instance secret (`sk_test_…`) |
| `CLERK_PUBLISHABLE_KEY` | Same development key as `VITE_CLERK_PUBLISHABLE_KEY`; Vite does not populate this binding |
| `CLERK_ISSUER` | Exact HTTPS Frontend API origin for that key, without a trailing slash |
| `DASHBOARD_ORIGIN` | Dashboard only: `http://localhost:5175` |
| `ADMIN_ORIGIN` | Admin only: `http://localhost:5176` |
| `ADMIN_USER_IDS` | Admin only: comma-separated development user IDs |

The [verifier](../architecture/bff-api.md#protected-browser-requests) accepts only the
receiving app's origin as `azp`. Use the listed localhost ports with test keys. Other
origins require HTTPS. Supply a single canonical origin without a path, query, fragment,
wildcard or trailing slash. Missing or inconsistent trust settings return `401` even
when the browser shows a signed-in user. A missing Admin allowlist denies access with `403`
after verification. Public health endpoints do not validate these settings.

Conventional Commits and synchronized monorepo versioning use Python Commitizen configured in
[`.cz.toml`](../../.cz.toml):

```bash
uvx --from commitizen cz commit                              # Interactive Conventional Commit
uvx --from commitizen cz check --rev-range origin/main..HEAD # Validate commit messages
uvx --from commitizen cz bump --dry-run                      # Preview SemVer bump & changelog
```

Using `uvx --from commitizen cz` avoids collisions with any global Node `cz` binary on `PATH`.

## Waitlist staging

> **MVP note:** The separate `env.staging` Wrangler targets and `sdr-staging` GitHub
> Environment have been removed for the MVP and will be reintroduced post-MVP. The table
> below reflects the active single-environment Worker inventory (`sdr-*`).

Use the [readiness checklist](waitlist-readiness.md) to track acceptance and the
[troubleshooting guide](waitlist-troubleshooting.md) to isolate a failing step.
See [SDR-0002](../systems/0002-waitlist-and-transactional-email.md) for private links,
[SDR-0003](../systems/0003-transactional-email-dispatch.md) for the two mail queues and
[SDR-0004](../systems/0004-waitlist-administration.md) for admin operations.

| Workspace root | Production Worker |
| --- | --- |
| [`apps/email`](../../apps/email/wrangler.jsonc) | `sdr-email` |
| [`apps/marketing`](../../apps/marketing/wrangler.jsonc) | `sdr-marketing` |
| [`apps/accounts`](../../apps/accounts/wrangler.jsonc) | `sdr-accounts` |
| [`apps/dashboard`](../../apps/dashboard/wrangler.jsonc) | `sdr-dashboard` |
| [`apps/admin`](../../apps/admin/wrangler.jsonc) | `sdr-admin` |

### Where to change waitlist settings

| Owner | Settings | How the change takes effect |
| --- | --- | --- |
| [GitHub Environment secrets](deployment-github.md#environment-settings) | `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` | The publish step reads the selected environment's credentials on a new manual run. These do not configure the running Worker. |
| GitHub `sdr-staging` environment variables | `VITE_WAITLIST_ORIGIN`, `VITE_WAITLIST_INTAKE`, `VITE_TURNSTILE_SITE_KEY`, `VITE_WAITLIST_ANALYTICS` | Public inputs compiled into Marketing. Deploy **Marketing → staging**, then reload. |
| [Email Worker dashboard](deployment-cloudflare.md#waitlist-runtime-settings) | `WAITLIST_ORIGIN`, `TURNSTILE_HOSTNAMES`, `WAITLIST_INTAKE`, `WAITLIST_DISPATCH` as **Text**; `TURNSTILE_SECRET` as an encrypted **Secret** | Deploy settings on the matching Worker. Use the same widget as Marketing. `WAITLIST_DIAGNOSTICS` is optional staging-only **Text**. |
| [Email Wrangler configuration](../../apps/email/wrangler.jsonc) | `WAITLIST_DB`, `SIGNUP_LIMIT`, `EMAIL`, `EMAIL_FROM`, Cron Trigger and compatibility date | Publish the reviewed Email revision to the matching target. Provision and migrate D1 separately. |
| [Cloudflare routing and Access](deployment-cloudflare.md#verify-the-marketing-deployment) | Marketing declares the staging Custom Domain. Cloudflare dashboard owns the Email `/waitlist/*` route and Access application. | Check HTTPS, both routing assignments and policy coverage independently of the build. |

### Local, staging and production differences

| Target | Browser and identity | Data and mail |
| --- | --- | --- |
| [Local](#local-waitlist-intake) | Vite proxies loopback POSTs without cookies. Manual challenges use public test keys and internet access; automated tests use stubs. | Node, SQLite, private HTML previews and a local admin socket. No Cloudflare login or `workerd` needed. |
| [Staging](deployment-cloudflare.md#protect-staging-with-cloudflare-access) | Exact origin `https://staging.sdr.staleco.com` and Vite staging mode allow same-origin Access cookies. | `sdr-waitlist-staging`, limiter `10011`, real sends to controlled inboxes only by operating policy. Access does not filter recipients. |
| [Production](#public-activation-prerequisites) | The workflow builds for `https://sdr.staleco.com` with cookies omitted, signup and analytics disabled and no site key. | Separate `sdr-waitlist` and limiter `10010`. The placeholder database ID blocks Email publishing. |

### Order of operations

1. **Prepare:** check the [target environment](deployment-github.md#environment-settings),
   matching database and migrations, sender and origins. Start a new setup with intake
   and dispatch off. Keep staging behind Access before allowing real submissions.
2. **Publish:** deploy the required application from the reviewed default-branch
   revision. For a paired change, make the compatible Email API available before
   enabling a Marketing build that depends on it. Check both the run SHA and active
   Worker version. Verify bindings, route and switches after publishing.
3. **Activate a controlled test:** follow the [queue and Access checks](deployment-cloudflare.md#staging-email-delivery),
   then enable dispatch, Worker intake and finally the Marketing form. Check the
   [full lifecycle](waitlist-readiness.md#follow-one-address-through-the-lifecycle).
4. **Stop or recover:** [pause server-side first](#pause-recovery-and-rollback) so
   cached pages cannot submit. Check which layer changed before rolling back.

### Build and select a target

Run from the repository root with the public inputs for **one environment** supplied to the
build process. Use a clean build environment: Vite also reads local files, and Turbo hashes
the declared process variables, not the contents of ignored files. These commands only
build and check configuration:

```bash
pnpm --filter @staleco/sdr-email exec vitest run scripts/environments.test.ts
CLOUDFLARE_ENV=staging pnpm build --filter=@staleco/sdr-dashboard --filter=@staleco/sdr-admin --filter=@staleco/sdr-accounts --filter=@staleco/sdr-marketing --filter=@staleco/sdr-email --concurrency=1 -- --mode staging
```

- **Dashboard and Admin:** pair `CLOUDFLARE_ENV=staging` with Vite `--mode staging`.
  The Cloudflare Vite plugin resolves bindings during the build. Each build rejects a
  mismatched Worker. The workflow checks `apps/dashboard/dist/sdr_dashboard/wrangler.json`
  or `apps/admin/dist/sdr_admin/wrangler.json` before publishing that configuration.
  A deploy flag cannot change the build's target.
- **Marketing and Accounts:** Vite mode selects browser inputs. Select `--env staging` with
  Wrangler when publishing each workspace's static `dist` output.
- **Email:** Wrangler uses `src/index.ts` and the source configuration. Select `--env staging`
  for staging operations including D1 migrations. The Vite build alone selects no database.
- **Production:** rebuild from the same reviewed revision in a separate job with production
  inputs, default Vite mode and `CLOUDFLARE_ENV` unset. Use Wrangler's top-level configuration
  (`--env ""` for source configs). Both targets write to the same workspace output paths.

### Staging Marketing domain

Select `marketing` and `staging` in the [manual GitHub workflow](deployment-github.md#run-a-deployment)
to publish the static site to `staging.sdr.staleco.com`. Keep signup and analytics off
during initial setup. Follow the
[Cloudflare checks](deployment-cloudflare.md#verify-the-marketing-deployment) for DNS,
HTTPS and direct navigation. The dashboard route `staging.sdr.staleco.com/waitlist/*`
targets the separately deployed `sdr-email-staging`. [Protect the entire hostname](deployment-cloudflare.md#protect-staging-with-cloudflare-access)
before controlled testing.

### Workspace command reference

Run builds from the corresponding [workspace root](#waitlist-staging). Publish only through
the [manual GitHub workflow](deployment-github.md#run-a-deployment) from the repository's
default branch. Complete each Worker's [prerequisites](#provision-and-verify-staging) first.

| Staging Worker | Build command | Workflow selection |
| --- | --- | --- |
| `sdr-email-staging` | `pnpm build --mode staging` | `email` → `staging` |
| `sdr-marketing-staging` | `pnpm build --mode staging` | `marketing` → `staging` |
| `sdr-accounts-staging` | `pnpm build --mode staging` | `accounts` → `staging` |
| `sdr-dashboard-staging` | `CLOUDFLARE_ENV=staging pnpm build --mode staging` | `dashboard` → `staging` |
| `sdr-admin-staging` | `CLOUDFLARE_ENV=staging pnpm build --mode staging` | `admin` → `staging` |

Accounts, Dashboard and Admin are staging-only in the workflow. Configure the
[public sign-in inputs](deployment-github.md#staging-sign-in-settings) separately from
[Clerk and BFF Worker secrets](deployment-cloudflare.md#stage-authentication).
The workflow runs the Email workspace's Wrangler CLI with the selected app's working directory.
Supply only public app inputs to builds. Configure Worker secrets separately
at runtime. The Cloudflare Vite plugin can copy local secrets into a preview `.dev.vars` file;
exclude it from artifacts and use clean checkouts for deployment.

### Migrate staging D1

The [Cloudflare setup guide](deployment-cloudflare.md#staging-d1-and-migrations) covers the
provisioned `sdr-waitlist-staging` database, the `cf` commands used on macOS 12 and schema
verification. The following Wrangler commands are an alternative for supported hosts.
Both CLIs use the same migration history. Building or deploying Marketing does not migrate D1.

Run these steps from the repository root in an interactive terminal with Wrangler signed in
to the account that owns `staleco.com`. Wrangler authentication is separate from OpenCode.
First check the remote database without modifying it:

```bash
pnpm --filter @staleco/sdr-email exec wrangler d1 info sdr-waitlist-staging --env staging --json
```

Compare the returned `name` and `uuid` with the staging `database_name` and `database_id`
in the configuration. Stop on a mismatch. For the first migration, expect an empty database.
Do not use `d1 migrations list` as a read-only check: Wrangler can create `d1_migrations`.

With D1 write access, apply the [migrations](../../apps/email/migrations) to staging:

```bash
pnpm --filter @staleco/sdr-email exec wrangler d1 migrations apply sdr-waitlist-staging --env staging --remote
```

For a new database, confirm only these four files, in order:

1. `0001_waitlist.sql` — registrations
2. `0002_waitlist_email.sql` — welcome receipts and removal links
3. `0003_waitlist_verification.sql` — pending requests, resends and confirmation
4. `0004_waitlist_review.sql` — admin entry IDs, commands and audit records

Verify that Wrangler reports no pending migrations:

```bash
pnpm --filter @staleco/sdr-email exec wrangler d1 migrations list sdr-waitlist-staging --env staging --remote
```

If a migration fails, keep intake and dispatch off. Earlier successful migrations remain
applied. Check the remaining files against the failure before retrying with Wrangler.
Pasting the SQL into the dashboard would bypass Wrangler's migration history.

### Provision and verify staging

1. Confirm distinct HTTPS hostnames, verify the rate-limit namespace is unused and
   [migrate the staging database](#migrate-staging-d1) before deploying the Worker.
2. Supply staging-only Turnstile settings. Follow the [authentication runbook](deployment-cloudflare.md#stage-authentication)
   for Clerk, the Dashboard fallback and BFF secrets. Never use production as a redirect fallback.
3. Keep intake and dispatch off. Check the sender domain independently of the marketing domain.
   The staging binding restricts the sender, not recipients. Follow the
   [staging email delivery checks](deployment-cloudflare.md#staging-email-delivery) before
   enabling dispatch. Use only controlled inboxes and keep addresses out of Git and logs.
4. Provision the Email Worker before Admin. Configure Cloudflare Access for the entire Admin
   host before adding its route. Follow the [Marketing domain steps](#staging-marketing-domain).
   [Verify Dashboard sign-in](deployment-cloudflare.md#verify-the-dashboard-fallback) before
   attaching Admin. Keep `workers.dev` and preview URLs disabled. Verify the Marketing
   Access policy covers the site and Email route.
5. Check Access denial, then check `401` without Clerk, `403` for a non-admin and successful
   Admin search through `sdr-email-staging` with an authorized session. Confirm isolation
   using synthetic entries. Complete the [activation checks](#public-activation-prerequisites)
   and rehearse [pause and recovery](#pause-recovery-and-rollback) before approving production.

## `apps/marketing` (`sdr-marketing`, `<domain>`)

- Config: [`apps/marketing/wrangler.jsonc`](../../apps/marketing/wrangler.jsonc)
- Serves static Vite output (`./dist`) with SPA fallback (`not_found_handling: "single-page-application"`).
- `VITE_ACCOUNTS_URL` defaults to `http://localhost:5174` only in development. Deployed builds
  omit Accounts links without a valid HTTPS destination. Waitlist signup works independently.
- Configure [public waitlist inputs](#waitlist-operating-controls) at build time.
- Requires no Clerk keys or Worker secrets.
- **Security headers:** Production and staging Vite builds generate `_headers` in the static
  output via [`securityHeadersPlugin`](../../packages/dev-runtime/src/security-headers.ts)
  with strict CSP (narrowing `script-src`/`frame-src` to Turnstile only when
  `VITE_WAITLIST_INTAKE=true`, `connect-src` to the selected PostHog ingest host only when
  `VITE_WAITLIST_ANALYTICS=true`, and `Referrer-Policy: no-referrer` on `/verify` and
  `/unsubscribe`). Clerk apps (`accounts`, `dashboard`, `admin`) similarly narrow their
  Clerk FAPI origin from `VITE_CLERK_PUBLISHABLE_KEY` at build time, while HSTS remains
  managed at the Cloudflare zone edge.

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

## `apps/email` (`sdr-email`)

The [Email Worker](../architecture/overview.md#transactional-email) uses `WAITLIST_DB` for
waitlist data only: `sdr-waitlist-staging` in staging and `sdr-waitlist` in production.
The workspace rename requires no database rename, data copy or migration replay.

### Local waitlist intake

Use synthetic addresses only. With Node `22.19+` or the project's Node `24.20.0`, run these
commands from the repository root in separate terminals. Local signup needs no Wrangler,
`workerd`, Cloudflare credentials or manual migration.

If you have an existing `apps/waitlist/.local/`, stop both local servers before the first
run. Move the directory to `apps/email/.local/` only if the destination does not exist.
Keep the SQLite files together and preserve private permissions. If both directories
exist, choose the intended data set before starting; never overwrite one with the other.

```bash
pnpm --filter @staleco/sdr-email dev:local
VITE_WAITLIST_INTAKE=true pnpm --filter @staleco/sdr-marketing dev
```

Open `http://localhost:5173`. Vite proxies `/waitlist/signup`, `/waitlist/verify` and
`/waitlist/unsubscribe` to the [Node server](../../apps/email/scripts/dev.ts)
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
Use test keys only with the local Node adapter. The [offline tests](../../apps/email/src/waitlist/turnstile.test.ts)
simulate expiry, replay and mismatched actions and hosts. Test keys cannot validate a real
widget's domain restrictions or demonstrate production replay protection.

The server applies the [D1 migrations](../../apps/email/migrations) in order to SQLite
at `apps/email/.local/waitlist.sqlite`. It upgrades older databases in one transaction,
preserving registrations and invitations without sending backdated receipts. This Git-ignored file
persists across restarts and is separate from Cloudflare D1. All local clients share a rolling
limit of ten attempts per minute. Restarting the server resets only the in-memory limit.
The [HTTP tests](../../apps/email/scripts/local-server.test.ts) exercise this adapter
without touching the development database.

For a new address, inspect the newest verification preview in `apps/email/.local/mail/`.
The Node server runs cleanup and checks both queues every second. A permitted resend replaces
the link. The [local mailbox](../../apps/email/scripts/local-mail.ts) writes private HTML
files without contacting an email provider. Discard previews when finished.

Follow **Confirm my email** in the preview. Check that `/verify` clears the fragment and waits
for a second click before sending `POST /waitlist/verify`. Confirm and look for a new welcome
preview. Reopen the verification link and confirm again before expiry: the page should report
an existing membership without another receipt. For expired or replaced links, use **Request
a new link** to return to the form and enter the address again.

For an offline check of the [confirmation API](../architecture/overview.md#waitlist-email-verification),
run `pnpm --filter @staleco/sdr-email exec vitest run scripts/local-server.test.ts`.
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
The Node BFF connects to `apps/email/.local/admin/review.sock` in a private directory
owned by the current OS user. Use the same user for both processes and a checkout path
short enough for the full socket path to fit 103 bytes. No Wrangler, Cloudflare credentials
or public management port are required. A missing socket returns `503`.

Use synthetic addresses. **Add address** queues verification; **Invite to waitlist** queues
an invitation. Inspect the private HTML preview, confirm on `/verify`, then refresh Admin.
Check that the entry moves from pending to confirmed. **Remove** requires confirmation and
invalidates the entry's links. Public signup works without starting Admin or Accounts.

### Waitlist operating controls

The [checked-in Worker](../../apps/email/wrangler.jsonc) has no public route and disables
`workers.dev` and preview URLs. Configure the [runtime settings in Cloudflare](deployment-cloudflare.md#waitlist-runtime-settings).
Intake and dispatch default to off when unset; deploys preserve existing dashboard values.
Only the production D1 ID is a placeholder. The Node server uses its own loopback policy and preview mailbox.

| Where | Setting | Effect |
| --- | --- | --- |
| Marketing build | `VITE_WAITLIST_ORIGIN` | Exact HTTPS origin of this deployment, e.g. `https://sdr.example`. Required even when only verifying or unsubscribing. |
| Marketing build | `VITE_WAITLIST_INTAKE`, `VITE_TURNSTILE_SITE_KEY` | Only `true` with a non-test public site key enables signup and public resends. |
| Worker | `WAITLIST_ORIGIN` | Same origin as the build. Used for request admission and email links. Use lowercase DNS names without a port, path or trailing slash. |
| Worker | `TURNSTILE_HOSTNAMES`, `TURNSTILE_SECRET` | Exact hostname list and a Worker secret for server-side verification. Never put the secret in a browser build. |
| Worker | `WAITLIST_INTAKE` | Only `true` accepts public signup and resends, including from cached pages. |
| Worker | `WAITLIST_DISPATCH` | Only `true` enables scheduled waitlist mail. Pausing also blocks public signup, admin additions, invitations and resends. |
| Staging Email Worker | `WAITLIST_DIAGNOSTICS` | Only `true` adds a [fixed diagnostic header](deployment-cloudflare.md#diagnose-a-staging-signup-503) to eligible staging signup `503` responses. Disable after diagnosis. |

Set the public values in the build environment so [Turbo](../../apps/marketing/turbo.json)
hashes them. Rebuild to change them. Keep both origin settings in place during pauses.
Verification and unsubscribe use neither the signup flags nor Turnstile. They still need
the correct routes, origin, D1 and rate limiter. A confirmation queues its welcome receipt
even when dispatch is paused. Admin search and removal remain available through the private binding.

### Public activation prerequisites

Complete the following in an isolated environment with controlled recipients before enabling
public intake. The [offline tests](../../apps/email/src/waitlist/production.test.ts) exercise the
configuration and pause behavior with SQLite and simulated providers.

1. Register a managed widget for the reviewed marketing hosts. Supply the public
   `VITE_TURNSTILE_SITE_KEY` at build time and `TURNSTILE_SECRET` as a Worker secret.
   Set `TURNSTILE_HOSTNAMES` on the Worker to a comma-separated list of exact frontend
   hostnames without schemes, ports, wildcards or loopback names. Include the hostname of
   `WAITLIST_ORIGIN`. The Worker rejects dummy secrets and tokens for other listed hosts.
   Review the site's `script-src` and `frame-src` rules for `https://challenges.cloudflare.com`.
2. Bind a dedicated D1 database per environment, apply all four [migrations](../../apps/email/migrations) in order
   and confirm a unique `SIGNUP_LIMIT` namespace. The limit is ten attempts per 60 seconds per
   key per Cloudflare location, not a global quota. The Worker uses `CF-Connecting-IP` solely
   as a limiter key, falling back to one shared key if absent. Keep request bodies, addresses,
   link credentials and IPs out of logs. Check platform logging and retention independently.
3. Confirm Cloudflare Email Sending eligibility for external recipients and verify the sending
   domain `sdr.staleco.com` and its DNS records. Check that `EMAIL` allows only the
   `EMAIL_FROM` address, `no-reply@sdr.staleco.com`. Check provider retention,
   suppression and link rewriting. Keep tracking disabled. In a separate environment, verify
   the sender `Stale Co. <no-reply@sdr.staleco.com>`, the absence of a `Reply-To` header and
   the automated email notice in HTML and plain text. Check inline images, light and dark
   layouts, blocked images and intact link fragments in real desktop and mobile mail clients.
   Test removal and delivery failures.
4. Route the reviewed marketing host's `/waitlist/*` path to its matching Email Worker ahead of the SPA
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

- **End diagnosis:** turn off [staging diagnostics](waitlist-troubleshooting.md#finish-diagnosis)
  in the dashboard and verify the active switch. A code deployment preserves its value.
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
- **Choose the rollback target:** for a browser regression, restore a Marketing build
  with the correct origin, Access behavior and private pages. For a Worker regression,
  select a schema-compatible Email version with working Siteverify redirects. For a
  settings error, correct the matching dashboard value. [Recheck the active version](#rollback)
  and all three POST routes before reopening.

After changing Worker bindings, regenerate the checked-in declarations on a Wrangler-capable
host with `pnpm --filter @staleco/sdr-email exec wrangler types --include-runtime=false --include-main-module=false --strict-vars=false`.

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
  - `VITE_ACCOUNTS_URL` (required HTTPS Accounts origin outside development)
  - `VITE_MARKETING_URL` (required by the staging workflow for the `/capabilities` link)
  - `VITE_DASHBOARD_ANALYTICS` (optional; set to `true` only after launch policy review to expose opt-in analytics controls in Settings; defaults to off)
- **Worker secrets (never prefix with `VITE_`):**
  - `CLERK_SECRET_KEY` — secret key of the matching Clerk instance.
  - `CLERK_PUBLISHABLE_KEY` — required in every environment and must match the browser build.
  - `CLERK_ISSUER` — exact HTTPS Frontend API origin for the approved Clerk instance.
  - `DASHBOARD_ORIGIN` — exact Dashboard origin, also its only authorized party.
  - Optional dashboard analytics delivery bindings (off by default, not required for deployment):
    `DASHBOARD_ANALYTICS="true"`, `POSTHOG_REGION` (`eu` | `us`), `POSTHOG_PROJECT_TOKEN`, and
    `ANALYTICS_ID_SECRET` (HMAC secret for opaque `distinct_id` derivation).
- **Staging scope:** [verify the sign-in fallback](deployment-cloudflare.md#verify-the-dashboard-fallback)
  with `/api/me`. Dashboard has no waitlist access. A future `SDR_API` binding for live
  account, key and usage operations requires a separate review of the deployment checks.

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
  - `CLERK_ISSUER` — exact HTTPS Frontend API origin for the approved Clerk instance.
  - `ADMIN_ORIGIN` — exact Admin origin, also its only authorized party.
  - `ADMIN_USER_IDS` — comma-separated allowlist of authorized Clerk admin user IDs.
- **Service Bindings:** `WAITLIST_ADMIN` targets the `WaitlistAdmin` named entrypoint on
  `sdr-email` or `sdr-email-staging` for [staging](#waitlist-staging). Limit this capability
  to the admin BFF. Apply migrations and make that entrypoint available before enabling Admin.
  Verify Access, `401`/`403`, same-origin POSTs,
  audit cleanup and the [waitlist operations](../architecture/bff-api.md#waitlist-management)
  with synthetic data. Keep invocation logging, request body capture and tracing disabled.
  Add `SDR_API` separately for future account operations.

## Rollback

For Accounts, Dashboard or Admin, keep Access enforced. If isolation fails, block the affected
hostname before troubleshooting. Check the public origins and Clerk instance pairing;
fix a Worker secret in Cloudflare or rebuild the affected browser app for changed
public inputs. For a code regression, use the default-branch procedure below and
[repeat the Dashboard](deployment-cloudflare.md#verify-the-dashboard-fallback) and
[Admin handoff checks](deployment-cloudflare.md#verify-the-admin-handoff).
An auth-only rollback does not require rolling back Email or its database.

For a waitlist incident, follow the [pause procedure](#pause-recovery-and-rollback).
Identify the last compatible version of the affected Worker in the
[matching environment](#waitlist-staging).
The workflow cannot select a previous Worker version. For a code regression, restore the
compatible behavior in a reviewed change on the default branch, then start a new
[manual deployment](deployment-github.md#run-a-deployment) for that application and target.
Check the active version and settings. Redeploying code does not undo D1 migrations or
remove registrations. Verify schema compatibility, RPC target, routes, intake and dispatch
before reopening.
