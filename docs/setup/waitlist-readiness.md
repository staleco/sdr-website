# Waitlist staging and production readiness

**Evidence snapshot: 2026-12-23.** A staging tester completed the public waitlist
flow through welcome delivery, removal and re-registration. **Production intake
is not ready.** Next, verify [staging authentication](#staging-authentication) and complete
the [failure and recovery checks](#exercise-failure-and-recovery).

Use this checklist with the [system record](../systems/0002-waitlist-and-transactional-email.md),
[deployment guide](deployment.md#waitlist-staging) and [troubleshooting guide](waitlist-troubleshooting.md).
Recheck the active revision and runtime settings before every test. A checked item records
past evidence, not a guarantee about the current deployment.

| Status | Meaning |
| --- | --- |
| Verified | Observed for the named scope, such as a local test or a deployed binding. |
| Implemented but unverified | Code exists; the live behavior still needs evidence. |
| Pending | A setup, review or acceptance step remains open. |
| Deferred | A separate future capability or decision. |

Record the date, environment, revision, Worker version, expected result and observed
outcome when completing an item. Use aggregate counts and fixed result codes. Keep
addresses, tokens, private URLs, user identifiers and authentication activity out of
test notes, application logs and analytics.

## Verified

- [x] **Routing:** `sdr-marketing-staging` served the HTTPS Custom Domain
  `staging.sdr.staleco.com`. The dashboard route `/waitlist/*` reached
  `sdr-email-staging`. Both Workers had preview and `workers.dev` URLs disabled.
- [x] **Access configuration:** the self-hosted application covered the whole hostname
  with the Cloudflare account-member policy, Cloudflare identity provider, 24-hour
  session and HttpOnly cookie. Anonymous requests were challenged. Browser login,
  non-member denial and private-link handling still need the checks below.
- [x] **Storage:** the active `WAITLIST_DB` matched `sdr-waitlist-staging`. Migrations
  `0001`–`0004` produced eight waitlist tables, eight explicit indexes and six triggers.
  `quick_check` returned `ok` and `foreign_key_check` found no violations.
- [x] **Email and abuse controls:** sending-domain DNS and external recipient eligibility
  were verified. The deployed binding allowed only `no-reply@sdr.staleco.com` as sender
  and had no recipient allowlist. The Worker had an encrypted Turnstile binding, staging
  rate-limit namespace `10011` and a one-minute schedule.
- [x] **Deployment and diagnosis:** separate Marketing and Email deployments were observed.
  With intake and dispatch enabled for testing, the updated Email Worker returned
  `X-Waitlist-Diagnostic: turnstile_unavailable` on a staging signup `503`.
- [x] **Local regression checks:** the Siteverify redirect fix passed 56 focused Email
  tests, typechecking, a staging build and lint. These tests used simulated providers.

### Staging after the Siteverify fix

The [redirect fix](waitlist-troubleshooting.md#what-happened-on-2026-12-23) is in
revision `6ad9b71`. Read-only checks captured the following state **before confirmation**:

| Check | Observed on 2026-12-23 |
| --- | --- |
| Active code | Email version `38679cd6` (deployed 18:03 UTC) served 100% of traffic and used `redirect: "manual"` for Siteverify. Marketing version `a4df2fb4` served 100% of its traffic. Version IDs are abbreviated. |
| Worker settings | `WAITLIST_ORIGIN` and `TURNSTILE_HOSTNAMES` matched staging. Intake, dispatch and diagnostics were all `true` at inspection time. |
| Public signup | D1 had one pending request with `message = 'signup'` issued after the corrected deployment. The [public handler](../../apps/email/src/waitlist/app.ts) requires a verified challenge before this write. |
| Verification queue | That request had a stored digest and `delivery = 'sent'`. The provider accepted the verification message. No verification work remained scheduled or failed. |
| Membership and welcome queue | Zero members, zero welcome work and zero failed welcomes. A welcome is only due after explicit confirmation. |

**Subsequent browser and inbox checks:** the tester confirmed both emails arrived,
the original verification link showed the already-confirmed state on reuse, and
unsubscribe and re-registration worked. These are user-visible results; the table
above predates them. Post-confirmation D1 counts and duplicate-send checks remain
open. [Disable diagnostics](waitlist-troubleshooting.md#finish-diagnosis) after diagnosis.

## Controlled staging test

The unchecked steps are **implemented but unverified** on staging. Use only authorized testers and inboxes they control.
Access restricts who can submit, not who can receive mail. Stop on unexpected queue
contents, exposed routes, lost fragments or sensitive data in telemetry.

### Before a new send

- [ ] Confirm the [GitHub Environment](deployment-github.md#environment-settings) and
  review duplicate repository or organization settings. Match the default-branch run
  to the active Email version using the [deployment checks](deployment-github.md#run-a-deployment).
- [ ] Check the actual intake, dispatch, diagnostics and Marketing build settings.
  For a fresh rehearsal, [pause intake and dispatch](deployment.md#pause-recovery-and-rollback)
  first. Keep optional analytics off. Check scheduled cleanup runs while dispatch is off.
- [ ] Follow the [Access and private-link checks](deployment-cloudflare.md#check-access-and-private-links)
  for anonymous, member, non-member and expired sessions. Use synthetic fragments
  through fresh login. Confirm both link pages clear the fragment and wait for a click.
- [ ] Verify link destinations and [review both queues](deployment-cloudflare.md#staging-email-delivery).
  Once authorized, enable `WAITLIST_DISPATCH`, then `WAITLIST_INTAKE`, then set
  `VITE_WAITLIST_INTAKE=true` and deploy Marketing → staging. Keep
  `VITE_WAITLIST_ANALYTICS=false`. Check the active build after deployment.

### Follow one address through the lifecycle

For a fresh run, capture aggregate counts before submitting. Reuse the verification
link before removing the membership, while its replay marker is still valid.

| Done | Action | Evidence to collect |
| --- | --- | --- |
| ☐ | Check the browser response to a new controlled signup. | `POST /waitlist/signup` returns `200` and `accepted: true`. The form prompts the tester to check their inbox. |
| ☑ | Check the resulting D1 request and verification queue. | The [post-fix snapshot](#staging-after-the-siteverify-fix) shows one pending public request, provider acceptance and no membership. |
| ☑ | Check the controlled inbox. | The tester received the verification message and opened the link on the site. |
| ☑ | Explicitly confirm on the site. | The tester clicked **Confirm my email** and saw the waitlist confirmation. |
| ☑ | Check the verification transition. | The tester reported the loader worked on re-registration. [Route tests](../../apps/marketing/src/routes/verify.test.tsx) cover the one-second minimum and longer requests. |
| ☐ | Check reduced motion and keyboard focus in both themes. | A static clock replaces the spinner. The disabled action prevents repeat submission and focus moves to the result heading. |
| ☐ | Check network and storage effects on a fresh run. | Opening sends no confirmation POST. Clicking returns `joined`, consumes one pending request and creates one member with one welcome queued. |
| ☑ | Check the inbox after joining. | The tester received the welcome email. |
| ☑ | Reopen and confirm the original verification link. | The site reported that membership was already confirmed. |
| ☐ | Check replay side effects. | `already_confirmed` creates no new member, welcome or completion event. |
| ☑ | Use the welcome link to unsubscribe. | The tester confirmed removal worked. |
| ☑ | Register the same address again. | The tester successfully repeated signup and verification. |
| ☐ | Verify removal and retry safety on a controlled run. | Opening alone changes nothing. Removal and retry return `204`. Old removal links cannot remove a later registration. |

For both messages, verify `Stale Co. <no-reply@sdr.staleco.com>`, no `Reply-To`, and
“This is an automated email. Please do not reply.” Check HTML and plain text, inline and
blocked images, light and dark themes, mobile and desktop mail clients and intact fragments.
Check the site at XL, desktop, tablet, mobile and mobile menu-open sizes in both themes.

### Exercise failure and recovery

- [ ] Confirm replay of a redeemed Turnstile response is rejected after provider propagation.
  Check wrong origins, malformed input and throttling. Keep tokens out of saved artifacts.
- [ ] With a separate pending request, test a resend before 60 seconds, an accepted
  replacement at or after 60 seconds and the five-resend rolling daily limit. Only an
  accepted replacement should invalidate the prior link. Check duplicate member signup.
- [ ] Test just before and exactly at the 24-hour deadline, concurrent confirmation,
  delayed mail, retries and abandoned claims. Verify seven-day pending cleanup, expired
  replay-marker removal and 30-day admin audit cleanup with controlled fixtures.
- [ ] Rehearse [pause, recovery and rollback](deployment.md#pause-recovery-and-rollback).
  Keep confirmation, unsubscribe and cleanup working. Check for in-flight mail, queued
  welcomes and replaced links before resuming.
- [ ] [Disable diagnostics](waitlist-troubleshooting.md#finish-diagnosis) and verify
  staging has returned to the intended paused state after the controlled test.

## Pending

### Staging authentication

- [x] Add [staging-only workflow selections](deployment-github.md#deployment-choices)
  for Accounts, Dashboard and Admin.
- [ ] Prepare the [staging sign-in settings](deployment-github.md#staging-sign-in-settings),
  verify control of the Dashboard fallback and configure a shared staging Clerk instance.
  [Configure both BFFs and protect Admin before routing](deployment-cloudflare.md#stage-authentication).
- [ ] Publish Dashboard and Accounts separately. [Check fallback and deep-link sign-in](deployment-cloudflare.md#verify-the-dashboard-fallback),
  including disallowed redirects, `/api/me` denial and success, and session changes.
  Verify Dashboard has no D1 or Service Bindings.
- [ ] Publish Admin and verify the [sign-in round trip](deployment-cloudflare.md#verify-the-admin-handoff)
  from `/waitlist`, rejection of unapproved redirects and denial outside Access.
- [ ] Verify `WAITLIST_ADMIN` calls `WaitlistAdmin` on `sdr-email-staging`. After Access,
  expect `401` without a valid Clerk session, `403` for a non-admin and successful
  same-origin operations for an allowlisted admin. Check state isolation on sign-out.
- [ ] Exercise [search, filtering and pagination](../architecture/bff-api.md#waitlist-management),
  add, invite, eligible resends, conflicts, stale IDs, removal and the per-actor write
  limit. Both mail actions require recipient confirmation. Verify that an accepted
  public replacement ends admin resend eligibility. With dispatch paused, search and
  removal must still work.

### Production activation

- [ ] Provision `sdr-production` credentials, a separate `sdr-waitlist` D1 database
  and migrations. Replace the guarded placeholder ID after review. Check namespace
  `10010`, production origin, widget, encrypted secret, sender, routes and schedule.
  Preserve the existing wildcard DNS and apex Google MX records.
- [ ] Review provider quotas, suppression, tracking, retention, backups and restoration.
  Reapply removals and invalidate consumed or replaced credentials before resuming after a restore.
  Confirm aggregate monitoring for queue age, failures and overdue cleanup.
- [ ] Verify monitored inbound handling at `support@sdr.staleco.com` for technical,
  verification and removal help, and `hello@sdr.staleco.com` for general enquiries.
  Complete [legal publication checks](deployment.md#legal-publication) for the waitlist
  policies only. Check provider logs, redaction and data handling independently.
- [ ] Obtain launch approval and review the production Marketing build inputs. The
  current [workflow](../../.github/workflows/deploy.yml) fixes production intake and
  analytics off and supplies no widget key. Changing staging variables cannot activate it.
  Follow the [activation sequence](deployment.md#public-activation-prerequisites) and
  verify one controlled production signup, confirmation and removal.

## Deferred

- **Optional analytics:** review the PostHog region, metadata, retention, deletion,
  access and consent behavior [separately](../architecture/data-platform.md#activation-and-future-expansion).
  Declining analytics must never block a waitlist operation.
- **Account launch:** publish launch policies only after review. Connect verified
  account completion to waitlist removal and implement independent account notification
  delivery only after trusted provisioning exists. See the [roadmap](../roadmap.md).
