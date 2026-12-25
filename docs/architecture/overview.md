# SDR Website Architecture

## Overview

SDR Website (`@staleco/sdr-web`) is a `pnpm` + Turborepo monorepo built with TypeScript, React,
Vite, TanStack Router, TanStack Query, CSS Modules, Clerk, Biome, and Cloudflare Workers.

The core SDR API is authenticated (every caller requires an SDR account and API key). SDR Website
handles public discovery (`apps/marketing`), dedicated Clerk sign-in/sign-up (`apps/accounts`),
authenticated user key and usage management (`apps/dashboard`), and isolated internal operations
(`apps/admin`), while the SDR dataset, `/api/v1/*` API, MCP server, and Go CLI remain in the `SDR`
repository.

## Workspace boundaries

- **`apps/marketing`:** Public static React + Vite + TanStack Router SPA deployed on Cloudflare
  Workers Static Assets (`<domain>`). Zero Clerk SDK or BFF dependencies.
- **`apps/email`:** [Transactional email Worker](#transactional-email) with Hono routes for
  [waitlist intake](#waitlist-intake). Owns the website's dedicated D1 registration database.
- **`apps/accounts`:** Dedicated static Clerk Auth SPA (`accounts.<domain>`) hosting custom-styled
  Sign-In, Sign-Up, `/manage`, and allowlisted post-login redirects. Uses `@clerk/clerk-react` with zero BFF
  Worker or `SDR_API` dependencies.
- **`apps/dashboard`:** Authenticated React + Vite + TanStack Router + TanStack Query + Clerk SPA
  (`dashboard.<domain>`) bundled with a thin Web-standard Hono BFF Worker (`/api/*`) via
  `@cloudflare/vite-plugin`. The root route verifies the signed-in identity through `/api/me`
  for Overview, `/keys`, `/keys/new`, `/usage` and `/settings`. The protected routes query
  `/api/keys` and `/api/usage` with session-scoped TanStack Query keys and render graceful
  unavailable states while `SDR_API` is unbound (`503`). See [the BFF reference](bff-api.md#api-keys-and-usage-telemetry-sdr_api-required).
- **`apps/admin`:** Isolated internal admin SPA (`admin.<domain>`) bundled with an Admin Hono BFF
  Worker (`/api/admin/*`) enforcing both Clerk session verification and server-side admin
  authorization, intended to sit behind Cloudflare Access at the edge.
- **`packages/style`:** Framework-agnostic SDR CSS custom-property tokens (`--sdr-*`), base
  styles, locked brand mark SVG, and pure DOM theme helpers. Zero React, Clerk, or API dependencies.
- **`packages/components`:** Shared React + CSS Module UI primitives built on `packages/style`.
  The separate [`@staleco/sdr-components/marketing`](../../packages/components/src/marketing)
  entry point owns the header, footer, homepage sections, and artwork. The marketing app supplies
  router links, animations, account URLs, and waitlist state. Neither entry point depends on
  app code, Clerk, or `packages/api-client`.
- **`packages/api-client`:** Shared DTOs, `ApiError`, `createApiClient()` (for `apps/dashboard`),
  and `createAdminApiClient()` (for `apps/admin`) targeting same-origin `/api/*` endpoints.
- **`packages/bff-auth`:** Web-standard [session verifier](../../packages/bff-auth/src/index.ts)
  used only by the Dashboard and Admin Workers. Each Worker supplies its own trusted
  origin and Clerk settings. The package has no product roles or service bindings.

## Settings and identity management

[Settings](../../apps/dashboard/src/routes/settings.tsx) reads the matched Clerk user's profile,
verified connections and authenticator status. Active sessions come from Clerk, scoped to the
current session in the Dashboard query cache. Revoking another device requires confirmation.
The current device uses sign-out instead.

[Accounts management](../../apps/accounts/src/routes/manage.tsx) requires a loaded Clerk session
and matching user. It accepts a known view and theme, and builds its return link from the configured
Dashboard URL and `/settings`. Profile, photo, email, GitHub and Google connections, passwords,
authenticator setup and session actions use Clerk resources with reverification. An OAuth return
parameter selects a provider to check; only a verified Clerk connection counts as connected.
The editor remounts on session replacement and clears sensitive form state on `pagehide`.

When `SDR_API` is unbound, `GET /api/me` verifies identity only and returns no `account`
field. When `SDR_API` is bound, `GET /api/me` fetches account membership (`status`, `tier`,
`limits`) over `SDR_API` and fails closed on unenrolled or unavailable responses. The
Dashboard root layout gates `waitlisted`, `inactive`, and `suspended` accounts behind
[`RestrictedAccount`](../../apps/dashboard/src/settings/RestrictedAccount.tsx) before
mounting child routes, and [Settings](../../apps/dashboard/src/routes/settings.tsx)
displays `limits` when active. Missing `account` data shows unavailable limits. Deletion
is disabled and never calls Clerk user deletion.

Both [BFFs](bff-api.md#protected-browser-requests) require one configured issuer and
their own origin as the authorized party. They check the user and session IDs against
Clerk's verified claims before returning identity, cache JWKS for five minutes with
bounded retries on unknown keys, and fail closed with `401` on verification outages.
Admin then checks the user allowlist before permitting any waitlist operation. HTTP
`no-store` applies to identity responses;
the [Dashboard session cache](../systems/0006-dashboard-session-isolation.md) still scopes
in-memory query results to the current browser session.

### Proposed shared authentication

[ADR-0015](../decisions/0015-shared-authentication.md) proposes moving sign-in and identity
management to `staleco/auth`. The current Accounts SPA still handles both. The proposed
handoff uses [named destinations](../setup/shared-auth-readiness.md#proposed-navigation)
for Dashboard and Admin. Each BFF would verify its own sessions. SDR would still decide
membership and permissions. Marketing could link to sign-in without depending on Clerk
for public waitlist operations.

## Transactional email

The [Email Worker](../../apps/email/src/index.ts) exposes only three public waitlist POSTs.
The Admin BFF uses a separate `WaitlistAdmin` binding. Neither interface accepts a caller's
subject, HTML, sender or headers. See [ADR-0014](../decisions/0014-transactional-email.md).

The [shared layout](../../apps/email/src/email/layout/render.ts) renders branded HTML and
plain text with an automated-message notice. The [sender](../../apps/email/src/email/delivery/cloudflare.ts)
uses Cloudflare `EMAIL` with `Stale Co. <no-reply@sdr.staleco.com>` and no `Reply-To`.
The [delivery adapter](../../apps/email/src/email/delivery/send.ts) bounds each attempt and
reports acceptance, retry or permanent failure. The [waitlist module](../../apps/email/src/waitlist)
owns consent, link credentials, queues, retries, retention and the `WAITLIST_DISPATCH` switch.

**Future account notifications:** the [type-only contract](../../apps/email/src/account-notifications.ts)
reserves `accountCreated({ eventId, verifiedEmail })` for a dedicated private binding from
the trusted provisioning backend after it commits account creation. Retries must reuse the
event ID. `queued` and `duplicate` acknowledge durable handling, not inbox delivery.
No account handler, queue or binding is active. Clerk verifies identity; neither signing in
nor confirming waitlist membership proves that an SDR account was provisioned.

## Waitlist intake

The [marketing client](../../apps/marketing/src/lib/waitlist.ts) calls the
[waitlist handlers](../../apps/email/src/waitlist/app.ts) with same-origin POSTs without
Clerk. Local and production requests omit cookies. Only the staging build on
`https://staging.sdr.staleco.com` sends same-origin credentials for signup, verification
and removal, after the [origin check](../../apps/marketing/src/lib/waitlist-origin.ts).
[Cloudflare Access](../setup/deployment-cloudflare.md#protect-staging-with-cloudflare-access)
enforces account membership at the edge when configured. The client never reads the session
cookie or follows redirects on POST. Vite bundles the link pages' artwork outside the
`/waitlist/*` API route.

The [local Node adapter](../setup/deployment.md#local-waitlist-intake) injects SQLite, an
in-memory limiter and an HTTP loopback policy for `http://localhost:5173` or `http://127.0.0.1:5173`.
The [Worker entry point](../../apps/email/src/index.ts) injects D1, the rate limit binding
and a [production policy](../../apps/email/src/waitlist/production.ts). Both use the same Hono
routes and parameterized SQL without CORS.

Production uses one configured HTTPS origin per deployment. The browser checks its own origin
before requesting a challenge or submitting any data. The Worker checks the request URL,
`Origin` and any `Host` header against the origin used in email links. Public signup and
resends require enabled intake, configured delivery and Turnstile. Verification and removal
still require an allowed origin, storage and rate limiting during a pause. See
[operating controls](../setup/deployment.md#waitlist-operating-controls).

```http
POST /waitlist/signup HTTP/1.1
Origin: http://localhost:5173
Content-Type: application/json

{"email":"reader@example.test","cf-turnstile-response":"synthetic-token"}
```

Send exactly `email` and `cf-turnstile-response` with no query string, in up to 4,096 bytes
of uncompressed UTF-8 JSON. The example illustrates the shape; use a fresh widget token
(1–2,048 printable ASCII characters without spaces) for each submission.
The handler trims whitespace and accepts ASCII addresses up to 254 characters with an unquoted
local part of at most 64 characters and a dotted domain. It lowercases the domain, preserves
the first local-part spelling and compares the whole address case-insensitively. It does not
strip dots or `+` tags. The [member table](../../apps/email/migrations/0001_waitlist.sql)
uses `pending` and `invited` for invitation status only.

After origin, rate-limit and input checks, the handler sends only the response token and
server key to [Siteverify](../../apps/email/src/waitlist/turnstile.ts). The Worker requires
`success: true`, action `waitlist_signup` and the exact marketing hostname, which must also
appear in the configured Turnstile allowlist. A token for another listed host fails. Only the
[Node adapter](../../apps/email/scripts/local-server.ts) accepts Cloudflare's test response.
The token is never stored with a registration. Verification failure prevents all writes.

After a successful database operation, new requests, pending requests (including blocked
resends) and members all return `200 {"data":{"accepted":true}}`. The form prompts visitors
to check their inbox. This response does not establish membership or promise delivery.
Responses specify `Cache-Control: no-store`. Errors use `{"error":{"code":"…","message":"…"}}`.

| Status | Code | Recovery |
| --- | --- | --- |
| `400` | `invalid_email`, `invalid_request` | Correct the body or remove query parameters. |
| `403` | `forbidden` | Check the request host, origin and environment configuration. |
| `403` | `verification_failed` | Repeat the security check for a fresh token. |
| `404`, `405` | `not_found`, `method_not_allowed` | Use the exact path and `POST`. |
| `413`, `415` | `too_large`, `unsupported_type` | Send only the two required fields as uncompressed JSON. |
| `429` | `rate_limited` | Wait for `Retry-After: 60` before retrying. |
| `503` | `unavailable` | Retry later. Intake may be paused, a dependency unavailable or the request deadline exceeded. |

The handler's six-second deadline includes Siteverify. The client allows eight seconds for
the POST after the challenge completes. A write already in
progress may still commit. Network failures, unexpected responses and timeouts never confirm
signup. Repeating the submission is safe. See [ADR-0010](../decisions/0010-waitlist-intake.md).

### Waitlist email verification

The [third migration](../../apps/email/migrations/0003_waitlist_verification.sql) adds
`waitlist_requests` separately from members. The [signup operation](../../apps/email/src/waitlist/verification.ts)
queues verification for a new address. A repeat signup requires fresh Turnstile verification.
After 60 seconds it can replace the current request, up to five resends in a rolling 24 hours
excluding the initial request. A single conditional write records accepted resends and
invalidates the previous digest. Rejected resends change nothing. Members receive no new mail.

Issuance starts at the accepted request or resend. The deadline is exactly 24 hours later.
The [mail processor](../../apps/email/src/waitlist/verification-outbox.ts) generates a random
32-byte token at dispatch and stores only its SHA-256 digest. A delivery retry replaces the
token without changing the deadline, resend allowance or retention. Expired work is skipped.
Each maintenance run removes up to 100 unconfirmed requests at least seven days old, measured
from the last accepted request, including their digests, resend history and queued work.

The [verification email](../../apps/email/src/email/templates/waitlist/verification.ts) targets `/verify#<token>`.
The [static page](../../apps/marketing/src/routes/verify.tsx) clears the fragment and waits for
**Confirm my email**. Both private pages use the [same link handling](../../apps/marketing/src/lib/use-waitlist-link.ts)
and shared navigation and footer without the form. They allow one outstanding request, abort
it on navigation and offer a retry after an uncertain response. Expired or invalid verification
links lead back to the signup form. Opening a link never sends a signup or confirmation.

`POST /waitlist/verify` requires a matching origin and exactly
`{"token":"<64 lowercase hexadecimal characters>"}`. It shares signup's request bounds,
rate limit and deadline. Malformed bodies return `400 invalid_request`. Well-formed requests
return `200 {"data":{"status":"…"}}` with one of these results:

| Status | Meaning |
| --- | --- |
| `joined` | The current link was valid. One insert and its trigger created the member, queued one welcome receipt and consumed the request atomically. |
| `already_confirmed` | The link was used and its original deadline has not passed. No further action. |
| `expired` | The pending link reached its deadline. Submit the form again for a fresh link. |
| `invalid` | The link is unknown, replaced or no longer retained. |

Expiry is checked on every confirmation, independently of cleanup. The replay marker stores
only a digest, member reference and deadline. Each run deletes up to 100 expired markers.
Removal deletes the marker immediately. Only `joined` qualifies for a [consented completion
event](data-platform.md#initial-event-contract). See [ADR-0012](../decisions/0012-waitlist-email-verification.md).

### Waitlist receipts and removal

The [second migration](../../apps/email/migrations/0002_waitlist_email.sql) adds delivery
state separately from invitation status. Existing registrations, invitations, receipt state
and unsubscribe links survive the verification migration without backfilled mail.

The [verification](../../apps/email/src/email/templates/waitlist/verification.ts) and
[welcome](../../apps/email/src/email/templates/waitlist/confirmation.ts) messages use the
[shared layout](#transactional-email).
The light layout works without media queries; supporting clients adapt to narrow screens and
dark mode. Inline PNG attachments supply the artwork without remote image requests. The
[Node adapter](../../apps/email/scripts/local-mail.ts) embeds the same images in local previews.

The [processor](../../apps/email/src/waitlist/mail.ts) alternates verification and welcome
emails with a shared limit of ten messages per run.
An [atomic update](../../apps/email/src/waitlist/outbox.ts) claims one due row for two minutes.
Before sending, the processor stores the new link digest only if it still owns the claim.
It waits up to ten seconds for acceptance. Transient failures become eligible after one and
then five minutes. The third failure or an expired third claim ends retries. Suppression and
validation errors stop immediately. `sent` records provider acceptance or local preview
creation, not inbox delivery. A stale acknowledgement cannot modify a new claim.

`GET /unsubscribe#<token>` opens a [static page](../../apps/marketing/src/routes/unsubscribe.tsx).
The fragment stays out of HTTP requests. The page replaces the history entry and holds the
token in memory until confirmation or navigation. Opening the link alone changes no records.

`POST /waitlist/unsubscribe` takes exactly `{"token":"<64 lowercase hexadecimal characters>"}`.
It shares signup's origin, size, content type, rate and deadline checks. The private link
authorizes removal without Turnstile or a session. Malformed input returns `400 invalid_request`.
For a well-formed token, a successful [delete](../../apps/email/src/waitlist/unsubscribe.ts) returns
`204` with `Cache-Control: no-store`, including unknown and already-used links. An unconfirmed
write returns `503`. Retrying is safe. No email or delivery status is returned.

Deletion cancels queued work and cascades to every link. Mail already in flight can arrive.
There is no age-based expiration. Trusted code can call `removeRegistration` after verified
account completion or a verified removal request. After stopping intake and dispatch, an
authorized operator can use `purgeClosedBatch` with `waitlist-closed` until it returns zero
(up to 100 entries per call). These internal operations have no public route; account
integration and operational execution are deferred. See [ADR-0011](../decisions/0011-waitlist-email-and-retention.md).

### Waitlist administration

The [admin page](../../apps/admin/src/waitlist/Waitlist.tsx) lists pending requests and
confirmed members separately. Its session-scoped router verifies `/api/admin/me`. Each
[management POST](bff-api.md#waitlist-management) independently checks Clerk and the admin
allowlist. Search terms and results stay in memory. The BFF calls the `WaitlistAdmin`
named RPC entrypoint via `WAITLIST_ADMIN`. Only the Email Worker owns waitlist D1. Local Node
uses a [private socket](../setup/deployment.md#local-waitlist-administration) instead.

[Staging](../setup/deployment.md#waitlist-staging) uses separate Worker names, D1 storage
and rate counters. Both environments restrict the sender to `no-reply@sdr.staleco.com`.
Neither binding filters recipients. [Staging delivery](../setup/deployment-cloudflare.md#staging-email-delivery)
requires controlled inboxes for both public and admin tests. The Admin build checks that its RPC
binding points to the matching Email Worker. Deployed sign-in and return links require
HTTPS hosts; loopback defaults are development-only.

The [fourth migration](../../apps/email/migrations/0004_waitlist_review.sql) assigns
non-reusable IDs to existing and future entries. Confirmation replaces the pending ID.
A single [conditional command](../../apps/email/src/waitlist/review.ts) applies a change, records
the verified actor, action, target ID and time, and clears the transient input. Each maintenance
run removes up to 100 audit records at least 30 days old. Removing an entry also deletes its
ID and invalidates its links. An in-flight message can still arrive.

Admin additions and invitations use the existing verification queue and deadlines. A public
resubmission can replace an admin request under the shared limits. It then uses the public
template. Only confirmation with the invitation link marks an invitation accepted. No admin
decision is required to join. See [ADR-0013](../decisions/0013-public-waitlist-administration.md).

### Admin account status controls

The [admin accounts view](../../apps/admin/src/accounts/Accounts.tsx) at `/accounts` searches
SDR accounts by status and literal user ID substring, paginates with bounded cursors, and
updates account status across `waitlisted`, `active`, `inactive`, and `suspended` after
explicit confirmation. Both [account POST endpoints](bff-api.md#account-status-controls-sdr_api-required)
require Clerk session verification, `ADMIN_USER_IDS` authorization, same-origin headers, and
bounded uncompressed JSON bodies, then forward only the verified `X-SDR-Admin-Id` over
`SDR_API`. When `SDR_API` is unbound, both routes fail closed with `503 unavailable` and the
UI shows an unavailable state without affecting waitlist operations. Account membership and
waitlist membership remain strictly separate: changing an account status does not confirm,
invite, or remove waitlist records.

## BFF & Cloudflare Service Binding design

1. Browser requests in `apps/dashboard` and `apps/admin` call same-origin `/api/*` via
   `packages/api-client` (no cross-origin CORS or browser-held admin credentials).
2. Both Hono BFF Workers run strictly on Web-standard APIs (no Node-only runtime imports or
   filesystem I/O) and verify Clerk sessions server-side via `@clerk/backend`.
3. Missing or invalid Clerk sessions fail closed with `401`. In `apps/admin`, authenticated users
   lacking verified server-side admin privilege additionally fail closed with `403`.
4. Once connected to the `SDR` Worker, authenticated account, API-key, telemetry, and account admin
   operations are forwarded from each BFF to `env.SDR_API.fetch(...)` over a private Cloudflare
   Service Binding.
5. `pnpm dev` serves both BFFs on `workerd` where the host supports it (macOS `13.5+`, or Linux with
   glibc `2.35+`). On hosts that cannot load the `workerd` binary, dev serves the same Hono Worker on
   Node through Vite middleware reading an allowlisted set of secrets from `apps/<app>/.dev.vars` or
   `.env.local`. `SDR_DEV_RUNTIME=workerd|node` overrides the choice, and `pnpm build` always targets
   the Workers runtime. The Node path is dev-only: it does not exercise Workers-only APIs such as
   `HTMLRewriter`, Service Bindings, or `nodejs_compat`-dependent globals.

## Architecture Decision Records

Durable rationale, alternatives considered, and trade-offs for these choices are recorded in
[`docs/decisions/`](../decisions/README.md).
