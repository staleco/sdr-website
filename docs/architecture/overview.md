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
- **`apps/accounts`:** Dedicated static Clerk Auth SPA (`accounts.<domain>`) hosting custom-styled
  Sign-In, Sign-Up, and allowlisted post-login redirects. Uses `@clerk/clerk-react` with zero BFF
  Worker or `SDR_API` dependencies.
- **`apps/dashboard`:** Authenticated React + Vite + TanStack Router + TanStack Query + Clerk SPA
  (`dashboard.<domain>`) bundled with a thin Web-standard Hono BFF Worker (`/api/*`) via
  `@cloudflare/vite-plugin`. Overview verifies the signed-in identity through `/api/me`.
  Dedicated API Keys, Usage, and Settings routes are [planned](../roadmap.md).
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

## BFF & Cloudflare Service Binding design

1. Browser requests in `apps/dashboard` and `apps/admin` call same-origin `/api/*` via
   `packages/api-client` (no cross-origin CORS or browser-held admin credentials).
2. Both Hono BFF Workers run strictly on Web-standard APIs (no Node-only runtime imports or
   filesystem I/O) and verify Clerk sessions server-side via `@clerk/backend`.
3. Missing or invalid Clerk sessions fail closed with `401`. In `apps/admin`, authenticated users
   lacking verified server-side admin privilege additionally fail closed with `403`.
4. Once connected to the `SDR` Worker, authenticated account, API-key, telemetry, and admin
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
