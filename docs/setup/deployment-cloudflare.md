# Cloudflare deployment setup

Use this guide to prepare Cloudflare for the first **public, static Marketing** deployment at
`https://staging.sdr.staleco.com`. [GitHub Actions](deployment-github.md) runs the build and
publishes the Worker. The waitlist database is a separate setup task, not a dependency of
the static site.

## Setup status

| Status | What we established |
| --- | --- |
| Completed | The `staleco.com` zone was active. We created the staging D1 database, applied migrations `0001`–`0004` and checked the schema and integrity. |
| Configured | The [Marketing configuration](../../apps/marketing/wrangler.jsonc) declares the staging Custom Domain. [Waitlist](../../apps/waitlist/wrangler.jsonc) uses the staging database with intake and dispatch off. |
| Pending | First Marketing deployment, live token permissions, DNS, certificate and website checks. Waitlist, Accounts and Admin still need separate deployments. |
| Deferred | Cloudflare Access for Marketing, further security hardening and production activation. |

The [Worker inventory](deployment.md#waitlist-staging) lists the workspace configurations.
Staging Worker names end in `-staging`; the top-level names are for production. For example,
`sdr-marketing-staging` and `sdr-marketing` are separate Workers. The D1 database named
`sdr-waitlist-staging` does not create the Worker of the same name.

## Check the zone and hostname

1. Select the Cloudflare account that owns `staleco.com`. Confirm the zone is **Active** and
   copy the **account ID**, not the zone ID, for [GitHub](deployment-github.md#repository-settings).
2. Check DNS, Worker routes and Custom Domains for an existing assignment of
   `staging.sdr.staleco.com`. Resolve any exact-host conflict before deploying. Keep the
   existing proxied `*.staleco.com` record and the apex Google mail records in place.
3. Confirm `env.staging.routes` in the Marketing configuration contains the exact hostname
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
`CLOUDFLARE_API_TOKEN`. The Marketing job needs no D1, mail or Turnstile access. After the
first deployment, narrow Workers access to **Specified Workers → `sdr-marketing-staging` →
Editor** for routine updates. Route write access is needed when changing domain assignments.

## Verify the Marketing deployment

1. [Run the manual workflow](deployment-github.md#run-a-deployment). Check the commit SHA in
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
under `env.staging.d1_databases` in the [Waitlist configuration](../../apps/waitlist/wrangler.jsonc).
Compare the dashboard name and UUID with that binding before any write. Stop on a mismatch.
The production ID is a placeholder.

### Cloudflare CLI on macOS 12

The bundled `workerd` needs a newer macOS. For remote D1 operations we used the
[Cloudflare CLI](https://developers.cloudflare.com/cf/get-started/) (`cf` 1.2.0) via pnpm.
It has its own login. The GitHub runner still uses Wrangler for deployment. Local
[Node and SQLite development](deployment.md#local-waitlist-intake) requires neither login.

From the repository root, enter the workspace **before** running the CLI:

```bash
cd apps/waitlist
pnpm dlx cf --version
pnpm dlx cf auth login
pnpm dlx cf auth whoami
```

Confirm the signed-in account has access to the staging database. Set `STAGING_D1_ID` in
the shell to the verified staging UUID. The CLI uses the ID and resolves `migrations/` from
the working directory. Running `pnpm -C apps/waitlist dlx cf` from the repository root
resolved the wrong migration directory during setup.

For a new database or reviewed pending migrations, the following **writes to remote D1**.
The initial four migrations have already been applied. Do not repeat setup for each deployment.

```bash
pnpm dlx cf d1 migrations apply "${STAGING_D1_ID:?Set the verified staging D1 UUID}"
pnpm dlx cf d1 migrations list "${STAGING_D1_ID:?Set the verified staging D1 UUID}"
```

### Verify the schema

Check the [migration files](../../apps/waitlist/migrations) against `d1_migrations`. On the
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

## Remaining staging work

- **Turnstile:** a managed widget exists. Confirm whether it is shared before narrowing its
  hostnames. Supply the site key to Marketing and the secret only to the Waitlist Worker.
  Verify the exact staging hostname, `waitlist_signup` action and replay rejection.
- **Mail:** verify sending on `sdr.staleco.com`, controlled recipients and inbound delivery to
  `support@sdr.staleco.com` and `hello@sdr.staleco.com`. Keep the synthetic recipient
  restriction until a controlled mail test is ready.
- **Workers:** configure the same-origin `/waitlist/*` route, rate limiter and scheduled
  maintenance. Verify the private Admin binding, Clerk sessions and Admin Access separately.
  Follow [staging provisioning](deployment.md#provision-and-verify-staging) and the
  [activation checks](deployment.md#public-activation-prerequisites) before accepting signups.
