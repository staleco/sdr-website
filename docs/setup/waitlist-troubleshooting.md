# Troubleshoot the waitlist

> **MVP note:** The staging environment and `WAITLIST_DIAGNOSTICS` (`X-Waitlist-Diagnostic`
> header) were removed for the MVP and will return post-MVP. Historical staging notes below
> remain for context; all production failures return sanitized `503 unavailable`.

Start in **Developer Tools → Network**. Filter for `signup` and find the **POST to the
Marketing hostname**. A request to `challenges.cloudflare.com` belongs to a different
step. A green widget means the browser obtained a challenge response; the Email Worker
still has to validate it.

Record only the environment, deployed revision, path without query or fragment, status,
elapsed time and a known error or diagnostic code. Never share a network export, complete
headers, credentials, addresses, request bodies or email links.

## Find the failing step

Choose the last action the tester completed:

- **Submitted the form:** use the [signup decision tree](#signup-decision-tree).
- **Waiting for verification or welcome mail:** follow the [mail decision tree](#mail-decision-tree).
- **Opened a message:** follow [email confirmation](#email-confirmation) or
  [unsubscribe](#unsubscribe). These POSTs do not use Turnstile.

### Signup decision tree

1. **Was `POST /waitlist/signup` sent?** If not, check the [widget and build](#browser-and-widget).
   If yes, inspect the response from the Marketing hostname, even if Firefox also reports
   a cancelled challenge request.
2. **Is it a Worker response?** A sign-in page, redirect or HTML denial points to
   [Access or routing](#access-and-routing). A missing response can also mean a timeout.
   Check aggregate state before repeating a request that may have committed.
3. **Did the Worker accept it?** Only `200` JSON with `{"data":{"accepted":true}}`
   satisfies the [client](../../apps/marketing/src/lib/waitlist.ts). Use the table below
   for the next check. Never infer membership from this response.

| Observation | Next check |
| --- | --- |
| `400 invalid_email` or `invalid_request` | Check the [input rules](../architecture/overview.md#waitlist-intake). A query string, malformed JSON or unsupported address can fail before Siteverify. |
| `403 forbidden` | Match the request URL, `Origin`, any `Host` header and `WAITLIST_ORIGIN`. An HTML `403` may instead be an edge denial. |
| `403 verification_failed` | Obtain a fresh challenge. Check the exact hostname and `waitlist_signup` action. An expired, missing, invalid or reused response cannot authorize a write. |
| `404` or `405` | Check the exact API path and method. The three public operations accept POST only. |
| `413` or `415` | Send at most 4,096 bytes of uncompressed JSON with `Content-Type: application/json`. |
| `429 rate_limited` | Wait for `Retry-After: 60`. A blocked address resend normally returns the same `200` as a new request. |
| `503 unavailable` | Inspect the [staging diagnostic header](#diagnose-a-503). The public JSON deliberately hides the failing dependency. |
| `200` with `accepted: true`, no mail | Check [queue state and delivery](#database-and-mail-delivery). Acceptance neither confirms membership nor guarantees another email. |

## Browser and widget

Both keys must belong to the same widget. `VITE_TURNSTILE_SITE_KEY` is public and
requires a new Marketing build. `TURNSTILE_SECRET` is encrypted on the Email Worker.
Use the [configuration ownership table](deployment.md#where-to-change-waitlist-settings)
to check the right deployment. Never put the secret in the browser or a `VITE_*` value.

Check the [widget configuration](deployment-cloudflare.md#staging-turnstile). A widget
allowing a parent domain also allows its subdomains. The Worker independently checks the
exact Marketing host. Check script and frame policy for `https://challenges.cloudflare.com`.
The local Node adapter uses official test keys for internet-connected manual testing;
[offline tests](../../apps/email/src/waitlist/turnstile.test.ts) stub the provider.

### Interpret console messages

- **Challenge iframe `400`, no POST:** verify the deployed site key first. During staging,
  correcting the public key and rebuilding Marketing restored the widget. Cloudflare's
  [client error guide](https://developers.cloudflare.com/turnstile/troubleshooting/client-side-errors/error-codes/)
  describes `110100`/`110110` for key issues and `110200` for an unauthorized domain.
- **`401` on a challenge request:** [Private Access Token negotiation](https://developers.cloudflare.com/cloudflare-challenges/reference/private-access-tokens/)
  can produce an expected `401`. If the widget completes and the POST appears, follow
  the POST. A browser `401` does not diagnose the server secret.
- **Firefox `NS_BINDING_ABORTED`:** the [form](../../apps/marketing/src/routes/__root.tsx)
  removes the widget after submission. Cancellation can accompany teardown. Check whether
  the signup POST completed before attributing the failure to the iframe.
- **Permissions Policy warnings:** unsupported iframe features alone do not establish
  challenge failure. Check the widget outcome and the request sequence.
- **`static.cloudflareinsights.com` CORS or integrity errors:** this is a separate analytics
  beacon. The observed integrity hash matched an empty response. Its source was not
  established. Inspect the initiator and filtering separately; keep integrity checks
  and the same-origin API policy in place.

## Access and routing

1. For DNS resolution with failed HTTPS, verify the exact Marketing Custom Domain.
   A certificate for `*.staleco.com` does not cover `staging.sdr.staleco.com`.
   See [DNS and TLS](deployment-cloudflare.md#check-the-zone-and-hostname).
2. The Custom Domain serves Marketing. The dashboard route `/waitlist/*` goes to
   `sdr-email-staging`. Keep `/verify` and `/unsubscribe` on the SPA. Artwork once
   collided with the API route; [Vite now bundles it](../../apps/marketing/src/assets/waitlist)
   outside that prefix. An SVG returning API JSON is a routing clue.
3. Staging needs a valid account-member Access session. The [client](../../apps/marketing/src/lib/waitlist-origin.ts)
   sends same-origin credentials only in staging mode on the exact staging origin.
   Reauthenticate at the site root before a fresh attempt. Never bypass Access for the API.
4. If a private link loses its fragment through login, pause testing and repeat
   the [synthetic link checks](deployment-cloudflare.md#check-access-and-private-links).
   Reloading after the page clears the fragment loses the in-memory credential.
   Reopen the original email after signing in. Never move the token into a query parameter.

## Diagnose a 503

Use the [diagnostic switch and complete code table](deployment-cloudflare.md#diagnose-a-staging-signup-503)
on protected staging. Look under **Response Headers → `X-Waitlist-Diagnostic`**.
The switch defaults off. Disable it after diagnosis.

| Code | Where the request stopped |
| --- | --- |
| `database_binding`, `rate_limiter` | A binding is unavailable or the limiter failed. A missing database binding is different from a failed write. |
| `intake_disabled`, `dispatch_unavailable`, `turnstile_config` | The Worker could not start signup with the selected settings. |
| `turnstile_invalid_secret` | Siteverify explicitly rejected the secret. Check the matching widget and encrypted binding. |
| `turnstile_unavailable` | The verifier could not obtain a usable verdict. A local fetch exception, redirect, provider error or malformed reply can all produce this. No signup write was attempted. |
| `database_write` | The challenge passed but the storage operation failed. Check the active D1 binding and migrations. |
| `timeout`, `unexpected` | Check the six-second Worker deadline and request interruption. A timeout does not prove a write rolled back. |

**No header?** Check the exact same-origin POST, active Worker version and literal
`WAITLIST_DIAGNOSTICS=true`. The header is absent on other routes, production, ordinary
rejections and responses generated before the handler runs. A dashboard settings change
can create a new Worker version with **old code**.

### What happened on 2026-12-23

1. The widget began completing after the Marketing site key was corrected. Signup still
   returned `503`. The D1 schema was readable, which did not prove a signup write ran.
2. The diagnostic switch was on, but the active bundle lacked diagnostic code. Publishing
   the updated Email Worker produced `turnstile_unavailable`.
3. The deployed verifier used `redirect: "error"` with compatibility date `2026-01-01`
   and no opt-in flag. [Workers rejects that mode before sending the request](https://developers.cloudflare.com/workers/configuration/compatibility-flags/#reject-redirects-in-fetch)
   on dates before `2026-12-22` without `fetch_redirect_error`. The verifier caught the
   exception and returned the same answer as an upstream failure.
4. The [fix](../../apps/email/src/waitlist/turnstile.ts) uses `manual` and rejects redirects
   without reading their bodies or forwarding credentials. Tests cover `301`, `302`,
   `303`, `307` and `308`. A mocked fetch can accept options the deployed runtime rejects.
5. [After deployment](waitlist-readiness.md#staging-after-the-siteverify-fix), the active
   Worker used `manual`. A public request reached D1 and its verification message reached
   `sent`. The browser's own `redirect: "error"` remains valid.
6. The tester received verification and welcome emails, confirmed membership, saw the
   already-confirmed state on reuse, unsubscribed and registered again. The
   [lifecycle checklist](waitlist-readiness.md#follow-one-address-through-the-lifecycle)
   tracks the remaining network and storage checks.

### Finish diagnosis

1. After recording the failure category and outcome, set `WAITLIST_DIAGNOSTICS` to
   `false` or remove it in **sdr-email-staging → Settings → Variables and Secrets**.
   Deploy the settings and inspect the active version. Publishing code alone preserves
   the switch. A successful POST never includes the header, even when it is enabled.
2. When controlled testing ends, [pause intake and dispatch](deployment.md#pause-recovery-and-rollback).
   If checking a paused signup, expect a generic `503` without the diagnostic header.
   Leave link routes and cleanup available. Turn off the Marketing form on the next build.
3. If a release regresses, compare the [active revision](#check-the-deployed-revision)
   with the last compatible version. Follow the [rollback procedure](deployment.md#rollback)
   and review queued work before resuming. Do not roll back to the incompatible verifier.

## Check the deployed revision

Start a **new** [manual workflow run](deployment-github.md#run-a-deployment) on the
repository's default branch. Match the application, target, commit SHA and published
version to the Worker actually receiving traffic. A push alone does not deploy. Re-running
an old job keeps its original revision.

Check [GitHub Environment settings](deployment-github.md#environment-settings) if values
are missing or unexpected. `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` are
deployment secrets, not Turnstile keys. Check for same-named repository or organization
fallbacks. Cloudflare preserves Worker text variables across code deployments; always
inspect the live switches rather than assuming their defaults.

## Database and mail delivery

### Mail decision tree

1. **Which message is missing?** Verification uses `waitlist_requests.delivery`.
   Welcome uses `waitlist.confirmation` and is queued only after `joined`. A pending
   request with verification `sent` and no welcome is expected before confirmation.
2. **Did a new job appear?** Compare [aggregate counts](#inspect-queue-state) in an
   isolated test. A member or a blocked resend gets the normal signup acknowledgement
   without new work. No work due can also mean the send already finished.
3. **Which state did it reach?**
   - `queued` or `sending`: check dispatch, the one-minute schedule, execution evidence
     and retry timing. A two-minute claim may still be active.
   - `failed`: check expiry, suppression, sender authorization, DNS and provider quota.
     Repeated signups are not a substitute for fixing delivery.
   - `sent`: check the controlled inbox, spam folder and provider link rewriting. Provider
     acceptance does not guarantee inbox delivery. `legacy` members have no backfilled welcome.

### Inspect queue state

1. Match the active `WAITLIST_DB` binding to `sdr-waitlist-staging`. Verify
   [migration history and integrity](deployment-cloudflare.md#verify-the-schema) directly.
   Listing metadata once showed zero tables despite a valid schema. A successful read or
   `EXPLAIN` does not demonstrate a committed write. Do not replay migrations to test signup.
2. Check the [two queue counts](deployment-cloudflare.md#staging-email-delivery) before
   enabling dispatch. For a controlled test, compare aggregate states before and after:

   ```sql
   SELECT delivery, count(*) FROM waitlist_requests GROUP BY delivery;
   SELECT confirmation, count(*) FROM waitlist GROUP BY confirmation;
   ```

3. Verification times use milliseconds; welcome queue times use seconds. Grouped counts
   cannot identify one recipient when other traffic is present. Never export rows or
   link digests to diagnose a missing message.

## Email confirmation

1. **No button or immediate invalid link?** Open the original `/verify` link once after
   signing in to staging. The [page](../../apps/marketing/src/lib/use-waitlist-link.ts)
   clears the fragment and holds the credential only in memory. If the problem persists,
   check [fragment handling through Access](#access-and-routing) and mail link rewriting.
2. **No POST yet?** Opening the email link must not submit anything. Click **Confirm my
   email** once. If a request is already pending, wait for its result.
3. **`POST /waitlist/verify` returned `200`?** Read `data.status`:
   - `joined`: membership was created. Continue with the [welcome queue](#mail-decision-tree).
   - `already_confirmed`: the original confirmation succeeded. No second welcome is queued.
   - `expired`: the 24-hour deadline passed. Request a fresh link through the form.
   - `invalid`: use the newest valid message. An accepted resend or delivery retry
     replaces the credential. A retry does not extend the deadline.
4. **Another result?** Use the [private POST checks](#private-post-checks). For an
   uncertain response, retry the same confirmation before requesting a replacement.

## Unsubscribe

1. **Opening `/unsubscribe` changed nothing?** This is expected. If the button is missing,
   reopen the original welcome link after signing in. Removal links do not expire by age.
2. **Explicit removal returned `204`?** Stop. The API returns the same empty response
   for a valid, unknown or already-used well-formed token. For a controlled test, compare
   membership counts before and after. A later email may already have been in flight.
3. **Another result?** Follow the [private POST checks](#private-post-checks) for
   `POST /waitlist/unsubscribe`. If removal remains unresolved, direct the tester to
   `support@sdr.staleco.com`. Never ask for the link or tell them to reply to automated mail.

### Private POST checks

`400` means malformed input. `403` or login HTML calls for an origin and Access check.
For `429`, wait for the retry interval. For a timeout or `503`, check the active route,
rate limiter and D1 binding, then retry the same action. Both operations must remain
available during signup and mail pauses. Neither returns a staging signup diagnostic.
See the [link contracts](../architecture/overview.md#waitlist-email-verification).
