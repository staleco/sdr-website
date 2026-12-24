# SDR-0010: Manage identity and revoke other sessions

- **Status:** Implemented
- **Last reviewed:** 2026-12-23
- **Decision:** [ADR-0007: Separate Accounts, Dashboard and Admin](../decisions/0007-split-accounts-dashboard-and-admin-apps.md)

## Problem and workload

A signed-in person opens Settings to change an identity detail or sign another device
out. Each confirmation must apply to the selected Clerk resource and show the actual
outcome. Session review illustrates the cost: read a list, confirm one revocation,
then reload it because other devices may have signed in or out. Clerk calls dominate
the interaction. Production session counts and latency are unknown.

## Constraints and assumptions

[Dashboard Settings](../../apps/dashboard/src/settings/Settings.tsx) owns workspace
presentation and a device list. [Accounts `/manage`](../../apps/accounts/src/routes/manage.tsx)
owns identity editing. It waits for a loaded session and matching user, accepts known
views and builds the return to `/settings` from [validated configuration](../../apps/accounts/src/manage/account.ts).
Workspace access, limits and deletion need an SDR contract. The disabled deletion
control never deletes a Clerk user.

## Design and execution flow

1. Dashboard links to an Accounts view with the current theme preference. The editor
   remounts when session, user or initial view changes. The [panel action](../../apps/accounts/src/manage/Panel.tsx)
   blocks duplicate submissions while pending and wraps the operation in Clerk
   reverification. Each action checks the resource it needs:

   | Resource | Check and result |
   | --- | --- |
   | [Profile](../../apps/accounts/src/manage/Profile.tsx) | Preview a nonempty JPEG or PNG up to 10 MiB. Upload only on Save and release the object URL on change or unmount. |
   | [Email](../../apps/accounts/src/manage/Emails.tsx) | A verified address and separate confirmation are required to switch primary. Removal requires a different verified primary and no linked accounts on the target. |
   | [Provider](../../apps/accounts/src/manage/Providers.tsx) | A callback selects GitHub or Google. Only a verified connection shows initial success. Disconnect requires another verified supported provider or a password with verified primary email. |
   | [Password and authenticator](../../apps/accounts/src/manage/Security.tsx) | Check password agreement and clear fields on success. Verify the authenticator code before showing any returned backup codes. |

2. For devices, [Accounts](../../apps/accounts/src/manage/Sessions.tsx) and
   [Dashboard](../../apps/dashboard/src/settings/Security.tsx) filter `getSessions()`
   to active resources. [Shared rows](../../packages/components/src/display/SessionRows.tsx)
   identify the current session by ID and offer revocation only for other devices.
3. After confirmation, recheck active status, revoke the selected resource and read
   the list again. Accounts accepts only the latest read and derives remaining counts
   from its result. Dashboard refetches the session-specific device query, not the
   workspace or identity. Cancel returns focus to the trigger; success focuses Security.
4. [Editor navigation](../../apps/accounts/src/manage/Manage.tsx) replaces the previous
   screen. `pagehide` synchronously resets to Profile, dropping sensitive form,
   enrollment and recovery views before a possible browser history restore.

## Data structures, algorithms, and alternatives

Let `n` be sessions returned after a change and `m` the previous active count.
Compare refreshing the displayed list after a successful revoke. Assume bounded row
fields. Space excludes the input and the displayed output, and counts only local
bookkeeping beyond those lists.

| Approach | Operation | Time | Extra space | Assumptions |
| --- | --- | --- | --- | --- |
| Read again and filter active sessions (chosen) | Refresh devices | O(n) worst case plus one read | O(1) | The new response supplies the current list. |
| Filter the previous list by revoked ID | Refresh devices | O(m) worst case, no read | O(1) | Accurate only if no other session changed. |

An extra read can reveal concurrent changes that subtracting one would miss. It
can also fail independently of the revoke. Dashboard disables automatic device-query
retries and sets `gcTime: 0`; Accounts uses a request counter to ignore late responses.

## Failure modes

| Detection | Caller sees | Recovery |
| --- | --- | --- |
| Unverified provider or no remaining supported sign-in method | No connection success or disconnect blocked | Finish authorization or add a verified alternative. |
| Incorrect or expired email code | Verification error | Use the newest code. A successful resend clears digits; resend returns after 30 seconds or a verification attempt. |
| Revocation rejected or cancelled during reverification | Generic failure and confirmation available again | Review the device and retry or cancel. |
| List reload fails | Sessions unavailable, not an empty list | Retry the read before attempting another revocation. |

## Evidence and validation

- **Correctness:** [Accounts tests](../../apps/accounts/src/manage/Manage.test.tsx)
  cover verification, provider feedback, preview cleanup, credential cleanup and
  refreshed counts. [Dashboard tests](../../apps/dashboard/src/DashboardApp.test.tsx)
  cover cancellation, focus and targeted refresh. Clerk resources are mocked;
  live OAuth returns and reverification require separate validation.
- **Performance:** The bounds are derived. Replay revocations with synthetic sessions,
  a delayed list read and a concurrent sign-in. Compare time to a correct count and
  stale rows against local removal.
- **Revisit when:** Session lists become paginated, reload cost impedes confirmation,
  or ownership moves to the proposed shared identity service.

## Related records

- [Settings boundaries](../architecture/overview.md#settings-and-identity-management), [sign-in returns](0005-authentication-and-redirects.md), and [session isolation](0006-dashboard-session-isolation.md)
- [Theme handoff](0011-theme-synchronization.md) and [proposed shared authentication](../decisions/0015-shared-authentication.md)

[System index](README.md#system-index)
