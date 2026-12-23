# Waitlist staging and production readiness

**A5 decision, 2026-12-23: NO-GO for public intake.** The last [staging check](#baseline-and-paused-staging-a1-and-a21)
found diagnostics, intake and dispatch off. Keep them off until separately authorized.
The [production gates](#production-activation) remain open: live acceptance is incomplete,
Email has a placeholder database ID and the Marketing workflow disables signup.

Use this checklist with the [system record](../systems/0002-waitlist-and-transactional-email.md),
[deployment guide](deployment.md#waitlist-staging) and [troubleshooting guide](waitlist-troubleshooting.md).
Recheck the active revision and runtime settings before every test. A checked item records
past evidence, not a guarantee about the current deployment.

| Status | Meaning |
| --- | --- |
| Verified | Observed for the named scope, such as a local test or a deployed binding. |
| Implemented but unverified | Code exists; the live behavior still needs evidence. |
| Pending | A setup, review or acceptance step remains open. |
| Deferred | A check, capability or decision scheduled for later. |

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
  session and HttpOnly cookie. Anonymous requests were challenged. Non-member denial
  and expired sessions still need the checks below.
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
open.

### Baseline and paused staging (A1 and A2.1)

On 2026-12-23, the A1 audit found Email `38679cd6` and Marketing `a974985e` each
serving 100% of traffic. D1 had no members, pending requests or outstanding mail.
At revision `3314827`, 135 focused offline tests passed (91 Email, 44 Marketing).

- [x] **Pause:** Email `e8d9568c` served 100% of traffic with `WAITLIST_DIAGNOSTICS`,
  `WAITLIST_INTAKE` and `WAITLIST_DISPATCH` all `false`. The one-minute schedule
  continued to run. Cleanup queries were observed, but no records were due for deletion.
- [x] **Access:** anonymous requests to the pages, favicon and all three waitlist endpoints
  redirected to Access. After fresh member login, the tester saw both synthetic links
  clear their fragments and display the expected confirmation buttons.
- [x] **Paused behavior:** the tester saw invalid verification feedback, the same removal
  message on repeated use of a synthetic link, and a signup failure. D1 still had zero
  pending requests, members and queued messages. These checks did not capture HTTP
  status codes or exercise removal of a real membership.

## Controlled staging test

Use this table to resume at the first missing check. Record results in the linked lists.
Offline results do not establish deployed behavior.

| Stage | Evidence still needed |
| --- | --- |
| [A1 and A2.1 — paused staging](#before-a-new-send) | Verify the latest Marketing changes, non-member denial, expired Access sessions and no POST on link open. |
| [A2.2 — deferred lifecycle retest](#follow-one-address-through-the-lifecycle) | Compare browser responses, D1 counts, queue changes and inbox delivery for each step, including duplicate and stale links. |
| [A2.3 — abuse prevention](#resend-limits-and-abuse-prevention-a23) | Exercise concurrent replacements, rolling limits, real Turnstile replay and the deployed limiter. |
| [A3 — accessibility](#browser-and-accessibility-checks-a3) | Check keyboard and screen reader behavior, both themes, responsive layouts and real mail clients. |
| [A4 — recovery](#exercise-failure-and-recovery) | Verify D1 expiry and cleanup, retry behavior, pause and rollback. Return staging to its paused state. |

Use only authorized testers and inboxes they control. Access restricts who can submit,
not who can receive mail. Stop on unexpected queue contents, exposed routes, lost
fragments or sensitive data in telemetry.

### Before a new send

- [ ] Confirm the [GitHub Environment](deployment-github.md#environment-settings) and
  review duplicate repository or organization settings. Match the default-branch run
  to the active Email version using the [deployment checks](deployment-github.md#run-a-deployment).
- [ ] Confirm that diagnostics, intake, dispatch and optional analytics are off.
  If the deployment differs from the [paused baseline](#baseline-and-paused-staging-a1-and-a21),
  resolve the discrepancy before testing. Check scheduled cleanup runs while dispatch is off.
- [ ] Follow the [Access and private-link checks](deployment-cloudflare.md#check-access-and-private-links).
  Check non-member denial and expired sessions. With synthetic fragments, verify in the
  browser network panel that opening either page sends no waitlist POST before a click.
- [ ] **While paused**, verify the active Marketing build includes `b2b0fa1` and `7f8bb04`.
  Check the neutral waitlist wording and [accessibility changes](#browser-and-accessibility-checks-a3).
  A valid submission should show “Waitlist signup is temporarily unavailable. Please check
  back later.” The address stays valid and editable. With build intake off, expect no
  signup POST. If an older enabled build reaches the paused Worker, expect `503` without
  the diagnostic header.
- [ ] Verify link destinations and [review both queues](deployment-cloudflare.md#staging-email-delivery).
- [ ] Only after authorization for a controlled send and deployment, enable
  `WAITLIST_DISPATCH`, then `WAITLIST_INTAKE`, then set
  `VITE_WAITLIST_INTAKE=true` and deploy Marketing → staging. Keep
  `VITE_WAITLIST_ANALYTICS=false`. Check the active build after deployment.

### Follow one address through the lifecycle

**A2.2 — Deferred staging retest.** The [earlier inbox checks](#staging-after-the-siteverify-fix)
also covered the verification loader on re-registration. The checklist below is for a fresh
run with browser responses, aggregate D1 counts and both queues checked at each step.

- [ ] Complete [pre-send checks](#before-a-new-send), record baseline counts and submit
  one controlled address. Expect `200` with `accepted: true`, one pending request and
  no new member.
- [ ] Repeat signup within 60 seconds of the first request, before waiting for delivery.
  Use a fresh challenge. Expect the same acknowledgement, no replacement and exactly
  one verification email across both attempts.
- [ ] Open the verification link. Expect no confirmation POST or membership change.
- [ ] Click **Confirm my email**. Expect `200` with `joined`, one pending request consumed,
  one new member and one welcome receipt queued. Check the inbox for that receipt.
- [ ] Confirm the original link again before its deadline. Expect `already_confirmed`
  without a new member, welcome receipt or completion event.
- [ ] Submit the member address again. Expect `accepted: true` without a new pending row or mail.
- [ ] Open the welcome email's removal link. Check that opening alone changes nothing.
  Click **Unsubscribe** and verify `204` and removal of the membership.
- [ ] Repeat removal with the same link. Expect `204` and no further change.
- [ ] Register and confirm the same address again. Verify a new membership and welcome receipt.
- [ ] Reuse the first removal link. Expect `204` with the new membership still present.

### Resend limits and abuse prevention (A2.3)

**Offline verified, 2026-12-23, revision `b2b0fa1`:** 79 tests passed across six Email
test files. [SQLite verification tests](../../apps/email/src/waitlist/verification.test.ts)
covered the 60-second boundary, concurrent case variants, the rolling limit and retry
rotation. [Admin tests](../../apps/email/src/waitlist/review.test.ts) checked the shared
resend allowance. The [HTTP tests](../../apps/email/src/waitlist/app.test.ts) and
[local adapter tests](../../apps/email/scripts/local-server.test.ts) checked request bounds,
origin rejection and throttling. [Worker tests](../../apps/email/src/waitlist/production.test.ts)
and [Turnstile tests](../../apps/email/src/waitlist/turnstile.test.ts) used simulated providers.

**Pending on staging:** use a separate controlled request after [pre-send checks](#before-a-new-send).

- [ ] After the first verification email arrives and at least 60 seconds have passed since
  signup, submit two concurrent resend requests with separate fresh challenges. Verify
  only one replacement is queued and the old link becomes `invalid`.
- [ ] Verify five accepted replacements per rolling 24 hours, excluding the initial request.
  A blocked sixth attempt must leave the latest link usable and queue no mail. Check that
  another replacement becomes eligible when the oldest resend leaves the window.
- [ ] Check [Turnstile replay](deployment-cloudflare.md#staging-turnstile) after provider
  propagation and wrong origins (`403`), malformed JSON (`400`) and oversized bodies (`413`).
  Verify no signup writes or mail. Keep challenge values out of saved evidence.
- [ ] Check the deployed limiter (configured for 10 requests per 60 seconds). Expect
  `429` with `Retry-After: 60` when throttled. A blocked attempt must not enqueue mail.

### Browser and accessibility checks (A3)

- [x] **Offline assessment, 2026-12-23, `b2b0fa1`:** 44 focused tests passed
  (33 Marketing, six shared components and five Email). The [template tests](../../apps/email/src/email/templates/waitlist/layout.test.ts)
  checked both message formats and embedded artwork. The [sender test](../../apps/email/src/email/delivery/send.test.ts)
  checked the sender and excluded `Reply-To` with a simulated provider.
- [x] **A3.1 local checks, 2026-12-23, changes committed as `7f8bb04`:** 34 Marketing and eight
  shared-component tests passed. The [verification tests](../../apps/marketing/src/routes/verify.test.tsx)
  checked that skipping navigation focuses the main content and leaves confirmation
  available without submitting. [Footer tests](../../packages/components/src/marketing/marketing.test.tsx)
  checked pause and resume controls, focus and reduced-motion behavior.

**Pending in browsers and mail clients:**

- [ ] Check that the hero and mobile menu make no claim that signup is open while paused.
  Use the keyboard to open the menu, close it with Escape and check focus returns to Menu.
- [ ] Check the tab titles on verification and unsubscribe. Use **Skip to content** on both
  pages. Focus should clear the sticky header without changing the URL or submitting.
- [ ] Pause and resume the footer animation with the keyboard. With reduced motion enabled,
  check that the footer stays still and the control is absent.
- [ ] Check screen reader announcements for pending, error and success states. During an
  authorized signup, complete the security check with the keyboard and verify retry focus.
- [ ] Check reduced motion and keyboard focus in both themes. A static clock replaces the
  spinner and matches the status text color. Check that **Verifying** lasts at least one
  second, repeat submission is disabled and focus moves to the result heading.
- [ ] Check both themes at the [reference widths](../architecture/design-system.md#marketing-home-artwork--theme-parity):
  1920, 1440, 768 and 390 pixels, including the open menu at 390 × 844.
- [ ] For both messages, verify `Stale Co. <no-reply@sdr.staleco.com>`, no `Reply-To`, and
  “This is an automated email. Please do not reply.” Check HTML and plain text, inline and
  blocked images, light and dark themes, mobile and desktop mail clients and intact fragments.

### Exercise failure and recovery

**A4 — Offline evidence, 2026-12-23.** With the local test changes based on `7f8bb04`,
43 focused Email tests passed using in-memory SQLite and simulated providers.

- [x] [Retention tests](../../apps/email/src/waitlist/verification.test.ts) and
  [admin tests](../../apps/email/src/waitlist/review.test.ts) checked the seven-day request
  and 30-day audit cutoffs. For each category, including expired replay markers, cleanup
  removed 100 of 101 eligible rows, then the last one. Repeating cleanup preserved newer rows.
- [x] At the 24-hour deadline, the used verification link stopped reporting
  `already_confirmed`. Removing its replay marker preserved membership and the working
  unsubscribe link.
- [x] [Worker tests](../../apps/email/src/waitlist/production.test.ts) simulated two abandoned
  claims. Resuming dispatch with intake paused skipped the expired request and sent one
  replacement for the other. The deadline held, the old link failed and a late retry
  acknowledgement caused no extra send. [Welcome tests](../../apps/email/src/waitlist/mail.test.ts)
  covered stalled delivery and stale acknowledgements after re-registration.

**Pending on staging after separate authorization:**

- [ ] With controlled fixtures, check confirmation just before and at the 24-hour deadline,
  concurrent confirmation, delayed delivery, retries and abandoned claims. Check that
  retries rotate verification links without extending expiry or using a resend.
- [ ] Check scheduled D1 cleanup of seven-day pending requests, expired replay markers and
  30-day audit records while dispatch is paused. Compare aggregate counts across runs.
- [ ] Rehearse [pause, recovery and rollback](deployment.md#pause-recovery-and-rollback).
  Keep confirmation, unsubscribe and cleanup working. Check for in-flight mail, queued
  welcomes and replaced links before resuming.
- [ ] [Disable diagnostics](waitlist-troubleshooting.md#finish-diagnosis) and verify
  staging has returned to the intended paused state after the controlled test.

## Pending

### Staging authentication

**Paused pending the [shared authentication plan](../roadmap.md#shared-authentication-migration).**
The production instance of the `SDR Staging` Clerk application was created for
`staging.sdr.staleco.com`. DNS, TLS, OAuth and cross-product session handoff still
need verification. Hold SDR-specific Clerk
DNS activation and provisioning of Accounts, Dashboard and Admin. The existing setup
guides describe the current SDR-specific configuration.

- [x] Add [staging-only workflow selections](deployment-github.md#deployment-choices)
  for Accounts, Dashboard and Admin.
- [ ] Resolve the hosted Account Portal conflict with the Accounts SPA. Confirm staging
  cookie isolation, approved origins, OAuth callbacks and the controlled Dashboard fallback.
  Reconcile the [staging sign-in settings](deployment-github.md#staging-sign-in-settings)
  and [build checks](../../apps/email/scripts/deployment.ts) with the approved contract.
  [Configure both BFFs and protect Admin before routing](deployment-cloudflare.md#stage-authentication).
- [ ] Once authorized, verify the Dashboard and sign-in deployments separately.
  [Check fallback and deep-link sign-in](deployment-cloudflare.md#verify-the-dashboard-fallback),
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

**Go only when every pre-launch item below has evidence for the reviewed release and
launch approval is explicit.** Missing or failed checks mean no-go. Public signup needs
no account, invitation or admin approval. The [deployment prerequisites](deployment.md#public-activation-prerequisites)
still require evidence for invitation delivery and the private admin binding.

- [ ] Complete the [controlled staging checks](#controlled-staging-test), including the
  deferred lifecycle run, and [verify admin authorization and invitations](#staging-authentication).
  Confirm that opening either email link alone cannot change membership.
- [ ] Confirm separate [GitHub Environment credentials](deployment-github.md#environment-settings)
  for `sdr-production` and [check for repository or organization fallbacks](deployment-github.md#migrate-repository-settings).
  Publish only through manual GitHub Actions from the repository's current default branch.
- [ ] Provision a separate `sdr-waitlist` database and apply migrations `0001`–`0004`.
  Replace the [guarded placeholder ID](../../apps/email/wrangler.jsonc) after review.
  Verify schema integrity, namespace `10010`, exact production origin, Turnstile widget,
  encrypted secret, sender-only binding and one-minute schedule. Check that deployment
  preserved [Cloudflare-managed settings](deployment.md#where-to-change-waitlist-settings).
- [ ] Recheck the last known `sdr-docs` assignment of `sdr.staleco.com` and approve a
  hostname handoff and rollback target before changing routes. Preserve wildcard DNS and
  apex Google MX records. With intake off, verify HTTPS, `/verify` and `/unsubscribe` on
  Marketing, `/waitlist/*` on production Email, and no public admin or preview routes.
- [ ] Verify external delivery eligibility, sending DNS, quotas and suppression handling.
  Keep tracking off and confirm links survive delivery intact. Review retention, backups and restoration.
  Reapply removals and invalidate consumed or replaced credentials before resuming after a restore.
  Confirm aggregate monitoring for queue age, failures and overdue cleanup.
- [ ] Verify monitored inbound handling at `support@sdr.staleco.com` for technical,
  verification and removal help, and `hello@sdr.staleco.com` for general enquiries.
  Complete [legal publication checks](deployment.md#legal-publication) for the waitlist
  policies only. Check provider logs, redaction and data handling independently.
- [ ] Review and merge a change to the [production Marketing build](../../.github/workflows/deploy.yml).
  It currently fixes intake and analytics off and supplies no widget key. Verify the
  production origin and public site key from `sdr-production`, keep analytics off and
  prepare an intake-disabled build for rollback. Staging variables cannot activate production.
- [ ] Record the approved revision, active Worker versions, queue baselines, monitoring
  owner and rollback target. Obtain explicit authorization for activation and real mail.

**After approval:**

- [ ] Follow the [activation sequence](deployment.md#public-activation-prerequisites):
  enable dispatch, then Worker intake, then publish the enabled Marketing build.
- [ ] Verify one controlled production signup, confirmation, welcome and removal against
  aggregate counts. Record the deployed revisions and observed results.

If a check fails, [pause Worker intake first](deployment.md#pause-recovery-and-rollback),
stop dispatch if needed and keep confirmation, unsubscribe and cleanup running. Reconcile
in-flight mail and outstanding work before reopening.

## Deferred

- **Optional analytics:** review the PostHog region, metadata, retention, deletion,
  access and consent behavior [separately](../architecture/data-platform.md#activation-and-future-expansion).
  Declining analytics must never block a waitlist operation.
- **Account launch:** publish launch policies only after review. Connect verified
  account completion to waitlist removal and implement independent account notification
  delivery only after trusted provisioning exists. See the [roadmap](../roadmap.md).
