# SDR Data Platform and Policy

**Architecture accepted in [ADR-0008](../decisions/0008-posthog-analytics-and-data-policy.md).**
The [waitlist website](../legal/waitlist/privacy-policy.md) does not mount analytics controls,
read analytics preferences or send analytics events. The [marketing foundation](#marketing-foundation)
and [launch policies](../README.md#legal-copy) are separate from the public site.
This is an engineering guide, not a public privacy notice.

## What counts as active use?

**Weekly active developers (WAD)** counts distinct SDR accounts with at least one successful
reference request in the last seven complete UTC days. Count an account once across all keys and
`cli`, `mcp` and `http` clients. Exclude failed requests, health checks, authentication, key
management and dashboard activity. Accounts are a proxy for developers, not a count of people.

The SDR backend can compute this from daily account activity markers. Count the union of active
accounts, not the sum of daily unique counts. For example, an account using the CLI on Monday
and MCP on Friday contributes **one** to WAD. Publish only the aggregate. Mark incomplete
windows as partial rather than interpreting missing days as inactivity.

| Question | Proposed measure | Source and limits |
| --- | --- | --- |
| Do visitors find the docs? | Sessions with a docs click after a page view / sessions with a page view | Opted-in marketing sessions after launch |
| Do developers try setup? | Share of accounts shown quick connect that subsequently select a method | Opted-in dashboard accounts in the same reporting week |
| Do new accounts activate? | Share of newly admitted accounts that make a first successful reference request within seven days of gaining access | SDR backend; include only cohorts with seven days of follow-up |
| Do developers return? | Share of first-use accounts active on UTC day 7 or day 30 after first use | SDR backend; report each cohort only after its follow-up day ends |

Report the source, time window and coverage with each result. A setup click does not prove a
connection. Never combine a consented funnel numerator with an all-account denominator. Backend
growth reporting requires its own purpose and retention review; access to quota data alone does
not authorize it.

## Ownership and data flow

| Owner | Responsibility |
| --- | --- |
| `apps/marketing` | After public launch and opt-in, send approved public interactions to PostHog. Keep the site static and free of Clerk and BFF dependencies. |
| `apps/dashboard` | Send approved interactions through `packages/api-client` to the same-origin dashboard BFF. The BFF verifies the session, active status, consent and schema before forwarding. |
| `apps/accounts`, `apps/admin` | Keep sign-in, signup, callbacks, redirects and administrative workflows outside PostHog. |
| SDR backend | Enforce quotas and produce usage counters and approved activity aggregates. Keep request content out of reporting. |
| Operations | Keep restricted security and reliability logs separate from growth reporting. |

The [BFF reference](bff-api.md) has no analytics endpoint today. Review a future dashboard
contract before implementation. Never forward browser headers, cookies, user-supplied identity
or whole API responses to PostHog. Shared UI components expose interactions; the app decides
which events qualify. Shared styles and components do not initialize analytics.

## Initial event contract

Each event has a stable name, `schema_version: 1`, a source (`marketing` or
`dashboard`), an occurrence time and the [source-specific identifier](#consent-and-identity).
Only marketing can emit `marketing_*`, only the dashboard can emit `quick_connect_*`, and
experiments must match their approved source. The table lists the only event-specific fields.
Use enumerated values from app state, never raw URLs, DOM text or callback payloads.

| Event | Trigger and purpose | Allowed fields |
| --- | --- | --- |
| `marketing_page_viewed` | Once per completed eligible navigation, to measure discovery | `page`: `home`, `capabilities`, `access` |
| `marketing_docs_clicked` | Explicit docs link activation, to measure handoff | `page`: same enum as above |
| `quick_connect_viewed` | First display of the setup options per dashboard visit, to measure reach | None |
| `quick_connect_selected` | Developer chooses a setup method, to measure intent | `method`: `cli`, `mcp` |
| `experiment_exposed` | First actual display of an assigned variant per experiment and subject, to measure exposure | Reviewed `experiment` and `variant` codes from the experiment registry |

Validate the event, source and exact field set before sending. Drop unknown names, versions,
fields and values. Document changes before rollout; increment the version when a trigger or
meaning changes and segment reports by version. Inspect the final outgoing payload for fields
added by the provider. Disable automatic page views, autocapture, replay and exception capture.

**Never include** email addresses, raw Clerk IDs, credentials, API keys, key names or prefixes, session
tokens, prompts, SDR query text, source code, private payloads, form values, full URLs, query
strings, fragments or referrers. Exclude waitlist interactions and key creation, reveal and copy
flows. Send no optional traffic on pre-launch or signup routes.

### Marketing foundation

The [controller](../../apps/marketing/src/lib/analytics/controller.ts) is not connected to the
router, UI or PostHog. It takes an explicit public-launch switch (off by default), a function
that reads the current completed navigation and an injected sender. No SDK, storage or network
access is needed to use it with a test sender.

- Call `track` with only `name` and `page`. The [event validator](../../apps/marketing/src/lib/analytics/events.ts)
  checks the page against the router pathname (`/`, `/capabilities` or `/access`). Supply a
  local navigation sequence number, never a URL. Advance it once per completed page navigation,
  not for query or fragment changes. Repeated views of that navigation are dropped.
- The app must only call `marketing_docs_clicked` for a real documentation handoff. The current
  “Explore Docs” link to `/capabilities` is internal navigation. Never derive events from
  generic DOM clicks, waitlist interactions or sign-in links.
- The [consent gate](../../apps/marketing/src/lib/analytics/consent.ts) takes a choice through
  `setConsent`. A grant requires a future `expiresAt` in Unix milliseconds. The controller
  creates `session_id` on the first eligible action and supplies `source`, `schema_version`
  and `occurred_at` (UTC ISO timestamp). Withdrawal, expiry and `dispose()` clear the session
  and abort pending sends. The controller remains disconnected from the marketing routes.
- The isolated [preference store](../../apps/marketing/src/lib/analytics/preferences.ts) saves
  only `state`, `policyVersion` and `expiresAt` under `sdr.marketing.analytics.consent.v1` in
  `localStorage`. Grants, refusals and withdrawals expire after 90 days. Bump the policy version
  for material changes. Reject older or malformed records and out-of-range expiries. When
  restoring a grant, test writability with a transient empty probe rather than rewriting the grant.
- A failed save returns `unavailable`, attempts to clear any old grant and keeps the current
  store off until a successful choice. If a browser blocks both writing and removing a prior
  grant, a durable withdrawal is impossible until the visitor retries or clears site data.
  The isolated [controls](../../apps/marketing/src/components/AnalyticsConsent.tsx) report this
  failure. At launch, connect all changes (including expiry and withdrawals in another tab)
  to the controller across routes, and verify cancellation before enabling a sender.
- A sender must honor the supplied `AbortSignal` and check it after asynchronous initialization.
  Each send has a five-second deadline. A skipped, cancelled or failed action is never retried
  or queued. Cancellation cannot recall an event a receiver already accepted.

## Consent and identity

- **Default off:** require an explicit, purpose-specific choice on each participating app.
  Unknown, refused or expired consent means no provider initialization, requests, identifiers
  for analytics or queued events. Signing in or joining the waitlist grants no permission.
- **Marketing:** use a random in-memory session identifier limited to that site visit. Do not
  join it to an account or carry it through an auth redirect.
- **Dashboard:** use an opaque, analytics-only identifier issued server-side for the verified
  account. Treat it as personal data. Restrict the mapping to rights handling and delivery.
  Clear client state on sign-out or account change and recheck consent before sending.
- **Withdrawal:** offer a persistent way to change the choice. Stop new collection, cancel
  pending sends, clear optional local state and stop server forwarding. Explain separately how
  to request deletion of prior records. Never replay activity from before consent.

## Flags and experiments

Use flags for reversible presentation changes, such as the order of quick-connect instructions.
Ship a working default. Missing permission, unknown flags, timeouts or provider failure must
return that default without delaying the core flow. Never vary authorization, quota enforcement,
key scopes, consent controls or security behavior by flag.

Before enrollment, record the owner, eligible audience, assignment unit, variants, primary
metric, guardrail, end date and rollback action. For example, compare setup selection rates
among exposed, opted-in accounts and monitor setup errors. Count exposure on display, not on
flag lookup. Retire the flag and its event codes when the decision is made.

## Retention, access and deletion

These are **review targets**, not configured lifetimes. Confirm that each destination can
enforce expiry before enabling it.

| Data | Proposed limit | Access |
| --- | --- | --- |
| Pseudonymous PostHog events and exposures | 90 days from occurrence | Designated product analysts |
| Non-identifying growth aggregates | 24 months from reporting period end | Product reporting; suppress small groups |
| Operational diagnostics | 30 days from collection | Operations |
| Security audit records | 12 months from collection, subject to reviewed exceptions | Authorized security responders |

Define separate expiry for account data, activity markers, consent evidence, identifier mappings
and backups before use. Keep only the minimum state needed for each reporting window. Do not
retain request history to compute retention. Separate production and test projects.

For an access or deletion request, verify the requester, locate applicable identifiers, and
track completion across SDR, PostHog, exports and backups. Resolve the dashboard mapping before
removing it. Retry failed deletions and prevent restored backups from reintroducing erased data.
Explain the limits of locating expired marketing sessions without creating a new identity link.

## Activation and future expansion

1. **Before collection:** publish the notice and controls, review PostHog Cloud
   EU processing and any proxy, and verify network metadata (including IP address and user
   agent), access, retention, transfers and deletion. A region selection alone is insufficient.
2. **Before rollout:** use synthetic sessions to verify no analytics traffic before consent, after
   withdrawal or on excluded routes. Inspect allowed payloads, check account switching,
   duplicate navigation and provider failure, and reconcile sample counts with known inputs.
   Keep a switch to disable collection independently of product releases.
3. **When reporting outgrows the current tools:** document the unmet report or measured cost
   and latency. Propose a warehouse in a separate ADR with an owner, budget, permitted datasets
   and deletion process. Start with versioned aggregates, compare totals for complete windows
   against the original source and stop the export on discrepancies. Do not backfill excluded
   events, extend retention or introduce cross-app identities for future convenience.
