# SDR-0011: Synchronize theme preferences

- **Status:** Implemented
- **Last reviewed:** 2026-12-23
- **Decision:** [ADR-0004: Separate style foundations and React components](../decisions/0004-split-style-and-components-packages.md)

## Problem and workload

A person chooses Paper, Obsidian or System in Settings, then switches appearance from
the navigation bar or opens an Accounts editor. Every mounted control in one document
should agree. A change updates one root theme and notifies all subscribers. Theme
changes are user or OS events; peak subscriber counts and repaint costs are unmeasured.

## Constraints and assumptions

The preference is `light`, `dark` or `system`. The resolved theme is only `light`
or `dark`. The [style package](../../packages/style/src/theme.ts) uses DOM attributes
and origin-local storage without React. The [shared hook](../../packages/components/src/use-theme.ts)
owns React subscriptions. A document event does not broadcast to other tabs or origins.

## Design and execution flow

1. `readInitialTheme()` prefers a valid `html[data-theme]`, then a valid `sdr-theme`
   storage value, then dark. A preset root value therefore takes precedence over a
   stored color. [Dashboard startup](../../apps/dashboard/src/main.tsx) applies the
   initial resolved color.
2. `readThemePreference()` checks for System in `data-theme-preference` or the
   `sdr-follow-system` flag before falling back to the color. `useTheme` subscribes
   through `useSyncExternalStore`. In System mode it resolves
   [`prefers-color-scheme: dark`](../../packages/components/src/use-media-query.ts)
   again when the media query changes.
3. Selecting a preference updates the document and attempts to store or remove the
   System flag. Explicit colors apply immediately. A window `sdr:theme` event tells
   subscribers to reread the preference. The hook applies the resolved color to
   `data-theme` and `sdr-theme`. A binary toggle leaves System by choosing the
   opposite concrete color.
4. [Dashboard links](../../apps/dashboard/src/lib/accounts-url.ts) carry the preference,
   not just the rendered color, to `/manage`. [Accounts](../../apps/accounts/src/routes/manage.tsx)
   applies a [recognized value](../../apps/accounts/src/manage/account.ts) on its own
   origin. Choosing System survives this handoff even when both pages currently look
   identical. The Settings return does not copy changes back.

## Data structures, algorithms, and alternatives

Let `m` be mounted consumers and `t` all components in the relevant React tree.
Compare delivering a single change with fixed-size preference values. Exclude browser
style recalculation, paint and storage latency.

| Approach | Operation | Time | Extra space | Assumptions |
| --- | --- | --- | --- | --- |
| Document state and subscribed controls (chosen) | Notify consumers | O(m) worst-case listener work | O(m) subscriptions | One window listener per hook; no common app provider required. |
| Pass preference down the component tree | Propagate the new value | O(t) worst case | O(t) forwarded props | Every intervening component forwards the value and rerenders. |

The shared hook works in separate React trees and lets framework-independent code
read the same root color. The trade-off is per-consumer listeners and potentially
repeated writes of the same resolved color. CSS tokens handle descendant styling.

## Failure modes

| Detection | Effect | Recovery |
| --- | --- | --- |
| Missing or invalid stored color with no valid root color | Obsidian fallback | Choose a theme explicitly. |
| Storage access throws | DOM updates still work; persistence is uncertain | Choose again after reload. Check storage access if the preference keeps reverting. |
| Unrecognized `theme` in a management link | No preference imported | Use the local preference or reopen from Settings. |
| Another tab changes its preference | Mounted controls in this tab receive no `sdr:theme` event | Select locally; there is no live cross-tab contract. |

## Evidence and validation

- **Correctness:** [Theme tests](../../packages/components/src/components/ThemeToggle.test.tsx)
  check defaults, System across remounts, OS changes and explicit opt-out.
  [Dashboard tests](../../apps/dashboard/src/DashboardApp.test.tsx) check agreement
  between Settings and navigation and the outgoing Accounts link. [Marketing tests](../../packages/components/src/marketing/marketing.test.tsx)
  exercise the public header.
- **Performance:** Notification costs are derived. Mount increasing numbers of
  consumers in the same browser, alternate explicit and OS changes, and compare
  listener calls, storage writes and time to paint against prop propagation.
- **Revisit when:** Repeated writes become measurable, live cross-tab updates are
  required, or a server-owned preference must follow an account across origins.

## Related records

- [Shared component contract](../architecture/design-system.md#shared-react-components), [account management](0010-account-management.md), and [Marketing header](../../packages/components/src/marketing/SiteHeader.tsx)

[System index](README.md#system-index)
