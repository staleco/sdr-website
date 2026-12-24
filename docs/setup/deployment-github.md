# Deploy from GitHub Actions

Use **Actions → Deploy to Cloudflare → Run workflow** in `staleco/SDR-website` to publish
one Worker. The [workflow](../../.github/workflows/deploy.yml) runs only on manual dispatch.
Pushing to the default branch does not deploy. The deployment target selects a
[GitHub Environment](#environment-settings) for the selected application.

## Continuous integration

Pull requests and pushes to `main` run three independent, read-only workflows. Each uses
the same Node.js and pnpm versions as deployment, caches the pnpm store and installs
with `pnpm install --frozen-lockfile`.

| Workflow | Checks |
| --- | --- |
| [Quality](../../.github/workflows/quality.yml) | `pnpm lint` and `pnpm typecheck`. On pull requests, Commitizen also checks the commits in `base SHA..head SHA`. |
| [Test](../../.github/workflows/test.yml) | `pnpm test` runs the workspace Vitest suites. |
| [Build](../../.github/workflows/build.yml) | `pnpm build` builds all applications without deployment credentials. |

## Release a version

1. Open **Actions → [Release](../../.github/workflows/release.yml) → Run workflow** and
   select `main`. Leave **Preview the version and changelog without publishing** checked.
2. Review the proposed version and release notes in the `preview` job. Commitizen reads
   [the root version](../../package.json) and [`.cz.toml`](../../.cz.toml). The first release
   starts at `0.0.0` with no tags. Later releases require the current `vX.Y.Z` tag in
   `main`'s history. No eligible commits or inconsistent versions stop the run.
3. To publish, start a new run on the reviewed `main` revision and clear the preview option.
   Both modes run Quality, Test and Build in parallel on the dispatch SHA after preview.
   A failed check or a newer commit on `main` blocks publication.

Only the `publish` job requests `contents: write`. Repository rules must allow the
workflow's `GITHUB_TOKEN` to update `main`, create `v*` tags and publish GitHub Releases.
Commitizen updates the root and workspace versions and `CHANGELOG.md` in a `chore(release)`
commit. The workflow pushes the commit and tag atomically, then creates the GitHub Release
with that version's changelog entry. Cloudflare deployment is a separate manual action.

If the push succeeds but release creation fails, verify the tag points at the release
commit and use **Releases → Draft a new release** with that existing tag and its
`CHANGELOG.md` entry. Do not bump again to recover a missing GitHub Release.

## Deployment choices

Select **Application** and **Deployment target** for each run. The defaults are `marketing`
and `staging`. The old `DEPLOYMENT_TARGET` repository variable is ignored.

| Application | Target | Worker | Status |
| --- | --- | --- | --- |
| `marketing` | `staging` | `sdr-marketing-staging` | Live at `https://staging.sdr.staleco.com` |
| `marketing` | `production` | `sdr-marketing` | Requires `sdr-production`; no public hostname, signup or analytics |
| `email` | `staging` | `sdr-email-staging` | Live on `/waitlist/*` with migrated D1; check the [runtime switches](deployment.md#waitlist-operating-controls) before publishing |
| `email` | `production` | `sdr-email` | Blocked while the D1 ID is a placeholder; provision a separate database, migrations and Worker settings first |
| `accounts` | `staging` | `sdr-accounts-staging` | Static Clerk SPA. Requires the [sign-in settings](#staging-sign-in-settings) and a controlled Dashboard fallback. |
| `dashboard` | `staging` | `sdr-dashboard-staging` | Accounts fallback and session BFF. Requires [staging Clerk secrets](deployment-cloudflare.md#stage-authentication). |
| `admin` | `staging` | `sdr-admin-staging` | SPA and BFF. Requires [Admin secrets, Access and the staging Email binding](deployment-cloudflare.md#stage-authentication). |

GitHub displays both targets for every application. Preflight rejects `accounts`,
`dashboard` or `admin` with `production` **before** selecting an environment.
Publishing these three apps does not attach a hostname. Domain assignment, Access and
D1 migrations are separate operations. Email deployments include scheduled maintenance,
even with signup paused.
Use the [configuration ownership table](deployment.md#where-to-change-waitlist-settings)
to decide whether to publish Marketing, publish Email or deploy dashboard settings.

## Environment settings

Open **Settings → Environments** in the GitHub repository. Select `sdr-staging` for
`staging` runs. Configure `sdr-production` separately before the first `production` run.
Otherwise GitHub can [create a missing environment](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments)
on first use with no secrets or protection rules.

Under **Environment secrets**, set both names in each environment you deploy to:

| Secret | Value |
| --- | --- |
| `CLOUDFLARE_ACCOUNT_ID` | ID of the Cloudflare account that owns `staleco.com`, not the zone ID |
| `CLOUDFLARE_API_TOKEN` | [Account-owned deployment token](deployment-cloudflare.md#create-the-deployment-token) scoped to the selected environment's Workers |

Use separate deployment tokens for staging and production. Only the publish step receives
the token and account ID. The workflow no longer reads the account ID from `vars`.

Under **Environment variables** in **`sdr-staging` only**, configure Marketing:

| Variable | Initial value |
| --- | --- |
| `VITE_WAITLIST_ORIGIN` | `https://staging.sdr.staleco.com` |
| `VITE_WAITLIST_INTAKE` | `false` |
| `VITE_TURNSTILE_SITE_KEY` | Public site key from the existing managed Turnstile widget |
| `VITE_WAITLIST_ANALYTICS` | `false` |

Production Marketing uses `https://sdr.staleco.com` as the build origin, an empty widget
key and disabled intake and analytics. Neither Email build receives Marketing inputs.

Use literal values without surrounding quotes. The staging origin must match exactly, without a
trailing slash. Missing intake and analytics flags default to `false`. Keep them off while
preparing staging. The build receives the public site key, but the widget loads only on a
valid signup attempt with intake enabled. All `VITE_*` values are public. Store
`TURNSTILE_SECRET` only on the [Email Worker](deployment-cloudflare.md#waitlist-runtime-settings).
The workflow does not supply PostHog configuration.
See the [waitlist controls](deployment.md#waitlist-operating-controls) and
[analytics inputs](deployment.md#waitlist-analytics) before enabling either feature.

### Staging sign-in settings

Set the following **environment variables** in `sdr-staging`. Use exact origins without
paths or trailing slashes. Each build receives only its listed public inputs.

| Variable | Value | Build |
| --- | --- | --- |
| `VITE_CLERK_PUBLISHABLE_KEY` | Publishable key for the shared, isolated staging Clerk instance | Accounts, Dashboard and Admin |
| `VITE_MARKETING_URL` | `https://staging.sdr.staleco.com` | Accounts and Dashboard |
| `VITE_DASHBOARD_URL` | `https://dashboard.staging.sdr.staleco.com` | Accounts |
| `VITE_ADMIN_URL` | `https://admin.staging.sdr.staleco.com` | Accounts |
| `VITE_ACCOUNTS_URL` | `https://accounts.staging.sdr.staleco.com` | Dashboard and Admin |

The [build checks](../../apps/email/scripts/deployment.ts) reject missing inputs,
unexpected origins and keys without a Clerk publishable-key format. They cannot prove
which instance owns a key or who serves a hostname. Confirm both as part of
[Cloudflare and Clerk setup](deployment-cloudflare.md#stage-authentication).
Deploy Dashboard and verify its HTTPS hostname before enabling sign-ins.
Accounts requires this fallback even for an Admin return. Do not substitute production.

Configure [Worker secrets](deployment-cloudflare.md#prepare-authentication-and-routing)
in Cloudflare: both Clerk keys and `CLERK_ISSUER` on both Workers, `DASHBOARD_ORIGIN`
on Dashboard, and `ADMIN_ORIGIN` and `ADMIN_USER_IDS` on Admin. Never pass private
credentials or admin IDs to Vite. The workflow omits the
optional account policy links because the published policies cover only the waitlist.

### Migrate repository settings

1. Pause manual deployments while moving settings. Populate `sdr-staging` with the two
   secrets and the variables required for each build. Moving the account ID from a repository variable to
   a repository secret alone does not scope it to staging.
2. Under **Settings → Secrets and variables → Actions**, check for other consumers, then
   remove duplicate repository values, including the old account ID variable. Check for
   same-named organization settings shared with the repository. GitHub can supply those
   broader values when an environment setting is missing. The workflow cannot distinguish
   a fallback credential from an environment secret.
3. Start a new manual run from the default branch with the updated workflow. Check the
   environment in the job summary. Rebuild each affected application after changing its inputs.

## Run a deployment

1. Confirm the reviewed revision on GitHub's default branch includes
   [`.github/workflows/deploy.yml`](../../.github/workflows/deploy.yml) and the intended
   [Worker configuration](deployment.md#waitlist-staging). Local changes are not available
   to the runner. Confirm the token can deploy the selected Worker. For `email` → `staging`,
   [check both pause switches and queues](deployment-cloudflare.md#staging-email-delivery)
   before publishing. The workflow needs no GitHub variable or secret for recipients.
   For Accounts, Dashboard or Admin, complete the [staging prerequisites](deployment-cloudflare.md#stage-authentication)
   before the first run.
2. With repository write access, open **Actions → Deploy to Cloudflare → Run workflow**.
   Select the repository's default branch, then choose the application and target.
3. Confirm **Run workflow** to publish. Open the run and check the job summary for the
   commit SHA, Worker name, target and publish result. A skipped publish is not a deployment.
4. Match the published version ID in Wrangler's output to the active deployment and
   traffic allocation of that Worker. A subsequent dashboard update can create a new
   version without changing the code. If the IDs differ, inspect the intervening changes
   and verify the active behavior. For staging Marketing, also
   [check the HTTPS site](deployment-cloudflare.md#verify-the-marketing-deployment) and
   [verify Access](deployment-cloudflare.md#protect-staging-with-cloudflare-access).
   For Email, confirm its dashboard settings, waitlist D1 binding, sender restrictions and Cron Trigger.
   For sign-in changes, verify the [Dashboard fallback](deployment-cloudflare.md#verify-the-dashboard-fallback)
   and [Admin handoff](deployment-cloudflare.md#verify-the-admin-handoff).
5. Record the target, SHA, Worker version and observed outcome in the
   [readiness checklist](waitlist-readiness.md). A successful publish alone does not
   demonstrate an accepted signup or inbox receipt. For coupled changes, follow the
   [order of operations](deployment.md#order-of-operations).

## What runs

1. Before checkout or environment selection, the preflight job rejects tags, non-default
   branches and unsupported applications or targets. The deploy job uses the selected
   environment after any configured deployment protection rules pass.
2. Check out the triggering commit on Ubuntu with read-only repository access. Set up
   Node.js `24.20.0` and pnpm `12.5.1` from the [repository pin](../../package.json).
   Install with `pnpm install --frozen-lockfile`.
3. [Validate the selection](../../apps/email/scripts/deployment.ts) against Wrangler,
   run [Worker isolation tests](../../apps/email/scripts/environments.test.ts) and
   typecheck and build only the selected application. Staging Marketing uses Vite
   `--mode staging` and checks the exact origin. Both are needed for the browser to send
   its Access session on waitlist requests. No Access credentials belong in the build.
4. Dashboard and Admin build with `CLOUDFLARE_ENV=staging` and `--mode staging`. The
   [Vite plugin selects the environment at build time](https://developers.cloudflare.com/workers/vite-plugin/reference/cloudflare-environments/).
   The workflow rechecks the generated Worker name, API routing, secret declarations,
   logging and exposure settings. Dashboard rejects Service Bindings and D1.
   Admin requires the private staging Email binding.
5. Run the Email workspace's installed Wrangler in the selected app directory.
   Marketing and Accounts publish static `dist` output. Email bundles its Worker
   entrypoint. These source configs use `--env staging` or, for supported production
   targets, `--env ""`. Dashboard and Admin publish `dist/sdr_dashboard/wrangler.json`
   and `dist/sdr_admin/wrangler.json` respectively **without** an environment override.

The workflow serializes deployments without canceling a running publish. Preflight has a
two-minute timeout and deployment has 15 minutes. The runner uses Linux; local `workerd`
is not required.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| **Run workflow** is missing | Check Actions is enabled, the file is on the default branch and you have [write access](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow). |
| Branch or target rejected | Start a new run on the default branch and select a supported application and target. Check the Worker name in Wrangler. |
| Missing D1 or Turnstile binding | Check the selected [Email Worker prerequisites](deployment-cloudflare.md#waitlist-runtime-settings). Never reuse staging credentials or D1 for production. |
| Install, tests or build failed | Inspect the first failed step. Correct the lockfile, configuration or code in a reviewed revision before dispatching again. |
| Missing credentials or Cloudflare authorization error | Check both secrets in the [selected environment](#environment-settings), the account ID and [token permissions](deployment-cloudflare.md#create-the-deployment-token). Never print the secrets. |
| Staging Marketing rejects the origin | Check `VITE_WAITLIST_ORIGIN` in `sdr-staging` and remove conflicting repository or organization values. |
| A sign-in build rejects a public input | Compare [sign-in settings](#staging-sign-in-settings) with the selected environment. Correct the variable and start a new run. |
| BFF build warns about missing local secrets | A clean runner has no preview credentials. Check the [required Worker secrets](deployment-cloudflare.md#prepare-authentication-and-routing) before publishing. A missing required binding at upload blocks deployment. |
| Dashboard or Admin target or binding mismatch | Check the paired build settings, generated config and Admin's Email entrypoint. Rebuild from a clean checkout. Do not publish the source Worker instead. |
| New Worker setting has no effect | Match the run SHA and active Worker code. Dashboard settings can create a version with old code. See [revision checks](waitlist-troubleshooting.md#check-the-deployed-revision). |
| Publish failed or HTTPS is unavailable | Check the Worker version and domain assignment in Cloudflare before retrying. A partial deployment may already have created the Worker. |

For a faulty live version, identify the last known good version of the **same Worker** and
follow the [rollback procedure](deployment.md#rollback). Re-running a failed job does not
select a newer commit; start a new manual run to deploy a fix.
