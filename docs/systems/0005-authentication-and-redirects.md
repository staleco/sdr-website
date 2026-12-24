# SDR-0005: Return to an allowed destination after authentication

- **Status:** Implemented
- **Last reviewed:** 2026-12-23
- **Decision:** [ADR-0007: Separate Accounts, Dashboard and Admin](../decisions/0007-split-accounts-dashboard-and-admin-apps.md)

## Problem and workload

A signed-out visitor opens a protected page, signs in on Accounts and needs to resume
on the right application. The return address is browser input, even if a trusted app
usually builds it. Each transition validates one destination against one Dashboard
origin and optionally one Admin origin. URL parsing dominates local work. There is no
application-specific length cap or measured peak rate for incoming return URLs.

## Constraints and assumptions

Accounts is a static Clerk SPA. In deployed builds, its [URL parser](../../apps/accounts/src/lib/redirect.ts)
requires HTTPS, no embedded credentials, a dotted hostname with an alphabetic suffix,
and no `.localhost` suffix. A valid Dashboard base is mandatory. Local defaults apply
only in development. Marketing, privacy and terms links do not extend the return list.

## Design and execution flow

1. [Dashboard](../../apps/dashboard/src/lib/accounts-url.ts) builds a return from its
   current origin and pathname. It drops the query and retains only `keys` or `usage`
   fragments. [Admin](../../apps/admin/src/lib/accounts-url.ts) limits supplied paths
   to `/waitlist` or `/`. Both encode the target as `redirect_url` on `/sign-in`.
2. The [Accounts root](../../apps/accounts/src/routes/__root.tsx) accepts a string,
   not an array of duplicate parameters. A single-leading-slash path is appended to the
   Dashboard base. A backslash or `//` prefix selects the fallback. An absolute URL
   must match a configured origin exactly, including scheme and effective port.
3. [Sign-in](../../apps/accounts/src/routes/sign-in.tsx) and
   [sign-up](../../apps/accounts/src/routes/sign-up.tsx) use the validated destination
   for both the current flow and the alternative. The [provider](../../apps/accounts/src/main.tsx)
   receives the same allowed origins and Dashboard fallback. An allowed absolute
   target may retain its path, query and fragment.
4. The destination still [authenticates the session](0001-api-client-and-bff-flow.md).
   A return to Admin confers no role. Signed-out [account management](../../apps/accounts/src/routes/manage.tsx)
   offers a separate sign-in link back to Dashboard Settings.

## Data structures, algorithms, and alternatives

Let `u` be the total length of the candidate and configured URLs in characters.
Assume linear parsing and serialization for ordinary HTTP URLs and a fixed deployment
configuration. Compare local work for a return; exclude the hosted sign-in process.

| Approach | Operation | Time | Extra space | Assumptions |
| --- | --- | --- | --- | --- |
| Parsed origin array (chosen) | Resolve a return | O(u) under the parsing assumption | O(u) | At most two origin comparisons and transient URL objects. |
| Fixed destination table | Resolve a return | O(1) worst case | O(1) | Bounded route codes map to prebuilt URLs; arbitrary deep links are lost. |

The small origin list preserves deep links without maintaining a second route registry.
It trusts every path on each allowed origin. A route table would be preferable if
only a few exact paths were safe to resume.

## Failure modes

| Detection | Caller sees | Recovery |
| --- | --- | --- |
| Missing, duplicate, malformed or foreign target | Dashboard fallback | Open the intended route from the authenticated app. |
| Missing publishable key or invalid deployed Dashboard base | Sign-in unavailable | Correct deployment configuration; there is no deployed localhost fallback. |
| Clerk fails to load | Retry link | Reload Accounts. If the destination rejects the session, follow its sign-in or access error. |

## Evidence and validation

- **Correctness:** [Redirect tests](../../apps/accounts/src/lib/redirect.test.ts)
  exercise credentials, ports, confusing hostnames and deployment defaults.
  [Route tests](../../apps/accounts/src/routes/auth.test.tsx) check forced destinations,
  duplicate parameters and Settings returns. [Admin tests](../../apps/admin/src/lib/accounts-url.test.ts)
  cover outbound paths. These do not establish live cookie handoff.
- **Performance:** The parsing model is an estimate. Replay short, long and rejected
  destinations in the same browser build, comparing resolution time and allocations
  with a fixed route table. Exclude sign-in network time.
- **Revisit when:** A configured origin hosts untrusted paths or a shared identity
  service changes who validates return destinations.

## Related records

- [Dashboard session isolation](0006-dashboard-session-isolation.md) and [account management](0010-account-management.md)
- [ADR-0015: Proposed shared authentication](../decisions/0015-shared-authentication.md) and [readiness checks](../setup/shared-auth-readiness.md)

[System index](README.md#system-index)
