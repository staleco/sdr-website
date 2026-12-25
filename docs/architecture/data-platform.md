# SDR Data Platform and Policy

**Architecture:** [ADR-0008](../decisions/0008-posthog-analytics-and-data-policy.md), amended by
[ADR-0009](../decisions/0009-waitlist-analytics.md) for waitlist analytics.
Public marketing collection requires both [build configuration](../setup/deployment.md#waitlist-analytics)
and a current visitor opt-in. The [public policy](../legal/waitlist/privacy-policy.md) is distinct
from this engineering guide.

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
| Do visitors try to join? | Visits with a waitlist CTA click after a view / visits with a view | Opted-in marketing visits; direct form use can bypass the CTA |
| Do visitors join? | Count confirmed members in D1 | Exclude pending requests. Email confirmation can happen in another visit. |
| Do visitors find the docs? | Visits with a docs handoff after a view / visits with a view | Requires a real documentation link; internal navigation does not qualify |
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
| `apps/marketing` | Send approved public interactions to PostHog after opt-in, including during the waitlist. Keep the site static and free of Clerk and BFF dependencies. |
| `apps/email` | Store [requests and members](overview.md#waitlist-intake), waitlist mail state and private link digests in D1 without visit IDs or attribution. Never forward form data or database results to PostHog. |
| `apps/dashboard` | Send approved interactions through `packages/api-client` to the same-origin dashboard BFF. The BFF verifies the session, active status, consent and schema before forwarding. |
| `apps/accounts`, `apps/admin` | Keep sign-in, signup, callbacks, redirects and administrative workflows outside PostHog. |
| SDR backend | Enforce quotas and produce usage counters and approved activity aggregates. Keep request content out of reporting. |
| Operations | Keep restricted security and reliability logs separate from growth reporting. |

Dashboard implements `POST /api/analytics` in [the BFF reference](bff-api.md#api-keys-and-usage-telemetry-sdr_api-required)
with opt-in browser controls (`sdr.dashboard.analytics.consent.v1`, off by default behind
`VITE_DASHBOARD_ANALYTICS="true"`), HMAC-SHA256 opaque subject IDs (`ANALYTICS_ID_SECRET`),
and strict allowlisting for `quick_connect_viewed`, `quick_connect_selected`, and reviewed
`experiment_exposed` events. Live activation remains gated on policy review and provider
verification. Never forward browser headers, cookies, user-supplied identity
or whole API responses to PostHog. Shared UI components expose interactions; the app decides
which events qualify. Shared styles and components do not initialize analytics.

## Initial event contract

Marketing events use `schema_version: 3`, `source: marketing`, a page category, an occurrence
time and a [visit identifier](#consent-and-identity). Dashboard events use `schema_version: 1`,
`source: dashboard`, an occurrence time, and an HMAC-derived opaque account ID (`sdr_dash_<hex>`).
Only marketing can emit `marketing_*`, only the dashboard can emit `quick_connect_*`, and
experiments must match their approved source. The table lists the only event-specific fields.
Use enumerated values from app state, never raw URLs, DOM text or callback payloads.

| Event | Trigger and purpose | Allowed fields |
| --- | --- | --- |
| `marketing_page_viewed` | Current eligible page on opt-in and each completed page change | Reviewed campaign codes, referring domain and coarse device/browser/OS categories below |
| `marketing_navigation_clicked` | Selected internal links | `target`: `home`, `developers`, `agents`, `capabilities` |
| `waitlist_cta_clicked` | Link to the waitlist form | `placement`: `hero`, `navigation` |
| `waitlist_registration_failed` | Invalid input or failed signup request, including rate limits and Turnstile failures | `reason`: `invalid`, `unavailable` |
| `waitlist_registration_completed` | Only `joined` from [email confirmation](overview.md#waitlist-email-verification) with current consent in the confirming browser | None |
| `marketing_docs_clicked` | Reserved for an actual documentation handoff | None |
| `quick_connect_viewed` | First display of the setup options per dashboard visit, to measure reach | None |
| `quick_connect_selected` | Developer chooses a setup method, to measure intent | `method`: `cli`, `mcp` |
| `experiment_exposed` | First actual display of an assigned variant per experiment and subject, to measure exposure | Reviewed `experiment` and `variant` codes from the experiment registry |

Validate the event, source and exact field set before sending. Drop unknown names, versions,
fields and values. Document changes before rollout; increment the version when a trigger or
meaning changes and segment reports by version. Inspect the final outgoing payload for fields
added by the provider. Disable automatic page views, autocapture, replay and exception capture.

**Never include** email addresses, raw Clerk IDs, credentials, API keys, key names or prefixes, session
tokens, prompts, SDR query text, source code, private payloads, form values, full URLs, query
strings, fragments, raw referrers or IP addresses in event fields. Exclude account signup,
authentication, key creation, reveal and copy flows. No form values, free-text errors, existing
membership status or generic click listeners.

### Marketing foundation

The [marketing provider](../../apps/marketing/src/components/MarketingAnalytics.tsx) owns one
[visit](../../apps/marketing/src/lib/analytics/visit.ts) per mounted app. Without valid build
configuration it renders only the site. Otherwise it shows a banner on eligible pages for
undecided visitors and keeps preferences available on `/cookies`, linked from the footer.
Legal routes can change consent but never emit events.
The [unsubscribe page](overview.md#waitlist-receipts-and-removal) runs outside the analytics
provider, even with consent. Never track email opens, delivery, unsubscribe links, tokens,
digests or removals. Signup acknowledgements and repeated confirmations never count as completions.

- The [validator](../../apps/marketing/src/lib/analytics/events.ts) checks the exact action
  shape and matches `page` to `/` (`home`), `/capabilities` or `/access` for public actions.
  `/verify` (`verify`) allows only the completion event, without a prompt, page view, navigation
  tracking or discovery properties. A new browser visit has no link to the signup visit.
  The local navigation
  sequence advances only on completed pathname changes. Query and fragment changes do not count
  as new views. “Explore Docs” goes to `/capabilities` and counts only as navigation.
- [Discovery properties](../../apps/marketing/src/lib/analytics/discovery.ts) use only the current
  page's query at capture time. Allow a single reviewed value each for `utm_source`, `utm_medium`,
  `utm_campaign`, `utm_content` and `utm_term`. Drop unrecognized codes, repeated keys and queries
  over 2,048 characters. Reduce the document referrer to a known HTTPS domain or omit it.
  Classify `device_category`, `browser_family` and `os_family` locally without versions.
  Do not persist attribution. Measure campaign outcomes within the same opted-in visit.
- The [consent gate](../../apps/marketing/src/lib/analytics/consent.ts) takes a choice through
  `setConsent`. A grant requires a future `expiresAt` in Unix milliseconds. The controller
  creates `session_id` on the first eligible action and supplies `source`, `schema_version`
  and `occurred_at` (UTC ISO timestamp). Withdrawal, expiry and `dispose()` clear the session
  and abort pending sends, including on page hide. Recheck storage before each event.
- The [preference store](../../apps/marketing/src/lib/analytics/preferences.ts) saves
  only `state`, `policyVersion` and `expiresAt` under `sdr.marketing.analytics.consent.v1` in
  `localStorage`. Grants, refusals and withdrawals expire after 90 days. Policy version 2 rejects
  grants for the old purpose. Bump the policy version
  for material changes. Reject older or malformed records and out-of-range expiries. When
  restoring a grant, test writability with a transient empty probe rather than rewriting the grant.
- A failed save returns `unavailable`, attempts to clear any old grant and keeps the current
  store off until a successful choice. If a browser blocks both writing and removing a prior
  grant, a durable withdrawal is impossible until the visitor retries or clears site data.
  The [controls](../../apps/marketing/src/components/AnalyticsConsent.tsx) report this failure
  and synchronize changes on storage events, focus and browser restore.
- The [PostHog adapter](../../apps/marketing/src/lib/analytics/posthog.ts) uses direct capture,
  mapping the random `session_id` to `distinct_id` and `occurred_at` to `timestamp`. It sets
  `$process_person_profile: false`, `$geoip_disable: true` and `$ip: null`. Omit browser credentials
  and referrer, reject redirects and pass the controller's `AbortSignal`. The provider still
  receives network metadata. Verify stored properties and project settings before activation.
  Each send has a five-second deadline. A skipped, cancelled or failed action is never retried
  or queued. Cancellation cannot recall an event a receiver already accepted.

Turnstile protects signup independently of analytics consent. Map challenge failures to
`unavailable`. Never send challenge tokens, widget callbacks, Siteverify payloads or provider
error codes to PostHog. A successful check alone does not count as registration.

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
   Marketing builds emit `_headers` from `VITE_WAITLIST_ANALYTICS` and `VITE_POSTHOG_REGION`
   so `connect-src` allows the matching ingest host only when collection is enabled.
2. **Before rollout:** use synthetic sessions to verify no analytics traffic before consent, after
   withdrawal or on excluded routes. Inspect allowed payloads, check account switching,
   duplicate navigation and provider failure, and reconcile sample counts with known inputs.
   Keep a switch to disable collection independently of product releases.
3. **When reporting outgrows the current tools:** document the unmet report or measured cost
   and latency. Propose a warehouse in a separate ADR with an owner, budget, permitted datasets
   and deletion process. Start with versioned aggregates, compare totals for complete windows
   against the original source and stop the export on discrepancies. Do not backfill excluded
   events, extend retention or introduce cross-app identities for future convenience.
