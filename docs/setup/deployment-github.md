# Deploy from GitHub Actions

Use **Actions → Deploy to Cloudflare → Run workflow** in `staleco/SDR-website` to publish
Marketing. The [workflow](../../.github/workflows/deploy.yml) runs only on manual dispatch.
Pushing to the default branch does not deploy. No Cloudflare Workers Builds connection or
GitHub Environment is required.

## Setup status

- **Completed:** the first manual deployment published Marketing to
  [the staging site](deployment-cloudflare.md#verify-the-marketing-deployment).
- **Configured:** a single workflow checks the repository's default branch dynamically.
  The branch supplies the source commit; `DEPLOYMENT_TARGET` selects the destination.
- **Pending:** deploy the updated Marketing build with the public site key. Live challenge
  checks require the [staging Waitlist Worker](deployment-cloudflare.md#staging-turnstile).
- **Deferred:** production, other applications and a separate staging-only workflow if
  multiple branches are introduced. A dedicated staging branch is not required today.

## Repository settings

Under **Settings → Secrets and variables → Actions**, use **Secrets → New repository secret**
and **Variables → New repository variable**. Set these at repository level:

| Name | Type | Initial value |
| --- | --- | --- |
| `CLOUDFLARE_API_TOKEN` | Secret | [Account-owned deployment token](deployment-cloudflare.md#create-the-deployment-token) |
| `CLOUDFLARE_ACCOUNT_ID` | Variable | ID of the Cloudflare account that owns `staleco.com` |
| `DEPLOYMENT_TARGET` | Variable | `staging` |
| `VITE_WAITLIST_ORIGIN` | Variable | `https://staging.sdr.staleco.com` |
| `VITE_WAITLIST_INTAKE` | Variable | `false` |
| `VITE_TURNSTILE_SITE_KEY` | Variable | Public site key from the existing managed Turnstile widget |
| `VITE_WAITLIST_ANALYTICS` | Variable | `false` |

Use literal values without surrounding quotes. The origin must match exactly, without a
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
   [`.github/workflows/deploy.yml`](../../.github/workflows/deploy.yml) and the
   [Marketing Custom Domain](../../apps/marketing/wrangler.jsonc). Local changes are not
   available to the runner. Complete the [Cloudflare checks](deployment-cloudflare.md#check-the-zone-and-hostname).
2. With repository write access, open **Actions → Deploy to Cloudflare → Run workflow**.
   Select the repository's default branch. The selector chooses a source ref, not a target.
3. Confirm **Run workflow** to publish. Open the run and check the job summary for the
   commit SHA, target, URL and publish result. A skipped publish is not a deployment.
4. [Check the live Worker and HTTPS site](deployment-cloudflare.md#verify-the-marketing-deployment).
   A successful upload alone does not prove that the certificate is active.

## What runs

1. Before checkout, reject tags, non-default branches, missing or unknown targets,
   `production` and mismatched origins. Only `staging` is enabled.
2. Check out the triggering commit on Ubuntu with read-only repository access. Set up
   Node.js `24.20.0` and pnpm `12.5.1` from the [repository pin](../../package.json).
   Install with `pnpm install --frozen-lockfile`.
3. Run the [Worker isolation tests](../../apps/waitlist/scripts/environments.test.ts)
   and Marketing typecheck. Build `apps/marketing` with `pnpm build --mode staging`.
4. Run the Waitlist workspace's installed Wrangler with `--cwd ../marketing --env staging`.
   This publishes Marketing's `dist` to `sdr-marketing-staging`. It does not deploy Waitlist,
   run D1 migrations or require local `workerd`.

The workflow serializes deployments without canceling a running publish. The job timeout
is 15 minutes. Production uses [top-level Wrangler configuration](deployment.md#build-and-select-a-target);
changing the variable to `production` alone will fail before checkout.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| **Run workflow** is missing | Check Actions is enabled, the file is on the default branch and you have [write access](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow). |
| Branch or target rejected | Start a new run on the default branch. Check the repository variables against the table above, including letter case. |
| Install, tests or build failed | Inspect the first failed step. Correct the lockfile, configuration or code in a reviewed revision before dispatching again. |
| Missing credentials or Cloudflare authorization error | Check the secret and variable names, account ID and [both token policies](deployment-cloudflare.md#create-the-deployment-token). Never print the token. |
| Publish failed or HTTPS is unavailable | Check the Worker version and domain assignment in Cloudflare before retrying. A partial deployment may already have created the Worker. |

For a faulty live version, identify the last known good version of the **same Worker** and
follow the [rollback procedure](deployment.md#rollback). Re-running a failed job does not
select a newer commit; start a new manual run to deploy a fix.
