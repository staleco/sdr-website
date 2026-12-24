# SDR Website Design System

Shared tokens and brand assets live in [`packages/style`](../../packages/style), and shared React +
CSS Module UI primitives live in [`packages/components`](../../packages/components), synced to the
SDR Figma `SDR - Design System` page (`lkrXhGd7s2xpvh8q2GUkc3`, node `118:194`).
Marketing, Accounts, Dashboard and Admin use the same foundations. Organize reusable components by
function, even when only one app uses a particular variant.

## Color palette & themes

Import `@staleco/sdr-style/tokens.css` before `@staleco/sdr-style/base.css` once per app.
[`tokens.css`](../../packages/style/src/tokens.css) collects the 246 Figma variables and web
layout tokens. Set `data-theme` on `html` through `applyTheme` or `useTheme`.

- **Locked brand fills:**
  - Celadon Mint (Primary / Data Structures): `--sdr-mint` (`#8CD4B0`)
  - Pink Mist (Algorithms / Notes Mode): `--sdr-pink` (`#E3A0C3`)
  - Harvest Gold (Systems Architecture / Cautions): `--sdr-gold` (`#CC953E`)
- **Obsidian Dark (`:root`, default):**
  - Canvas `#181818`, Surface `#242424`, Border `#414141`, Primary Ink `#ECECEC`, Secondary/Meta `#B8B8B8`
- **Archival Paper Light (`[data-theme="light"]`):**
  - Canvas `#F4F2ED`, Paper Surface `#ECEAE4`, Elevated Card `#FFFFFF`, Border `#D5D2CA`, Inks
    `#181818` / `#414141` / `#6B6B6B`
  - Accessible deep inks on paper: Deep Mint `#1F6B4B`, Deep Rose `#8F3A67`, Deep Ochre `#8A5C14`

### Choosing a token

- Use `--sdr-color-*` for existing text, canvas, border and accent roles. The raw brand and
  neutral palette remains available under its original names.
- For additional Figma `semantic/` roles, replace the prefix with `--sdr-` and slashes with
  hyphens. For example, `semantic/bg/input` is `--sdr-bg-input`. The existing `--sdr-color-auth-input`
  and `--sdr-color-auth-card` names alias shared surfaces. `--sdr-ink-primary` is paper on dark,
  while `--sdr-color-text` is silver. Keep the two roles distinct.
- [`semantic.css`](../../packages/style/src/semantic.css) also defines the named spacing scale,
  radii, elevation and blur. Use the existing numbered `--sdr-space-*` scale for intermediate sizes.
- Set `data-sdr-artwork` on an illustration container to opt into the pigments, gradient masks
  and grain parameters in [`artwork.css`](../../packages/style/src/artwork.css). Grain parameters
  describe the source effect; use the exported artwork for exact Figma noise.

## Typography

Loaded via OFL Google Fonts in all four app HTML entrypoints:

- **Primary display & UI (`--sdr-font-sans`):** `Schibsted Grotesk` (400–900)
- **Editorial & metrics (`--sdr-font-serif`):** `Cormorant` (300–500, italic 300 and 400)
- **Technical & metadata (`--sdr-font-mono`):** `Geist Mono` (300–700)
- **Hero & Notes Mode accent (`--sdr-font-accent`):** `Caveat` (400, 700)

The 245 Figma text styles are grouped into [UI](../../packages/style/src/type-ui.css),
[editorial](../../packages/style/src/type-editorial.css) and
[monospace](../../packages/style/src/type-mono.css) tokens. Each `--sdr-type-*` is a CSS `font`
shorthand. Apply its matching `--sdr-tracking-*` or `--sdr-decoration-*` when present:

```css
.value {
  font: var(--sdr-type-metric-value-48);
  letter-spacing: var(--sdr-tracking-metric-value-48);
}
```

## Brand mark & primitives

- **Locked brand mark (`06 · Reference Index Grid`):** bundled locally in
  `packages/style/src/assets/brand-mark.svg` (exported as `@staleco/sdr-style/brand-mark.svg`) and
  copied to `/favicon.svg` in all four apps. Keep the copies byte-identical.
- **Icons:** `Icon` accepts typed `IconName` values from the
  [native 24×24 paths](../../packages/components/src/brand/icon-paths.ts). It inherits `currentColor`.
  Supply `label` for a meaningful standalone icon. Name an icon-only button on the button itself.
- **Brand:** `BrandMark`, `BrandLockup`, `TricolorStripe`, `ThemeArtwork`, `ProviderMark` and
  `ProviderButton`. Google retains its official colors; GitHub uses `--sdr-ink-provider-github`.

## Shared React components

Import from [`@staleco/sdr-components`](../../packages/components/src/index.ts). Apps provide
content, routes, identity, data and callbacks. The shared layer does not depend on Clerk or the BFF.

| Function | Components and usage |
| --- | --- |
| Actions | `Button`, `LinkButton`, `InlineArrowButton`, `ActionLink`, `SplitTileAction` (default inset or trailing `split` tile) |
| Navigation | `TopBar` with a compact disclosure, `NavigationRail`, `NavigationItem`, `NumberedRow`, `AccountFooter` |
| Forms | `FieldGroup`, `TextField`, `PasswordField`, `Checkbox`, `PermissionOption`, `VerificationCode` (controlled six-digit string; pass `name` for native submission) |
| Choices | `Segments`, `RangeSelector`, `SeriesFilter`, `FilterTabs` and `ThemeSelector` are controlled radio groups. Compose filters in `FilterBar`. |
| Display | `Avatar`, `Card` (optional mint, pink or gold bevel), `Pill`, `Badge`, `MetricCard`, `CapacityBar`, `DataRow`, `DataTable`, `SessionRows` |
| Charts | `QuotaDial`, `StatusDial`, `BarPlot`, `ChartLegend`. Use unique point and series labels; key point values by series label. |
| Code | `CliCommandStrip`, `CopyButton`, `CodePanel`, `SecretReveal` |
| Feedback | `InlineAlert`, `Warning`, `Divider`, `EmptyState`, `AccountAccess`, `AccountSummary` |

`useTheme` exposes a resolved `theme` and a persistent `preference`. Bind `ThemeSelector` to
`preference` and `setPreference` for Paper (`light`), Obsidian (`dark`) or `system`. System
follows OS changes until the user selects a concrete theme. All mounted controls in a document
share the selection. Dashboard passes the preference to Accounts when opening an editor;
browser storage is per origin. `DataTable` takes column renderers and a stable row key.
The first column identifies each row; narrow containers repeat the column labels beside values.

Keep a newly minted key only in the owner's in-memory state. `SecretReveal` copies on explicit
request. Its required `onDismiss` callback must clear that state and unmount the reveal.
Never put a secret in a URL, storage, logs, or an example.

## Dashboard Overview, API Keys and Usage

The [shell](../../apps/dashboard/src/components/DashboardShell.tsx) uses `NavigationRail` at
75rem and above and `TopBar` below it, with the `menu-lines` disclosure under 48rem. At
100rem the rail grows from 240px to 264px except on Usage and restricted workspace screens.
Escape and same-page selection return focus to the disclosure. Changing pages moves focus to
the main region unless the destination includes a fragment.

Import `@staleco/sdr-style/surfaces.css` alongside the tokens to use responsive Studio, Celadon,
mesh and registration-mark properties on `[data-sdr-artwork]`. Use `--sdr-grid-lines` for a
uniform grid or `--sdr-mesh-lines` for the emphasized major lines. The mesh keeps its pitch when
panels resize. These assets and primitives are shared across apps.

[Overview](../../apps/dashboard/src/overview/Overview.tsx) composes `MetricCard` with the `ledger`
treatment, a `DataTable` with a visually hidden caption, charts, range controls and `CodePanel`.
The optional `highlight` marks the first literal match without changing the copied text.
`--sdr-plot-height` and `--sdr-bar-width` resize `BarPlot` without changing its scale.
The presentation snapshot is not an API schema. A missing snapshot renders unavailable states;
only an explicit empty inventory shows the first-key prompt. The
[test fixtures](../../apps/dashboard/src/test/overview-fixtures.ts) are excluded from the app entry.

[API Keys](../../apps/dashboard/src/keys/KeyInventory.tsx) shares the page heading and masked
key cells with Overview. `FilterTabs` separates active, expiring and historical keys. Expiring
keys count toward capacity. On narrow screens a disclosure opens the scope filters.

[Mint API Key](../../apps/dashboard/src/keys/CreateKey.tsx) uses `PermissionOption` with the
`paper` treatment, `Segments` and `SecretReveal`. Configuration and reveal stack below 75rem.
The reveal accepts a warning, connection examples and a dismissal hint. Examples use the
literal `${SDR_API_KEY}` placeholder. The secret belongs to the mounted creation screen only;
dismissal, leaving the screen, a session change or a browser `pagehide` clears the reveal.
The [sample policy and responses](../../apps/dashboard/src/test/key-fixtures.ts) are test-only.

[Usage](../../apps/dashboard/src/usage/Usage.tsx) shares the daily quota metric with Overview.
`RangeSelector` changes the reporting window for request metrics, surface shares and per-key
totals. Today's quota stays fixed. `SeriesFilter` changes only the plotted series. `BarPlot`
accepts optional axis labels so narrow layouts can show fewer ticks without dropping buckets.
`ChartLegend` can pair counts with percentage meters. The distribution table reuses masked
key identities and scope badges. Only a confirmed first-key state offers onboarding;
[synthetic telemetry](../../apps/dashboard/src/test/usage-fixtures.ts) stays in tests.

## Settings and account actions

[Settings](../../apps/dashboard/src/settings/Settings.tsx) stacks the identity and preference
columns below 75rem and switches to a single column below 48rem. `AccountAccess` and
`AccountSummary` present waitlisted, inactive and suspended workspaces. `SessionRows` takes
device descriptions, a current ID and a revocation callback. The `concise` variant fits the
[Accounts cards](../../apps/accounts/src/manage/Panel.tsx). `sessionActivity` formats the same
location and activity details in confirmation prompts. In Dashboard, canceling device revocation
restores focus to the initiating control; successful revocation focuses the security heading.

Accounts clears the previous verification code after a successful resend. The resend control
returns after 30 seconds or when the user tries to verify the new code. Provider confirmation
requires a verified connection and appears only on the initial callback view. Clerk and routing
stay in the apps.

## Admin shell and Operations

The [Admin shell](../../apps/admin/src/routes/__root.tsx) keeps both navigation links visible
below 48rem by moving them to a second row. [Access screens](../../apps/admin/src/AdminAccess.tsx)
show the compact `BrandLockup` without protected navigation. [Operations](../../apps/admin/src/routes/index.tsx)
uses `SplitTileAction` for the Waitlist link and shows the Admin API's own liveness result.
An available Admin API does not establish mail delivery or waitlist availability.

The [Waitlist](../../apps/admin/src/waitlist/Waitlist.tsx) keeps global totals in two `ledger`
metrics while search and filters narrow only the address list. At 64rem and below,
[entries](../../apps/admin/src/waitlist/Entries.tsx) stack with explicit UTC dates. Wider screens
use [DataTable](../../packages/components/src/display/DataTable.tsx), whose optional `renderDetail`
places a full-width row immediately below the selected entry. In both layouts, removal focuses
Cancel. Escape or Cancel returns focus to that entry's Remove button. The
[management contract](bff-api.md#waitlist-management) supplies resend eligibility. The last
returned ID is the cursor for the next page.

Previous and Next move focus to the address directory so keyboard users can reach the new
results without traversing the header and email form. Submitting an invalid address focuses
the email field and links it to the inline error. Editing the address clears the error.

## Marketing collection

Import `SiteHeader`, `SiteFooter`, `HeroSection`, `ShowcaseSection`, `SpecimenMosaicSection`,
`ManifestoSection`, and `IndexSection` from
[`@staleco/sdr-components/marketing`](../../packages/components/src/marketing/index.ts).
This entry point keeps homepage sections and their styles separate. The shared entry point
also exports `isometricSealUrl` so Operations and the Marketing hero can reuse the same SVG.

- Navigation defaults to native links. Pass a `Link` component for client-side routing. Omit
  `signInHref` to hide sign-in in the header, mobile drawer and footer when Accounts is unavailable.
  Docs links, including `IndexSection`'s Explore Docs action,
  currently use `/capabilities` pending a dedicated documentation destination.
- The Marketing router marks the current section by path and hash, ignoring campaign parameters.
  The header keeps the segmented links at tablet widths. Below 640px the menu uses a modal
  dialog; Escape restores trigger focus and following a link closes the drawer.
- The app controls the footer's email, status, and callbacks. `error` indicates invalid input;
  `rateLimited` asks the visitor to wait a minute. If signup is paused or the app cannot confirm
  the request, `unavailable` asks the visitor to check back later and keeps their email editable
  without marking it invalid. `verifying`, `submitting` and `submitted` lock the field and button.
  The app supplies the themed security check through the optional `verification` slot. `verificationFailed`
  keeps the address editable and invites a fresh attempt. The app clears the address and
  shows `submitted` only after [confirmed intake](overview.md#waitlist-intake).
- The hero accepts a `videoSrc` override. Hero and manifesto refs let the app scope GSAP reveals;
  the `Plate`, `Dial`, and `Disc` props let it supply Motion wrappers. Without these wrappers,
  the sections render static elements.

## Marketing home artwork & theme parity

- Compare the homepage in both themes at 1920px, 1440px, 768px and 390px, plus the open menu at
  390 × 844. Use reduced motion for still comparisons. The compact showcase's Explore link
  extends past the illustrated grid and stays in document flow above the mosaic.
- The Signal-A × Format × Illoca home page artwork is exported from the SDR Figma `Website - Home`
  canvas (`lkrXhGd7s2xpvh8q2GUkc3`, node `101:2`) into [`marketing/assets`](../../packages/components/src/marketing/assets) (hero
  showreel illustration, theme-specific grid/paper/light backgrounds, archive stamp, isometric cube
  seal, globe, concentric rings, MCP bridge frame, and risograph specimen mosaic art).
- The specimen mosaic pairs the shared brand mark with a priority queue example. The index keys
  the orbital artwork to constraints, evidence, and trade-offs. Its legend is static; the rings
  and record turn on hover only when motion is allowed.
- `ThemeArtwork` renders paired light/dark Figma exports and
  switches them from `html[data-theme]`, keeping theme toggles reactive without duplicating theme
  state. `SplitTileAction` renders editorial CTAs as links, buttons, or custom router links.
- Theme semantics: dark muted text uses `#8A8A8A`; the folder index tab stays beige `#D8C8AE` in
  both themes; split-tile CTA buttons use the `#181818` / `#F4F2ED` / mint-tile pair in both themes;
  the home page index CTA switches from the light paper-shadow button to the dark split-tile
  button.
