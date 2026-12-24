# Architecture Decision Records (ADRs)

This directory records the durable architectural decisions made for **SDR Website**
(`@staleco/sdr-web`).

## Index

| ID                                                                | Decision                                                                               | Status   | Date       |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------------------- | -------- | ---------- |
| [0001](0001-monorepo-and-workspace-boundaries.md)                 | Adopt `pnpm` + Turborepo monorepo separating marketing and accounts apps               | Accepted | 2026-12-20 |
| [0002](0002-thin-bff-worker-and-service-binding.md)               | Use a thin Web-standard Hono BFF Worker with Clerk and Cloudflare Service Bindings     | Accepted | 2026-12-20 |
| [0003](0003-frontend-stack-tanstack-biome.md)                     | Standardize both apps on React, Vite, TanStack Router, CSS Modules, and Biome          | Accepted | 2026-12-20 |
| [0004](0004-split-style-and-components-packages.md)               | Split framework-agnostic style foundations (`packages/style`) from React primitives    | Accepted | 2026-12-20 |
| [0005](0005-cloudflare-workers-static-assets-deployment.md)       | Deploy both apps on Cloudflare Workers Static Assets                                   | Accepted | 2026-12-20 |
| [0006](0006-accounts-dashboard-scope-and-modules.md)              | Define `apps/dashboard` scope, modules, and BFF data boundaries                        | Proposed | 2026-12-20 |
| [0007](0007-split-accounts-dashboard-and-admin-apps.md)           | Split auth (`apps/accounts`), user portal (`apps/dashboard`), and `apps/admin`         | Superseded in part by 0013 | 2026-12-20 |
| [0008](0008-posthog-analytics-and-data-policy.md)                 | Use PostHog for opt-in product analytics and experiments                               | Superseded in part by 0009 | 2026-12-21 |
| [0009](0009-waitlist-analytics.md)                                | Allow opt-in marketing analytics during the waitlist                                   | Accepted | 2026-12-21 |
| [0010](0010-waitlist-intake.md)                                   | Store waitlist registrations in a dedicated website Worker                             | Superseded in part by 0011 | 2026-12-21 |
| [0011](0011-waitlist-email-and-retention.md)                      | Queue waitlist receipts and remove registrations by private link                        | Superseded in part by 0012 | 2026-12-21 |
| [0012](0012-waitlist-email-verification.md)                      | Require email confirmation before joining the waitlist                                 | Superseded in part by 0013 | 2026-12-22 |
| [0013](0013-public-waitlist-administration.md)                   | Keep public signup independent of optional admin invitations                            | Accepted | 2026-12-22 |
| [0014](0014-transactional-email.md)                              | Share transactional email delivery while isolating waitlist state                       | Accepted | 2026-12-22 |
| [0015](0015-shared-authentication.md)                           | Use Stale Co. Auth for sign-in and identity management                                  | Proposed | 2026-12-23 |

## Adding or superseding a decision

1. Copy [`0000-template.md`](0000-template.md) to `NNNN-short-kebab-title.md` using the next
   sequential four-digit number.
2. Document the context, decision, concrete alternatives considered, and trade-offs.
3. Add the new entry to the index table above and link related guides in [`docs/`](../README.md).
4. Never silently rewrite historical rationale; when reversing an accepted decision, write a new
   ADR and mark the earlier record `Superseded by NNNN`.
