# SDR Website Design System

Shared tokens and brand assets live in [`packages/style`](../../packages/style), and shared React +
CSS Module UI primitives live in [`packages/components`](../../packages/components), synced to the
SDR Figma `Style` system (`lkrXhGd7s2xpvh8q2GUkc3`, node `2:2`).

## Color palette & themes

All tokens live in [`packages/style/src/tokens.css`](../../packages/style/src/tokens.css):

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

## Typography trio

Loaded via OFL Google Fonts in both app HTML entrypoints:

- **Primary display & UI (`--sdr-font-sans`):** `Schibsted Grotesk` (400–800)
- **Technical & metadata (`--sdr-font-mono`):** `Geist Mono` (400–600)
- **Hero & Notes Mode accent (`--sdr-font-accent`):** `Caveat` (400, 700)

## Brand mark & primitives

- **Locked brand mark (`06 · Reference Index Grid`):** bundled locally in
  `packages/style/src/assets/brand-mark.svg` (exported as `@staleco/sdr-style/brand-mark.svg`) and
  copied to `/favicon.svg` in both apps.
- **Exported primitives (`@staleco/sdr-components`):** `BrandMark`, `Button`, `LinkButton`, `Card`
  (supports 3px `mint` / `pink` / `gold` semantic top bevel strips), `Pill`, `ThemeToggle`,
  `SplitTileAction`, `ThemeArtwork`, `CliCommandStrip`, `useTheme`, and `useMediaQuery`.

## Marketing collection

Import `SiteHeader`, `SiteFooter`, `HeroSection`, `ShowcaseSection`, `SpecimenMosaicSection`,
`ManifestoSection`, and `IndexSection` from
[`@staleco/sdr-components/marketing`](../../packages/components/src/marketing/index.ts).
This entry point keeps homepage art and section styles out of the shared primitives entry point.

- Navigation defaults to native links. Pass a `Link` component for client-side routing and
  `signInHref` to the header and footer. The app controls the footer's email, status, and callbacks.
- The hero accepts a `videoSrc` override. Hero and manifesto refs let the app scope GSAP reveals;
  the `Plate`, `Dial`, and `Disc` props let it supply Motion wrappers. Without these wrappers,
  the sections render static elements.

## Marketing home artwork & theme parity

- The Signal-A × Format × Illoca home page artwork is exported from the SDR Figma `Marketing - Home`
  canvas (`lkrXhGd7s2xpvh8q2GUkc3`, node `101:2`) into [`marketing/assets`](../../packages/components/src/marketing/assets) (hero
  showreel illustration, theme-specific grid/paper/light backgrounds, archive stamp, isometric cube
  seal, globe, concentric rings, MCP bridge frame, and risograph specimen mosaic art).
- `ThemeArtwork` renders paired light/dark Figma exports and
  switches them from `html[data-theme]`, keeping theme toggles reactive without duplicating theme
  state. `SplitTileAction` renders editorial CTAs as links, buttons, or custom router links.
- Theme semantics: dark muted text uses `#8A8A8A`; the folder index tab stays beige `#D8C8AE` in
  both themes; split-tile CTA buttons use the `#181818` / `#F4F2ED` / mint-tile pair in both themes;
  the home page index CTA switches from the light paper-shadow button to the dark split-tile
  button.
