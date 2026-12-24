# 0015: Use Stale Co. Auth for sign-in and identity management

- **Status:** Proposed
- **Date:** 2026-12-23

## Context

[ADR-0007](0007-split-accounts-dashboard-and-admin-apps.md) gives SDR its own Clerk UI
in `apps/accounts`. Its default destination is Dashboard. Someone arriving from another
Stale Co. product may have a valid identity but no SDR account. Sending every user to SDR
would make one product responsible for another's sign-in and recovery experience.

The separate `staleco/auth` project proposes one identity across products. Its v1 web
contract uses named destinations rather than the `redirect_url` accepted by Accounts.
Changing the hostname alone would break deep links and would not establish which sessions
SDR can trust.

## Decision

Propose the following division of responsibility for web clients:

- **Stale Co. Auth** owns the custom sign-in, registration, recovery and identity management
  UI backed by Clerk. It resolves named returns against an environment-specific registry.
  Without an eligible return, the user stays in Auth.
- **SDR Website** builds links from the documented contract, without importing the private
  Auth application. Dashboard keeps product settings and links out for identity changes.
  Dashboard and Admin remain separate clients with their own same-origin BFFs. Each BFF
  verifies Clerk sessions independently on every protected request.
- **SDR** owns explicit enrollment, membership, account status, roles, billing and product
  data. A verified identity alone grants none of these. Admin additionally requires
  hostname-wide Cloudflare Access and server-side privilege checks. Only the Admin BFF
  calls the private waitlist administration binding.
- **Marketing and Email** keep public waitlist operations independent of Clerk, Auth and
  the SDR API. Marketing may link to sign-in. Confirming an address neither provisions an
  account nor establishes an identity association.

Keep the Accounts provisions of ADR-0007 in force during evaluation. Revisit their status
only after [migration acceptance](../setup/shared-auth-readiness.md#production-and-retirement).
This proposal does not select domains, change the BFF contract or authorize a cutover.

## Alternatives Considered

- **Keep separate product sign-ins indefinitely.** Each product could release independently,
  but users would have multiple places to manage credentials, devices and recovery.
- **Point all products at SDR Accounts.** This reuses working UI but retains SDR-specific
  defaults, policies and deployment dependencies for unrelated products.
- **Pass an identity or permission with the return URL.** A navigation target can be
  forged or replayed. Each product needs current, server-verified identity and permissions.

## Consequences

### Positive

- A returning user can manage one identity without being enrolled in every product.
- Named paths keep private query strings and fragments out of cross-product returns.
  Admin remains independently protected even when its destination is known.

### Trade-offs & Risks

- Shared sign-in creates a common availability and session-isolation dependency. Auth and
  SDR must coordinate registry changes, provider configuration, verification and rollback.
- Changing Clerk instances can change subject IDs. Existing associations and administrative
  grants require explicit reconciliation. Matching by email is unsafe.
- Existing bookmarks and open clients can outlive a deployment. Removing Accounts depends
  on evidence that those clients have a safe recovery path.

## References

- [SDR integration contract review and acceptance checks](../setup/shared-auth-readiness.md)
- [Current Settings and identity management](../architecture/overview.md#settings-and-identity-management)
- [Current BFF API](../architecture/bff-api.md)
- [Public waitlist and administration](0013-public-waitlist-administration.md)
