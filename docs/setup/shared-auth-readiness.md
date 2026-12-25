# Shared authentication readiness

**B1 review · 2026-12-23 · No cutover.** Keep `apps/accounts` available for development.
The repository's separate staging flow was removed for the MVP (and will return post-MVP);
production sign-in activation remains paused until the shared-auth contract is agreed.
[ADR-0015](../decisions/0015-shared-authentication.md) is proposed. This checklist tracks
SDR's side of the [migration](../roadmap.md#shared-authentication-migration).

B1 reviewed SDR Website `acf2fb3` against the Phase 2 contracts subsequently committed
in `staleco/auth` as `8bea16d`. In that revision, `docs/integration/product-contract.md`
defines v1 named returns. The registry examples are illustrative.
`docs/integration/session-verification.md` and `docs/integration/sdr-migration.md` describe
proposed checks and sequencing. The shared sign-in runtime is still planned.

## Current dependencies

| Surface | What SDR uses today | Migration dependency |
| --- | --- | --- |
| [Accounts](../../apps/accounts/src/lib/redirect.ts) | `/sign-in` and `/sign-up` accept `redirect_url` for configured origins or a Dashboard-relative path. Dashboard is the fallback. [Management](../../apps/accounts/src/routes/manage.tsx) returns to Settings. | Replace product-specific defaults and review existing bookmarks, OAuth callbacks and recovery links. |
| [Dashboard](../../apps/dashboard/src/lib/accounts-url.ts) | The [route guard](../../apps/dashboard/src/lib/session.ts) sends the pathname and selected hashes to Accounts. [Settings](../../apps/dashboard/src/settings/Settings.tsx) links to `/manage` and supports device actions. | Map known destinations, move shared edits and device actions to Auth, retain SDR settings and identity summaries. |
| [Admin](../../apps/admin/src/lib/accounts-url.ts) | Sign-in targets `/` or `/waitlist`. The [guard](../../apps/admin/src/lib/session.ts) compares `/api/admin/me` with the current user and checks the role. | Separate privileged sign-in entry. Preserve server enforcement, Access and private RPC. |
| [Marketing](../../apps/marketing/src/lib/accounts-url.ts) | Optional Accounts root and sign-in links. The [workflow](../../.github/workflows/deploy.yml) supplies no Accounts URL to Marketing builds. | Review the [portal link and copy](../../apps/marketing/src/routes/access.tsx) separately from sign-in. Keep Clerk out of Marketing. |
| [Dashboard BFF](../../apps/dashboard/src/worker/index.ts) and [Admin BFF](../../apps/admin/src/worker/index.ts) | Both enforce [issuer, origin and session checks](../architecture/bff-api.md#protected-browser-requests) and return non-cacheable identity responses. Admin also enforces `ADMIN_USER_IDS`. | Approve actual per-environment values and verify initial and refreshed sessions. |

The [shared verifier](../../packages/bff-auth/src/index.ts) pins `@clerk/backend` 3.41.0.
The [lockfile](../../pnpm-lock.yaml) still resolves
`@clerk/clerk-react` 5.61.3 for the browser. The Workers require
[both Clerk keys](deployment.md#local-commands), disable backend SDK telemetry and use
Clerk's signing-key endpoint (JWKS) rather than a pinned public key. Decide the shared
verifier's key source and rotation policy before cutover. Keep SDR builds independent
of the Auth checkout and preserve local ports `5173`–`5176`.

## Proposed navigation

Start both registry entries disabled. Proposed production origins are
`https://dashboard.sdr.staleco.com` for `sdr` (public surface, protected data) and
`https://admin.sdr.staleco.com` for `sdr-admin` (privileged). Approve each environment
and flow separately. Always send an explicit pair for a product return. For example,
`/sign-in?product=sdr-admin&destination=waitlist` requests navigation only.

| Starting point | Auth entry | Product and destination | Proposed return |
| --- | --- | --- | --- |
| Dashboard home or Marketing sign-in | `/sign-in` | `sdr` → `dashboard` | `/` after SDR can handle non-members |
| Dashboard Settings | `/sign-in` | `sdr` → `settings` | `/settings` |
| Dashboard keys or usage | `/sign-in` | `sdr` → `keys` or `usage` | `/keys` or `/usage`, respectively |
| Edit identity or manage sessions | `/manage` | `sdr` → `settings` | Explicit link to `/settings` after editing |
| Admin home or waitlist | `/sign-in` | `sdr-admin` → `home` or `waitlist` | `/` or `/waitlist` on Admin only |
| Registration | `/sign-up` | None | Stay in Auth. Admin has no registration or management return. |

- [ ] **SDR and Auth:** decide whether to register a separate `/keys/new` destination or
  offer a return to `/keys` instead. The [creation route](../../apps/dashboard/src/routes/keys_.new.tsx)
  exists but has no v1 entry. Never resume a mutation, form contents or key reveal from a link.
- [ ] **SDR:** decide how to handle old `#keys` and `#usage` links locally. Map only
  recognized intent before navigation. Never forward raw paths, query strings or fragments.
  If a legacy mapping is necessary, enumerate exact cases, owner, expiry and removal criteria.
  Never forward old OAuth challenges or reset links to a new issuer.
- [ ] **Settings:** confirm `profile`, `security`, `mfa`, `sessions` and `providers`.
  Propose mapping `github` and `google` to `providers`. Treat `theme` as a hint only.
  Signed-out management resumes a local editor after login. Opening a link performs no edit.
- [ ] **Auth:** confirm that missing, disabled, malformed, duplicated or mixed legacy and
  named targets cannot select another destination. Revalidate on completion. Discard lost
  context, changed sessions and returns disallowed after a flow switch. Fall back to local
  `/manage` for a ready user or a safe sign-in prompt. Leave OAuth state to Clerk.

## Session and account decisions

- [ ] **BFF owners:** approve one trusted instance per environment and the exact
  [Worker settings](deployment-cloudflare.md#prepare-authentication-and-routing).
  The verifier assumes a direct Clerk Frontend API, matching key modes and no proxy
  or satellite. Only the destination app's origin is accepted as `azp`. Verify this
  across sign-in and refresh before enabling traffic. No audience is currently defined;
  require and check `aud` if the agreed contract adds one.
- [ ] **SDR backend:** associate accounts with provider, trusted instance and verified
  subject. A session ID scopes temporary state. [GET /api/me](../architecture/bff-api.md#get-apime)
  currently proves identity only. Agree on explicit enrollment and a trusted backend caller
  before releasing product data. Enforce membership, status, operation and resource ownership
  server-side. Never infer access, agreement, subscription or consent from sign-in.
- [ ] **Security and product owners:** specify maximum revocation delay including clock
  skew, recent-factor requirements and authoritative status checks for reads, writes and
  Admin separately. Block affected operations when required freshness cannot be established.
  Agree on sign-out scope, device revocation and the distinction between leaving SDR and
  closing a shared identity. Proposed starting bounds before B2.4.2 enforcement: 60-second
  token lifetime plus 5-second clock skew for Dashboard identity; authoritative session checks
  and reverification for sensitive Dashboard actions and Admin operations; fail closed when
  verification is unavailable; controlled overlap for planned key rotation and immediate
  key removal on compromise.
- [ ] **Migration owner:** inventory existing associations before any issuer change.
  Resolve duplicates with an approved mapping, assess password and MFA continuity, reapprove
  admin IDs and plan reauthentication. Never merge by email, import waitlist members as
  accounts, promote test identities or accept both issuers as a fallback.

## Offline acceptance

Use synthetic fixtures and mocked providers in SDR. A passing adapter test establishes
how the Worker handles a Clerk result. It cannot establish token validity or live handoff.

- [x] **B2.1 · 2026-12-23:** 21 Dashboard and 28 Admin tests passed. The
  [Dashboard](../../apps/dashboard/src/worker/index.test.ts) and
  [Admin](../../apps/admin/src/worker/index.test.ts) entrypoint tests mock Clerk and
  exercise the Worker through HTTP requests. They cover matching IDs, optional status,
  denial of incomplete and pending sessions, `no-store`, sanitized failures and isolation
  of the private binding. The original Admin request still undergoes command validation.
- [x] **B2.2 · 2026-12-23:** 29 Dashboard and 29 Admin tests passed in Node. Both
  entrypoints require session tokens and omit exchange credentials. The
  [Dashboard SDK tests](../../apps/dashboard/src/worker/clerk-compatibility.test.ts)
  use an ephemeral 3072-bit RSA key and a local JWKS response. The real SDK accepts
  cookie and bearer sessions and rejects expired or pending sessions, invalid
  signatures and JWT templates. A separate `jwtKey` test verifies pinned-key support.
  Both Worker bundles built successfully. Execution on Cloudflare and compatibility
  with live browser sessions still require [controlled staging](#controlled-staging).
- [x] **B2.3 · 2026-12-23:** 29 [verifier](../../packages/bff-auth/src/index.test.ts),
  41 Dashboard, 35 Admin and 30 deployment tests passed offline. Signed fixtures
  cover missing and wrong `iss` and `azp`, another environment, expiry and future
  activation. The Workers reject ambiguous credentials and unexpected hosts with `401`
  before private operations. Admin still checks the current write origin separately.
  [Deployment checks](../../apps/email/scripts/environments.test.ts) require the issuer
  and each app's origin binding. They cannot attest to the values stored in Cloudflare.
- [x] **B2.4 (offline) · 2026-12-24:** 19 [SDK compatibility tests](../../apps/dashboard/src/worker/clerk-compatibility.test.ts),
  30 [verifier tests](../../packages/bff-auth/src/index.test.ts),
  24 [Admin entrypoint tests](../../apps/admin/src/worker/index.test.ts), 17 [Dashboard app tests](../../apps/dashboard/src/DashboardApp.test.tsx)
  and 10 [Admin app tests](../../apps/admin/src/AdminApp.test.tsx) passed offline.
  Tests cover overlapping-key JWKS rotation, 5-minute cache expiry, rejection of retired or unknown keys,
  empty/malformed JWKS responses and network errors, bounded 5-attempt JWKS retries on `503`,
  bounded Dashboard client retries on `503` (zero Admin retries), sanitized verifier rejections before
  body reads or private calls, and `401`/`403` denial on expired, revoked or pending sessions and missing privilege.
  Measuring actual revocation delay and implementing approved B2.4.2 runtime enforcement remain open.
- [x] **Link contracts & gating · 2026-12-24:** [Dashboard URL tests](../../apps/dashboard/src/lib/accounts-url.test.ts),
  [Dashboard app tests](../../apps/dashboard/src/DashboardApp.test.tsx),
  [Admin URL tests](../../apps/admin/src/lib/accounts-url.test.ts),
  [Accounts route tests](../../apps/accounts/src/routes/auth.test.tsx) (34 tests) and
  [Marketing access tests](../../apps/marketing/src/routes/access.test.tsx) cover the
  table destinations, unknown paths, conflicting inputs, invalid origins, sign-in/sign-up switching,
  and non-member or suspended access without protected data or login loops.
- [x] **Pending session replacement & Admin writes · 2026-12-24:** [Dashboard](../../apps/dashboard/src/DashboardApp.test.tsx)
  and [Admin](../../apps/admin/src/AdminApp.test.tsx) abort in-flight verification and waitlist queries
  when a session is replaced—including for the same user—clearing search and form inputs and rejecting
  mismatched subjects. [Admin waitlist route tests](../../apps/admin/src/worker/waitlist.test.ts)
  enforce same-origin requests across all five endpoints and forward only the server-derived actor.
- [x] **Deployment checks & Marketing independence · 2026-12-24:** 31 [deployment checks](../../apps/email/scripts/environments.test.ts)
  reject mixed origins, invalid keys, incorrect `WAITLIST_ADMIN` bindings and mismatched D1 databases;
  30 [waitlist flow tests](../../apps/marketing/src/routes/waitlist.test.tsx) ([verify](../../apps/marketing/src/routes/verify.test.tsx),
  [unsubscribe](../../apps/marketing/src/routes/unsubscribe.test.tsx)) confirm signup, confirmation
  and removal succeed when sign-in is unavailable in production.

## Controlled staging

Live checks require separate authorization. Record dates, reviewed revisions, configuration
references, expected outcomes and pass/fail results only. Keep identities, credentials,
links, form data and authentication activity out of logs and analytics.

- [ ] **Before provisioning:** confirm the Auth runtime has passed standalone acceptance.
  Review `auth.staleco.com` and `clerk.staleco.com` as proposed production hosts, including
  apex trust and the hosted Account Portal conflict. Select an isolated staging site and
  Clerk instance. Another subdomain of `staleco.com` does not create a separate browser site.
  Keep existing waitlist hosts, Email and D1 in place.
- [ ] **Before routing:** reconcile [build validation](../../apps/email/scripts/deployment.ts),
  [GitHub Environment inputs](deployment-github.md#staging-sign-in-settings) and
  [Cloudflare configuration](deployment-cloudflare.md#stage-authentication). Current checks
  pin `VITE_ACCOUNTS_URL` to `https://accounts.staging.sdr.staleco.com`. Change callers and
  validation together. Match browser keys to the approved issuer and server trust settings.
  Verify DNS, TLS, allowed hosts, OAuth callbacks, Worker secrets and rollback ownership.
  Keep `workers.dev`, preview URLs and sensitive request logging disabled.
- [ ] **Dashboard first:** test deep links, existing users from another product, absent and
  suspended memberships, sign-out, reverification, account switching and restored tabs.
  With two browser clients, check initial and refreshed authorized parties, cookie scope,
  expiry and revocation against policy. Deny unapproved siblings and cross-environment use.
  Do not copy cookies, widen their scope or transfer tokens in URLs.
- [ ] **Admin next:** require hostname-wide Access before routing. Test fresh and expired
  Access sessions, independent Clerk and privilege denial, then approved operations through
  the [staging waitlist binding](waitlist-readiness.md#staging-authentication).
- [ ] **Marketing last:** check optional sign-in and the no-access experience. Confirm
  private waitlist links never enter Auth. Follow the separate
  [waitlist controls](waitlist-readiness.md#controlled-staging-test) for any live sends.

## Production and retirement

- [ ] **B6:** agree on support, monitoring, the observation window and a rollback owner.
  Record a verified baseline of client builds, registry, provider, verifier and SDR policy.
  Rehearse recovery. The current [deployment choices](deployment-github.md#deployment-choices)
  are staging-only for authentication apps. Require a reviewed production workflow and
  explicit activation approval. Deploy SDR only by manual dispatch from the current default
  branch, coordinating matching revisions with Auth.
- [ ] **Rollback rehearsal:** on mismatch, stop new entry and disable affected returns. Restore only a verified
  combination of clients, registry, issuer, verifier and policy. If none exists, keep entry
  closed. An Accounts checkout is not a deployed fallback. Reconcile new associations and
  enrollments without erasing identities or restoring privileges automatically.
- [ ] **Phase C:** after the observation window, verify old clients, callbacks and recovery
  paths no longer depend on Accounts. Demonstrate rollback without it. Obtain separate
  approval to retire the SPA, deployment settings and obsolete trust entries.
