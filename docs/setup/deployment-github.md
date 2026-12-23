# Deploy from GitHub Actions

Use **Actions → Deploy to Cloudflare → Run workflow** in `staleco/SDR-website` to publish
one Worker. The [workflow](../../.github/workflows/deploy.yml) runs only on manual dispatch.
Pushing to the default branch does not deploy. No Cloudflare Workers Builds connection or
GitHub Environment is required.

## Deployment choices

Select **Application** and **Deployment target** for each run. The defaults are `marketing`
and `staging`. The old `DEPLOYMENT_TARGET` repository variable is ignored.

| Application | Target | Worker | Status |
| --- | --- | --- | --- |
| `marketing` | `staging` | `sdr-marketing-staging` | Live at `https://staging.sdr.staleco.com` |
| `marketing` | `production` | `sdr-marketing` | Deployable without a public hostname; signup and analytics disabled |
| `email` | `staging` | `sdr-email-staging` | Live on `/waitlist/*` with migrated D1, intake and dispatch paused |
| `email` | `production` | `sdr-email` | Blocked while the D1 ID is a placeholder; provision a separate database, migrations and Worker settings first |

Deploying a Worker does not launch a production domain, configure Access or a new waitlist
route, or migrate D1. Email deployments include scheduled maintenance, even with signup paused.

## Repository settings

Under **Settings → Secrets and variables → Actions**, use **Secrets → New repository secret**
and **Variables → New repository variable**. Set these at repository level:

| Name | Type | Value |
| --- | --- | --- |
| `CLOUDFLARE_API_TOKEN` | Secret | [Account-owned deployment token](deployment-cloudflare.md#create-the-deployment-token) |
| `CLOUDFLARE_ACCOUNT_ID` | Variable | ID of the Cloudflare account that owns `staleco.com` |
| `VITE_WAITLIST_ORIGIN` | Variable | `https://staging.sdr.staleco.com` |
| `VITE_WAITLIST_INTAKE` | Variable | `false` |
| `VITE_TURNSTILE_SITE_KEY` | Variable | Public site key from the existing managed Turnstile widget |
| `VITE_WAITLIST_ANALYTICS` | Variable | `false` |

The four `VITE_*` repository variables are for **staging Marketing only**. Production
Marketing uses `https://sdr.staleco.com` as the build origin, an empty widget key and
disabled intake and analytics. Neither Email build receives Marketing inputs.

Use literal values without surrounding quotes. The staging origin must match exactly, without a
trailing slash. Missing intake and analytics flags default to `false`. Keep them off while
preparing staging. The build receives the public site key, but the widget loads only on a
valid signup attempt with intake enabled. Never put `TURNSTILE_SECRET` in the Marketing
build. The workflow does not supply PostHog configuration.
See the [waitlist controls](deployment.md#waitlist-operating-controls) and
[analytics inputs](deployment.md#waitlist-analytics) before enabling either feature.

Only the publish step receives the Cloudflare token and account ID in this workflow.
`VITE_*` values are public build inputs. Keep Worker secrets and private credentials out of
them. Changing a repository variable does not update a deployed bundle; run a new build.

## Run a deployment

1. Confirm the reviewed revision on GitHub's default branch includes
   [`.github/workflows/deploy.yml`](../../.github/workflows/deploy.yml) and the intended
   [Worker configuration](deployment.md#waitlist-staging). Local changes are not available
   to the runner. Confirm the token can deploy the selected Worker. For `email` → `staging`,
   [check both pause switches](deployment-cloudflare.md#staging-email-delivery) before publishing
   the sender-only binding. The workflow needs no GitHub variable or secret for recipients.
2. With repository write access, open **Actions → Deploy to Cloudflare → Run workflow**.
   Select the repository's default branch, then choose the application and target.
3. Confirm **Run workflow** to publish. Open the run and check the job summary for the
   commit SHA, Worker name, target and publish result. A skipped publish is not a deployment.
4. Check the deployed version on the selected Worker. For staging Marketing, also
   [check the HTTPS site](deployment-cloudflare.md#verify-the-marketing-deployment) and
   [verify Access](deployment-cloudflare.md#protect-staging-with-cloudflare-access).
   For Email, confirm its dashboard settings, waitlist D1 binding, sender restrictions and Cron Trigger.

## What runs

1. Reject tags and non-default branches before checkout, for either deployment target.
2. Check out the triggering commit on Ubuntu with read-only repository access. Set up
   Node.js `24.20.0` and pnpm `12.5.1` from the [repository pin](../../package.json).
   Install with `pnpm install --frozen-lockfile`.
3. [Validate the selection](../../apps/email/scripts/deployment.ts) against Wrangler,
   run [Worker isolation tests](../../apps/email/scripts/environments.test.ts) and
   typecheck and build only the selected application. Staging Marketing uses Vite
   `--mode staging` and checks the exact origin. Both are needed for the browser to send
   its Access session on waitlist requests. No Access credentials belong in the build.
4. Run the Email workspace's installed Wrangler in the selected app directory. Staging
   uses `--env staging`; production explicitly selects the top-level config with `--env ""`.
   Marketing publishes `dist`; Email bundles its Worker entrypoint.

The workflow serializes deployments without canceling a running publish. The job timeout
is 15 minutes. The runner uses Linux; local `workerd` is not required.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| **Run workflow** is missing | Check Actions is enabled, the file is on the default branch and you have [write access](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow). |
| Branch or target rejected | Start a new run on the default branch and select a supported application and target. Check the Worker name in Wrangler. |
| Missing D1 or Turnstile binding | Check the selected [Email Worker prerequisites](deployment-cloudflare.md#waitlist-runtime-settings). Never reuse staging credentials or D1 for production. |
| Install, tests or build failed | Inspect the first failed step. Correct the lockfile, configuration or code in a reviewed revision before dispatching again. |
| Missing credentials or Cloudflare authorization error | Check the secret and variable names, account ID and [both token policies](deployment-cloudflare.md#create-the-deployment-token). Never print the token. |
| Publish failed or HTTPS is unavailable | Check the Worker version and domain assignment in Cloudflare before retrying. A partial deployment may already have created the Worker. |

For a faulty live version, identify the last known good version of the **same Worker** and
follow the [rollback procedure](deployment.md#rollback). Re-running a failed job does not
select a newer commit; start a new manual run to deploy a fix.
