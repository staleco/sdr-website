# Cloudflare deployment setup

> **MVP note:** The separate staging environment (`staging.sdr.staleco.com`, `sdr-*-staging`)
> was removed from the repository for the MVP and will be reintroduced post-MVP. Historical
> staging notes below are retained for reference; active deployments target the production
> Workers (`sdr-*`) via `sdr-production` in [GitHub Actions](deployment-github.md).

Use this guide to configure and verify Marketing, Email, Accounts, Dashboard and Admin on
Cloudflare. [GitHub Actions](deployment-github.md) publishes each Worker separately.

## Setup status

See the [dated readiness checklist](waitlist-readiness.md) for acceptance evidence.
Inspect the live settings before testing: dashboard switches persist across deployments.

| Status | What we established |
| --- | --- |
| Verified | Marketing serves the HTTPS Custom Domain. The `/waitlist/*` route reaches [Email](../../apps/email/wrangler.jsonc). Staging D1 passed schema and integrity checks after migrations `0001`–`0004`. [After the Siteverify fix](waitlist-readiness.md#staging-after-the-siteverify-fix), the tester completed signup, verification, welcome receipt, repeat confirmation, unsubscribe and re-registration. |
| Configured | Account-member Access covers the staging host. Email has a sender-only binding, sending DNS, staging origin, Turnstile hostname and secret binding, rate limiter and one-minute Cron Trigger. |
| Pending | Check browser login and denial, private links through fresh login, replay side effects, removal retries and cleanup during a pause. Accounts, Dashboard and Admin still need provisioning and deployment. |
| Deferred | Further security hardening and production activation. |

The [Worker inventory](deployment.md#waitlist-staging) lists the workspace configurations.
Staging Worker names end in `-staging`; the top-level names are for production. For example,
`sdr-marketing-staging` and `sdr-marketing` are separate Workers. The D1 database named
`sdr-waitlist-staging` belongs to `sdr-email-staging`.

## Check the zone and hostname

1. Select the Cloudflare account that owns `staleco.com`. Confirm the zone is **Active** and
   copy the **account ID**, not the zone ID, into the `CLOUDFLARE_ACCOUNT_ID` secret in the
   [matching GitHub Environment](deployment-github.md#environment-settings).
2. Check DNS, Worker routes and Custom Domains for an existing assignment of
   `staging.sdr.staleco.com`. Resolve any exact-host conflict before deploying. Keep the
   existing proxied `*.staleco.com` record and the apex Google mail records in place.
3. Confirm `env.staging.routes` in the [Marketing configuration](../../apps/marketing/wrangler.jsonc) contains the exact hostname
   with `custom_domain: true`. The first deployment asks Cloudflare to create the DNS record
   and issue the certificate. No manual DNS record, parent `sdr.staleco.com` site or separate
   certificate purchase is required.

**Why DNS could resolve while HTTPS failed:** the wildcard DNS record answered for the
staging name, but a certificate for `*.staleco.com` does not cover a two-level name such as
`staging.sdr.staleco.com`. A [Workers Custom Domain](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/)
gets a certificate for that exact hostname. A local Vite build does not provision it.

## Create the deployment token

In [Account API tokens](https://dash.cloudflare.com/?to=/:account/settings/api-tokens),
choose **Create token → Start from scratch**. Use a descriptive name such as
`SDR Website - Staging Deployment`. For the first deployment add two permission policies:

| Policy scope | Permission | Reason |
| --- | --- | --- |
| Entire Account, in the account that owns the zone | Workers → Admin | Create `sdr-marketing-staging`. An individual Worker cannot be selected before it exists. |
| Specified Domains → `staleco.com` | Workers Routes → Edit (Write) | Attach the Custom Domain to the Worker. |

If **Workers Routes** is missing, choose **Add policy** and change the new policy's scope to
**Specified Domains** first. It is a zone permission. Available permissions also depend on
your membership roles. See [account token policies](https://developers.cloudflare.com/fundamentals/api/get-started/account-owned-tokens/)
and [Workers roles](https://developers.cloudflare.com/workers/authorization/workers/).

Review the scopes, create the token and save it as the `CLOUDFLARE_API_TOKEN` secret in
`sdr-staging`. Use a separate token for `sdr-production`. Marketing needs no D1, mail or
Turnstile access. For routine updates, use **Specified Workers → Editor** for each Worker the workflow
should publish. A token restricted to staging Marketing cannot create production Marketing
or update Email. Route write access is needed when changing domain assignments.

## Verify the Marketing deployment

1. [Run the manual workflow](deployment-github.md#run-a-deployment) for `marketing` and
   `staging`. Check the commit SHA in
   the job summary. Match the version ID in Wrangler's output to the deployment under
   **Workers & Pages → `sdr-marketing-staging`**.
2. Under **Settings → Domains & Routes**, confirm `staging.sdr.staleco.com` is active.
   If TLS still fails, check the Custom Domain and certificate status before changing DNS.
   Both `workers.dev` and preview URLs are disabled.
3. Confirm the dashboard **Route** `staging.sdr.staleco.com/waitlist/*` targets
   `sdr-email-staging`. Keep the Custom Domain on Marketing. Recheck both assignments after
   deployment; the Email Wrangler configuration does not declare this route.
4. Open the site and reload `/access` directly, signing in if Access is configured. Check
   HTTPS, navigation and SPA fallback. With intake and analytics off, confirm there are no
   Turnstile, signup or analytics requests.

## Protect staging with Cloudflare Access

Use the [staging Marketing build](deployment-github.md#run-a-deployment). Older bundles
omit the Access cookie on every waitlist POST. Keep intake, dispatch and analytics off
throughout these checks.

1. In the Zero Trust organization for `staleco.com`, verify the existing
   [Cloudflare identity provider](https://developers.cloudflare.com/cloudflare-one/integrations/identity-providers/cloudflare/)
   has **Restrict to account members** enabled. Leave other applications' login methods alone.
2. Create a [self-hosted application](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/)
   named **SDR Staging**. Use the exact public hostname `staging.sdr.staleco.com` with no
   path. Check for more specific applications, public path overrides or bypass policies that
   could expose the API, static assets or email link pages. Keep preview and `workers.dev`
   URLs disabled on both Workers.
3. Turn off the option to accept all identity providers for this application. Select only
   **Cloudflare** and leave **One-time PIN** unselected. Add one **Allow** policy with
   **Include → Cloudflare Account Member** for the account that owns the zone. Set a 24-hour
   session and enable
   [HttpOnly](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/).
   Save the application. This controls who can use staging, not which inboxes can receive mail.

### Check access and private links

- In a fresh browser session, verify that `/`, `/access`, `/verify`, `/unsubscribe`, a built
  asset and all three `/waitlist/*` endpoints require login or deny access. A Worker `405`
  or paused `503` before login means the API is exposed. Check denial for a non-member.
- As an account member, verify both themes on the link pages. Icons and rings should render
  without requests to `/waitlist/*.svg`. Same-origin JSON POSTs with an empty object should
  return `503` for paused signup and `400` for verification and unsubscribe. Check that
  the responses come from the Worker, not an HTML login page.
- Test `/verify` and `/unsubscribe` with synthetic 64-character lowercase hex fragments,
  both signed in and through a fresh login. Confirm each page clears the fragment, shows
  the confirmation button and sends no waitlist POST until clicked. Stop if login drops the fragment
  or exposes it in a request, redirect parameter or log. Never use real links for this check.
- Expire the session before clicking. Check that no success is reported or POST replayed.
  Sign in again at the site root, then reopen the original link. Keep credentials, request
  bodies and authentication events out of application logs and analytics.

If checks fail, keep mail and signup paused. Restore the last working member-only policy
or block access while repairing it. For a client regression, [roll back Marketing](deployment.md#rollback)
to a compatible version or redeploy a fix. Do not bypass Access for `/waitlist/*`.
Repeat the checks before testing delivery. [Admin requires separate protection](deployment.md#provision-and-verify-staging).

## Stage authentication

The workflow prepares three Workers with **no hostname in their staging configurations**.
Attaching a Custom Domain makes the application reachable. Do that separately, only
after checking the destinations, authentication and edge policy.

| Hostname | Role |
| --- | --- |
| `accounts.staging.sdr.staleco.com` | `sdr-accounts-staging` serves the [static Clerk app](../../apps/accounts/wrangler.jsonc). |
| `dashboard.staging.sdr.staleco.com` | `sdr-dashboard-staging` serves the [Dashboard and session BFF](../../apps/dashboard/wrangler.jsonc). Default return destination for Accounts. |
| `admin.staging.sdr.staleco.com` | `sdr-admin-staging` serves the [Admin UI and BFF](../../apps/admin/wrangler.jsonc) behind Access. |

### Prepare authentication and routing

1. Check DNS, TLS, Worker and Clerk domain assignments for each hostname. Resolve
   any conflict with Clerk's hosted Account Portal before attaching Accounts. Verify
   that the Dashboard fallback is controlled by the staging team and serves an approved
   HTTPS destination before allowing sign-ins. A reserved name or wildcard DNS answer
   alone is insufficient. [Accounts requires this URL](../../apps/accounts/src/lib/redirect.ts)
   even for a return to Admin.
2. Use a Clerk instance separate from production and shared by all three staging apps.
   Configure the Accounts `/sign-in` and `/sign-up` URLs, permitted staging origins
   and provider callbacks for that instance. Confirm it supports session handoff
   from Accounts to Dashboard and Admin. Use the same publishable key in all three
   [GitHub builds](deployment-github.md#staging-sign-in-settings). Admin returns should
   go to the Admin origin; absent or disallowed destinations fall back to Dashboard.
3. **Before attaching the Admin domain**, create a separate self-hosted Access
   application for the exact Admin hostname, without a path. Restrict it to authorized
   staging testers. Check for more specific policies or bypasses covering assets,
   `/api/health` or `/api/admin/*`. The Marketing application covers a different host.
   Keep Accounts and Dashboard limited to staging testers and verify the
   chosen access policy permits the Clerk return flow.
4. Provision `sdr-dashboard-staging` and `sdr-admin-staging` without public routes,
   preview URLs or `workers.dev`. Under **Settings → Variables and Secrets**, add
   the required **Secrets** on each Worker before its first workflow upload:

   | Secret | Worker | Source |
   | --- | --- | --- |
   | `CLERK_SECRET_KEY` | Dashboard and Admin | Secret key from the staging Clerk instance |
   | `CLERK_PUBLISHABLE_KEY` | Dashboard and Admin | Same value as the public key compiled into all three apps |
   | `CLERK_ISSUER` | Dashboard and Admin | Exact HTTPS Frontend API origin of the approved staging instance, without a trailing slash |
   | `DASHBOARD_ORIGIN` | Dashboard only | Exact HTTPS origin of the approved staging Dashboard |
   | `ADMIN_ORIGIN` | Admin only | Exact HTTPS origin of the approved staging Admin portal |
   | `ADMIN_USER_IDS` | Admin only | Comma-separated Clerk user IDs of authorized staging administrators |

   Confirm the values independently of incoming requests. Build validation checks
   binding names only. Each Worker accepts its own origin as the sole authorized party.
   If initial or refreshed sessions report a different party, stop the handoff and
   review the [trust policy](shared-auth-readiness.md#session-and-account-decisions)
   before changing the allowed origin.

5. Check the [deployment token](#create-the-deployment-token) can publish all three
   Workers. If scoped to existing Workers, provision Accounts without routes first.
   Verify `sdr-email-staging` exposes `WaitlistAdmin` before publishing Admin.
   Run [GitHub Actions](deployment-github.md#run-a-deployment) separately for
   `dashboard`, `accounts` and `admin`, each with `staging` selected.
6. Inspect active versions. Both BFFs must handle `/api/*` before static assets.
   Dashboard verifies Clerk identity only. It must have no Service Bindings or D1.
   Only Admin gets `WAITLIST_ADMIN` targeting `WaitlistAdmin` on `sdr-email-staging`.
   Confirm built static assets include `_headers` (with exact Clerk FAPI CSP, no
   `'unsafe-eval'`, and no `clerk.accounts.dev`), API endpoints return `X-Content-Type-Options: nosniff`
   and `default-src 'none'`, and Cloudflare edge SSL/HSTS settings are active on the zone.
7. Attach the exact Custom Domains under **Domains & Routes**. Start with Dashboard
   and check HTTPS and `/api/health` before attaching Accounts. Verify the fallback
   below, then attach Admin behind Access. After every deployment, recheck domains,
   Access coverage, disabled preview and `workers.dev` URLs, disabled invocation logs
   and traces, and query redaction.

### Verify the Dashboard fallback

Use controlled test identities after passing any edge checks. Record pass or fail
without saving session details, redirect URLs or user identifiers.

| Test | Expected result |
| --- | --- |
| Request Dashboard `/api/health`, then `/api/me` without a Clerk session. | Health returns `200` for `sdr-dashboard-bff`. `/api/me` returns `401` JSON, not the SPA. |
| Sign in through Accounts with no return target, then with a disallowed origin. | Both land on the staging Dashboard. `GET /api/me` returns `200` for the signed-in identity. |
| Open Dashboard `/settings` while signed out and complete sign-in. | Accounts returns to the staging `/settings` path without a redirect loop. |
| Sign out, then sign in as another tester. | The old session cannot access `/api/me` and earlier profile data disappears. |

The [session endpoint](../architecture/bff-api.md#get-apime) does not provide SDR
workspace status, keys or usage. A successful sign-in does not verify those features.

### Verify the Admin handoff

Use controlled staging identities. Keep authentication details, request bodies and
addresses out of diagnostics. Test reads before any separately authorized changes.

| Test | Expected result |
| --- | --- |
| Outside Access, open Admin `/waitlist`, an asset and `/api/admin/me`. | Access challenges or denies all three. A BFF response before Access indicates a policy gap. |
| After Access with no valid Clerk session, request `/api/admin/me`. | `401`. Access alone grants no Admin privileges. |
| Start from `/waitlist` and sign in through Accounts. | Return to the same Admin path. A disallowed return origin must never receive the redirect. |
| Check `/api/admin/me` with a non-admin, then an allowlisted admin. | `403` for the non-admin and `200` for the admin. |
| Search with an authorized admin. | Same-origin `POST /api/admin/waitlist/search` returns staging results. On `503`, check the private binding and Email Worker before retrying. |
| Sign out and switch users. | Previous results disappear. Repeat the authorization checks. |

If the wrong environment is reachable or Access is ineffective, block the hostname
and follow [rollback guidance](deployment.md#rollback). Record results in the
[readiness checklist](waitlist-readiness.md#staging-authentication).

## Staging D1 and migrations

Under **Storage & databases → D1**, locate `sdr-waitlist-staging`. On initial setup only,
choose **Create database**, use that name and copy its UUID into the `WAITLIST_DB` binding
under `env.staging.d1_databases` in the [Email configuration](../../apps/email/wrangler.jsonc).
Compare the dashboard name and UUID with that binding before any write. Stop on a mismatch.
The production ID is a placeholder.

### Cloudflare CLI on macOS 12

The bundled `workerd` needs a newer macOS. For remote D1 operations we used the
[Cloudflare CLI](https://developers.cloudflare.com/cf/get-started/) (`cf` 1.2.0) via pnpm.
It has its own login. The GitHub runner still uses Wrangler for deployment. Local
[Node and SQLite development](deployment.md#local-waitlist-intake) requires neither login.

From the repository root, enter the workspace **before** running the CLI:

```bash
cd apps/email
pnpm dlx cf --version
pnpm dlx cf auth login
pnpm dlx cf auth whoami
```

Confirm the signed-in account has access to the staging database. Set `STAGING_D1_ID` in
the shell to the verified staging UUID. The CLI uses the ID and resolves `migrations/` from
the working directory. Running `pnpm -C apps/email dlx cf` from the repository root
resolved the wrong migration directory during setup.

For a new database or reviewed pending migrations, the following **writes to remote D1**.
The initial four migrations have already been applied. Do not repeat setup for each deployment.

```bash
pnpm dlx cf d1 migrations apply "${STAGING_D1_ID:?Set the verified staging D1 UUID}"
pnpm dlx cf d1 migrations list "${STAGING_D1_ID:?Set the verified staging D1 UUID}"
```

### Verify the schema

Check the [migration files](../../apps/email/migrations) against `d1_migrations`. On the
staging database, these read-only SQL checks avoid reading registration data:

```sql
SELECT name FROM d1_migrations ORDER BY id;
SELECT type, name FROM sqlite_schema
WHERE (tbl_name = 'waitlist' OR tbl_name GLOB 'waitlist_*')
  AND sql IS NOT NULL ORDER BY type, name;
PRAGMA foreign_key_check;
PRAGMA quick_check;
```

At `0004_waitlist_review.sql` we verified four migration records, eight waitlist tables,
eight explicit indexes and six triggers. The foreign key check returned no violations and
`quick_check` returned `ok`. Database listing metadata had reported zero tables; use the
schema and migration history to verify the result. If a migration fails, keep intake and
dispatch off, inspect the applied history and fix the cause before retrying. Do not paste
migration SQL into the console to bypass that history.

## Waitlist runtime settings

Marketing serves only static assets. Cloudflare cannot add runtime variables to that Worker.
Use [GitHub build inputs](deployment-github.md#environment-settings) for Marketing and the
following settings on the **Email** Worker.

1. Confirm the selected database is provisioned and migrated, and the account supports the
   configured Email Sending binding. For production, replace the placeholder D1 UUID in
   the top-level configuration with a reviewed, separate database ID first.
2. Provision the named Worker (`sdr-email-staging` or `sdr-email`) in Cloudflare
   before its first workflow run. For dashboard setup, create a Worker with code rather
   than a static upload. Keep public routes, `workers.dev` and preview URLs disabled.
3. Open **Workers & Pages → the selected Worker → Settings → Variables and Secrets**.
   Add `TURNSTILE_SECRET` as a **Secret** for that target. Wrangler enforces
   [`secrets.required`](https://developers.cloudflare.com/workers/wrangler/configuration/#secrets-configuration-property)
   during upload, even with intake paused. The workflow cannot create a new Email
   Worker without a preconfigured secret.
4. Add the **Text** variables `WAITLIST_ORIGIN` and `TURNSTILE_HOSTNAMES` for the selected
   Marketing site. Set `WAITLIST_INTAKE` and `WAITLIST_DISPATCH` to `false`. Missing
   switches also mean off. Save the settings and [deploy Email](deployment-github.md#run-a-deployment).

The [Email configuration](../../apps/email/wrangler.jsonc) sets `keep_vars: true`
so these settings survive deploys. Wrangler owns `EMAIL_FROM`, the `EMAIL` sender and other
bindings. Do not add dashboard-managed variables back to `vars`, even as empty strings.
Check the switches after each deployment: existing `true` values also persist.

## Staging email delivery

The [Email configuration](../../apps/email/wrangler.jsonc) restricts `EMAIL` to the sender
`no-reply@sdr.staleco.com` in both environments. The sender-only binding replaced the old
staging recipient restriction. Access limits who can submit requests,
but a tester can enter someone else's address. Use only inboxes you control. Opening the
verification and unsubscribe pages also requires a staging Access session.

1. Before and after deploying `email` → `staging`, check that `WAITLIST_INTAKE` and
   `WAITLIST_DISPATCH` are `false` on `sdr-email-staging`. Confirm the deployed binding has
   only `allowed_sender_addresses`, with no fixed destination or destination list.
2. Before enabling dispatch, [check Access and private links](#check-access-and-private-links)
   and review both staging queues. The Cron Trigger can send existing mail while intake is
   paused. These read-only counts include scheduled retries and in-flight claims:

   ```sql
   SELECT count(*) AS verification_work FROM waitlist_requests WHERE due_at IS NOT NULL;
   SELECT count(*) AS welcome_work FROM waitlist WHERE due_at IS NOT NULL;
   ```

   Keep dispatch off if any work is unexpected. Do not export addresses or link credentials.
3. For a separately authorized delivery test, enable `WAITLIST_DISPATCH` first, then
   `WAITLIST_INTAKE`. Set `VITE_WAITLIST_INTAKE=true` in [sdr-staging](deployment-github.md#environment-settings)
   and redeploy `marketing` → `staging` with analytics off. Test signup, explicit confirmation,
   the welcome receipt and unsubscribe. After testing or if Access fails,
   [pause both Worker switches](deployment.md#pause-recovery-and-rollback), reset
   `VITE_WAITLIST_INTAKE=false` and redeploy staging Marketing.

## Staging Turnstile

The existing managed widget allows `staleco.com`, which Cloudflare's
[hostname rules](https://developers.cloudflare.com/turnstile/additional-configuration/hostname-management/)
extend to subdomains. The widget also allows loopback hosts. The
[Worker verifier](../../apps/email/src/waitlist/turnstile.ts) accepts only the exact Marketing
hostname and the `waitlist_signup` action on a successful Siteverify response.

| Where | Setting | Staging value |
| --- | --- | --- |
| [Marketing build](deployment-github.md#environment-settings) | `VITE_TURNSTILE_SITE_KEY` | Public site key of the managed widget |
| Email dashboard text | `WAITLIST_ORIGIN` | `https://staging.sdr.staleco.com` |
| Email dashboard text | `TURNSTILE_HOSTNAMES` | `staging.sdr.staleco.com` |
| Email Worker secret | `TURNSTILE_SECRET` | Encrypted secret for the same widget as the Marketing site key. Recheck with a fresh challenge after any key change. |

Empty values do not allow all hosts. Without `WAITLIST_ORIGIN`, the Worker rejects signup,
email confirmation and unsubscribe requests. Without `TURNSTILE_HOSTNAMES`, signup cannot
verify challenges. Set both before testing signup. Once live, keep the origin configured
during [signup pauses](deployment.md#pause-recovery-and-rollback) so existing links work.

Store the secret on the Email Worker only. The `secrets.required` declaration names
the binding; it does not supply its value. The Marketing deployment cannot provision it.

The Email Worker uses `redirect: "manual"` for Siteverify and rejects redirects before
reading the response body. This keeps the secret and token off redirect destinations.
With the [configured compatibility date](../../apps/email/wrangler.jsonc) of `2026-01-01`,
`redirect: "error"` would fail before sending the request unless
[`fetch_redirect_error`](https://developers.cloudflare.com/workers/configuration/compatibility-flags/#reject-redirects-in-fetch)
were enabled. Workers enables that mode by default from `2026-12-22`.

Complete the [activation prerequisites](deployment.md#public-activation-prerequisites)
before public launch. During a controlled staging test, confirm a fresh challenge succeeds through
`POST /waitlist/signup`. After [Siteverify propagation](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/),
confirm replay is rejected. Keep tokens out of logs. Verification and unsubscribe do not
require Turnstile.

## Diagnose a staging signup 503

1. Confirm [Access protects the site and API](#check-access-and-private-links). Check
   [the active Email revision](waitlist-troubleshooting.md#check-the-deployed-revision).
   If it predates diagnostics, publish `email` → `staging` through
   [GitHub Actions](deployment-github.md#run-a-deployment).
2. In **Workers & Pages → sdr-email-staging → Settings → Variables and Secrets**, set the
   **Text** variable `WAITLIST_DIAGNOSTICS` to `true` and deploy the settings. It defaults
   to off. No Marketing rebuild is needed.
3. During a [controlled delivery test](#staging-email-delivery), open the browser's
   **Network** panel and submit the form with a fresh challenge. Select **POST
   /waitlist/signup → Headers → Response Headers**. Share only the `X-Waitlist-Diagnostic`
   value, never the payload, cookies, other headers or a network export.
4. [Finish diagnosis](waitlist-troubleshooting.md#finish-diagnosis) by disabling the
   switch and verifying the active settings. `keep_vars` preserves it across code deployments.

| Header value | What to check |
| --- | --- |
| `intake_disabled` | Check whether `WAITLIST_INTAKE` is intentionally paused. |
| `dispatch_unavailable` | Check `WAITLIST_DISPATCH`, the Email binding and sender. |
| `turnstile_config` | Check the secret binding and hostname allowlist. The verifier could not start. |
| `turnstile_invalid_secret` | Siteverify reported `invalid-input-secret`. Check the secret for the widget used by Marketing. |
| `turnstile_unavailable` | Check the deployed [Siteverify redirect mode](#staging-turnstile) and provider availability, then retry with a fresh challenge. |
| `rate_limiter` | Check the rate-limit binding. Ordinary throttling returns `429`. |
| `database_binding` | Check the active Worker's `WAITLIST_DB` binding. |
| `database_write` | The request reached storage. Check staging D1 availability and migrations. |
| `timeout` | The six-second deadline elapsed. A write already in progress may still commit. |
| `unexpected` | The request was interrupted or another unclassified failure occurred. |

Only Worker-generated `503` responses to an admitted, same-origin `POST` at exactly
`https://staging.sdr.staleco.com/waitlist/signup` can include the header. If it is absent,
check the active Worker version, switch, URL and response type. Cloudflare edge errors
can occur before the handler runs. The JSON error remains `unavailable`.

## Remaining staging work

- **Acceptance:** check [replay side effects and removal retries](waitlist-readiness.md#follow-one-address-through-the-lifecycle)
  and [failure and recovery](waitlist-readiness.md#exercise-failure-and-recovery).
- **Mail:** verify inbound handling at `support@sdr.staleco.com` and `hello@sdr.staleco.com`.
- **Workers:** verify scheduled cleanup with dispatch off, the private Admin binding,
  Clerk sessions and Admin Access separately.
  Follow [staging provisioning](deployment.md#provision-and-verify-staging) and the
  [activation checks](deployment.md#public-activation-prerequisites) before public launch.
