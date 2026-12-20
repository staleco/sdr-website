# Working on SDR Website frontend and UI

Use alongside [Coding standards](CODING_STANDARDS.md) and
[API & data conventions](API_AND_DATA_CONVENTIONS.md) whenever building or updating pages, routes,
components, or styles in `apps/marketing`, `apps/accounts`, `apps/dashboard`, `apps/admin`,
`packages/style`, or `packages/components`.

## Workspace boundaries

- **`apps/marketing`:** Public, static, SEO-friendly landing and product pages built with React,
  Vite, TanStack Router, and CSS Modules. Keep Clerk SDKs, account state, and BFF `/api/*` calls
  out of `apps/marketing`.
- **`apps/accounts`:** Dedicated static Clerk Auth SPA (`accounts.*`) hosting custom-styled
  Sign-In, Sign-Up, and allowlisted post-login redirects (`@clerk/clerk-react`, no BFF Worker).
- **`apps/dashboard`:** Authenticated user portal (`dashboard.*`: Overview, API Keys, Usage,
  Settings) built with React, Vite, TanStack Router, TanStack Query, Clerk (`@clerk/clerk-react`),
  and CSS Modules. Protect authenticated routes with Clerk auth guards.
- **`apps/admin`:** Isolated internal operations portal (`admin.*`) built on the same stack with
  admin-only routes and BFF guards. Never mount admin routes inside `apps/dashboard`.
- **`packages/style`:** Owns framework-agnostic SDR CSS custom-property tokens (colors,
  typography, spacing, radii, z-index), base styles, brand mark SVG, and pure DOM theme helpers.
  Keep React and domain logic out of `packages/style`.
- **`packages/components`:** Owns reusable React + CSS Module UI primitives (`BrandMark`,
  `Button`, `LinkButton`, `Card`, `Pill`, `ThemeToggle`, `useTheme`) shared by both apps. Keep
  domain-specific account logic out of `packages/components`.

## TanStack Router conventions

- Use Vite file-based routing (`@tanstack/router-plugin`) and commit or regenerate the typed route
  tree (`routeTree.gen.ts`) deterministically—never hand-edit generated route trees.
- Validate URL search parameters (`validateSearch`) at the route boundary so filters, tabs, and
  redirect targets are strongly typed and safe.
- Pass Clerk auth state and the TanStack `QueryClient` through router context so `beforeLoad`
  guards enforce authentication and loaders can prefetch with `ensureQueryData`.
- Keep auth redirects strictly allowlisted to configured SDR origins (`VITE_DASHBOARD_URL`,
  optional `VITE_ADMIN_URL`) or same-origin relative paths; never redirect to arbitrary external
  URLs from untrusted query params.

## CSS Modules and SDR design tokens

- Style components with colocated `*.module.css` files referencing SDR CSS custom properties from
  `packages/style` (e.g., `var(--sdr-color-surface)`, `var(--sdr-space-4)`).
- Do not hardcode raw brand hex colors, magic z-index values, or one-off font stacks inside app
  stylesheets when a design token exists or should be added to `packages/style`.
- Keep CSS selectors flat and scoped to the module; avoid global element resets or leaking styles
  outside the `packages/style` base layer.

## Component ergonomics and accessibility

- Use semantic HTML (`<main>`, `<nav>`, `<button>`, `<label>`, `<table>`) and preserve keyboard
  navigation, visible focus rings, and accessible names for icon-only controls.
- Keep components focused on rendering and user intent; push data fetching/caching into TanStack
  Query hooks and request logic into `packages/api-client`.
- Handle loading, empty, and error states explicitly in every data-backed view. For one-time secret
  displays (newly created SDR API keys), include an accessible copy action and clear warning that
  the full key will not be shown again.
