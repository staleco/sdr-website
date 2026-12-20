# SDR Website Design System

Shared tokens and UI primitives live in [`packages/design-system`](../packages/design-system).

## Token conventions

- All CSS custom properties use the `--sdr-*` prefix in `packages/design-system/src/tokens.css`:
  - Colors: `--sdr-color-bg`, `--sdr-color-surface`, `--sdr-color-surface-elevated`,
    `--sdr-color-border`, `--sdr-color-text`, `--sdr-color-text-muted`, `--sdr-color-accent`,
    `--sdr-color-accent-hover`, `--sdr-color-accent-contrast`, `--sdr-color-danger`,
    `--sdr-color-success`
  - Typography: `--sdr-font-sans`, `--sdr-font-mono`, `--sdr-text-sm` through `--sdr-text-2xl`
  - Spacing: `--sdr-space-1` through `--sdr-space-12`
  - Radii & layering: `--sdr-radius-sm` through `--sdr-radius-lg`, `--sdr-z-base`, `--sdr-z-overlay`
- Apps import `@staleco/sdr-design-system/tokens.css` and `@staleco/sdr-design-system/base.css`
  once at their entrypoints (`src/main.tsx`) and consume tokens inside colocated `*.module.css`
  files.

## Sync status

Phase 1 ships with clean dark-mode baseline values. Replace palette values in
`packages/design-system/src/tokens.css` with the authoritative brand palette from the `SDR`
repository's `docs/design-system.md` during Phase 2.
