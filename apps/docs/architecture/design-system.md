# SDR Website Design System

Shared tokens and brand assets live in [`packages/style`](../../../packages/style), and shared React +
CSS Module UI primitives live in [`packages/components`](../../../packages/components), synced to the
SDR Figma `Style` system (`lkrXhGd7s2xpvh8q2GUkc3`, node `2:2`).

## Color palette & themes

All tokens live in [`packages/style/src/tokens.css`](../../../packages/style/src/tokens.css):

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
  (supports 3px `mint` / `pink` / `gold` semantic top bevel strips), `Pill`, `ThemeToggle`, and
  `useTheme`.
