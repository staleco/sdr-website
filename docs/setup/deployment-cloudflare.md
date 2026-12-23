# Cloudflare deployment setup

Use this guide to configure and verify the **public, static Marketing** deployment at
`https://staging.sdr.staleco.com`. [GitHub Actions](deployment-github.md) runs the build and
publishes the Worker. The waitlist database is a separate setup task, not a dependency of
the static site.

## Setup status

| Status | What we established |
| --- | --- |
| Completed | Marketing is live on the staging Custom Domain with proxied DNS and an active HTTPS certificate. The staging D1 schema and integrity checks passed after migrations `0001`–`0004`. |
| Configured | [Email](../../apps/email/wrangler.jsonc) targets the staging waitlist database with intake and dispatch off. The Worker origin and Turnstile hostnames are unset. |
| Pending | Email, Accounts and Admin deployments, live Turnstile validation and browser acceptance checks. |
| Deferred | Cloudflare Access for Marketing, further security hardening and production activation. |

The [Worker inventory](deployment.md#waitlist-staging) lists the workspace configurations.
Staging Worker names end in `-staging`; the top-level names are for production. For example,
`sdr-marketing-staging` and `sdr-marketing` are separate Workers. The D1 database named
`sdr-waitlist-staging` belongs to `sdr-email-staging`. Provision the Worker separately.

## Check the zone and hostname

1. Select the Cloudflare account that owns `staleco.com`. Confirm the zone is **Active** and
   copy the **account ID**, not the zone ID, for [GitHub](deployment-github.md#repository-settings).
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

Review the scopes, create the token and save it directly as the GitHub repository secret
`CLOUDFLARE_API_TOKEN`. The Marketing job needs no D1, mail or Turnstile access. For
routine updates, use **Specified Workers → Editor** for each existing Worker the workflow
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
3. In a private window, open `https://staging.sdr.staleco.com` and reload `/access` directly.
   Check trusted HTTPS, navigation and SPA fallback. With the initial build settings, use a
   synthetic address and confirm no Turnstile, signup or analytics requests in the Network tab.

The first site is public. Before adding Access to Marketing, account for the
[waitlist client](../../apps/marketing/src/lib/waitlist.ts) omitting cookies on `/waitlist/*`.
The [Admin Access requirement](deployment.md#provision-and-verify-staging) still applies.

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
Use [GitHub build inputs](deployment-github.md#repository-settings) for Marketing and the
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

## Staging Turnstile

The existing managed widget allows `staleco.com`, which Cloudflare's
[hostname rules](https://developers.cloudflare.com/turnstile/additional-configuration/hostname-management/)
extend to subdomains. The widget also allows loopback hosts. The
[Worker verifier](../../apps/email/src/waitlist/turnstile.ts) accepts only the exact Marketing
hostname and the `waitlist_signup` action on a successful Siteverify response.

| Where | Setting | Staging value |
| --- | --- | --- |
| [Marketing build](deployment-github.md#repository-settings) | `VITE_TURNSTILE_SITE_KEY` | Public site key of the managed widget |
| Email dashboard text | `WAITLIST_ORIGIN` | `https://staging.sdr.staleco.com` |
| Email dashboard text | `TURNSTILE_HOSTNAMES` | `staging.sdr.staleco.com` |
| Email Worker secret | `TURNSTILE_SECRET` | Matching widget secret, pending provisioning on `sdr-email-staging` |

Empty values do not allow all hosts. Without `WAITLIST_ORIGIN`, the Worker rejects signup,
email confirmation and unsubscribe requests. Without `TURNSTILE_HOSTNAMES`, signup cannot
verify challenges. Set both before testing signup. Once live, keep the origin configured
during [signup pauses](deployment.md#pause-recovery-and-rollback) so existing links work.

Store the secret on the Email Worker only. The `secrets.required` declaration names
the binding; it does not supply its value. The Marketing deployment cannot provision it.

Keep signup and dispatch paused until the [activation prerequisites](deployment.md#public-activation-prerequisites)
are met. During a controlled staging test, confirm a fresh challenge succeeds through
`POST /waitlist/signup`. After [Siteverify propagation](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/),
confirm replay is rejected. Keep tokens out of logs. Verification and unsubscribe do not
require Turnstile.

## Remaining staging work

- **Mail:** verify sending on `sdr.staleco.com`, controlled recipients and inbound delivery to
  `support@sdr.staleco.com` and `hello@sdr.staleco.com`. Keep the synthetic recipient
  restriction until a controlled mail test is ready.
- **Workers:** configure the same-origin `/waitlist/*` route, rate limiter and scheduled
  maintenance. Verify the private Admin binding, Clerk sessions and Admin Access separately.
  Follow [staging provisioning](deployment.md#provision-and-verify-staging) and the
  [activation checks](deployment.md#public-activation-prerequisites) before accepting signups.
