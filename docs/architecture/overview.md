# SDR Website Architecture

## Overview

SDR Website (`@staleco/sdr-web`) is a `pnpm` + Turborepo monorepo built with TypeScript, React,
Vite, TanStack Router, TanStack Query, CSS Modules, Clerk, Biome, and Cloudflare Workers.

The core SDR API is authenticated (every caller requires an SDR account and API key). SDR Website
handles public discovery (`apps/marketing`) and account/key management (`apps/accounts`), while
the SDR dataset, `/api/v1/*` API, MCP server, and Go CLI remain in the `SDR` repository.

## Workspace boundaries

- **`apps/marketing`:** Public static React + Vite + TanStack Router SPA deployed on Cloudflare
  Workers Static Assets. It has zero Clerk SDK or BFF dependencies.
- **`apps/accounts`:** Authenticated React + Vite + TanStack Router + TanStack Query + Clerk SPA
  bundled with a thin Web-standard Hono BFF Worker (`/api/*`) via `@cloudflare/vite-plugin`.
- **`packages/style`:** Framework-agnostic SDR CSS custom-property tokens (`--sdr-*`), base
  styles, locked brand mark SVG, and pure DOM theme helpers. Zero React, Clerk, or API dependencies.
- **`packages/components`:** Shared React + CSS Module UI primitives (`BrandMark`, `Button`,
  `LinkButton`, `Card`, `Pill`, `ThemeToggle`, `useTheme`) built on `packages/style`. Independent
  of Clerk and `packages/api-client`.
- **`packages/api-client`:** Shared DTOs, `ApiError`, and `createApiClient()` targeting
  same-origin `/api/*` endpoints.

## BFF & Cloudflare Service Binding design

1. Browser requests in `apps/accounts` call same-origin `/api/*` via `packages/api-client` (no
   cross-origin CORS or browser-held admin credentials).
2. The `apps/accounts` Hono BFF Worker runs strictly on Web-standard APIs (no Node-only runtime
   imports or filesystem I/O) and verifies Clerk sessions server-side via `@clerk/backend`.
3. Missing or invalid Clerk sessions fail closed with `401`.
4. Once connected to the `SDR` Worker, authenticated account, API-key, and telemetry operations
   are forwarded from the BFF to `env.SDR_API.fetch(...)` over a private Cloudflare Service
   Binding.

## Architecture Decision Records

Durable rationale, alternatives considered, and trade-offs for these choices are recorded in
[`docs/decisions/`](../decisions/README.md).
