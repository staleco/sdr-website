# 0004: Split Framework-Agnostic Style Foundations (`packages/style`) from React Primitives (`packages/components`)

- **Status:** Accepted
- **Date:** 2026-12-20

## Context

Phase 1 initially scaffolded a combined `packages/design-system` package holding both CSS custom
property tokens and React components. After syncing SDR's full Figma `Style` system (Obsidian Dark
and Archival Paper Light themes, Typography Trio, and locked `Reference Index Grid` brand mark
SVG), keeping pure CSS tokens/assets bundled inside a React package coupled framework-agnostic
styling to React peer dependencies and testing tooling.

## Decision

Split the former `packages/design-system` into two focused internal workspace packages with strict
one-way dependencies (with no temporary compatibility wrapper):

- **`packages/style` (`@staleco/sdr-style`):** Zero React dependency. Owns `tokens.css` (Obsidian
  Dark `:root` + Archival Paper Light `[data-theme="light"]`), `base.css`, the local
  `brand-mark.svg` asset, and pure DOM theme helpers (`SdrTheme`, `readInitialTheme`,
  `applyTheme`).
- **`packages/components` (`@staleco/sdr-components`):** Depends on `@staleco/sdr-style` and
  peer-depends on React. Owns shared React + CSS Module UI primitives (`BrandMark`, `Button`,
  `LinkButton`, `Card` with semantic bevel strips, `Pill`, `ThemeToggle`) and the `useTheme` hook.

Neither package may depend on Clerk, `packages/api-client`, or `apps/*`.

## Alternatives Considered

- **Keep a single `packages/design-system` package:** One fewer workspace, but couples pure CSS
  tokens, brand assets, and DOM theme helpers to React and jsdom/Testing Library devDependencies.
- **Keep a temporary re-export wrapper for `@staleco/sdr-design-system`:** Unnecessary indirection
  because all consumers live inside this unreleased monorepo and were updated atomically.

## Consequences

### Positive

- Clear separation between visual foundations (`@staleco/sdr-style`) and React UI primitives
  (`@staleco/sdr-components`).
- `@staleco/sdr-style` can be consumed directly by any future static page, email template, or
  non-React surface without pulling in React.
- Enforces clean dependency direction: `apps/*` → `packages/components` → `packages/style`.

### Trade-offs & Risks

- Apps import stylesheets from `@staleco/sdr-style/*` and UI components from
  `@staleco/sdr-components` (two workspace dependencies instead of one).
- Renaming `--sdr-*` CSS custom properties in `packages/style` still requires checking all
  consumers in `packages/components` and `apps/*`.

## References

- [Design System](../architecture/design-system.md)
- [Architecture](../architecture/overview.md)
- [Compatibility](../../../.codex/engineering/COMPATIBILITY.md)
