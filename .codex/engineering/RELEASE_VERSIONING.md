# Reviewing SDR Website versions and releases

The private root [package.json](../../package.json) (`@staleco/sdr-web`) owns SDR Website's
version once the monorepo is scaffolded (along with Commitizen configuration if added for
Conventional Commits and release checks). The [Roadmap](../../apps/docs/roadmap.md) describes planned
increments, not a release history.

## For an approved release preparation

1. Establish scope from actual git changes across `apps/marketing`, `apps/accounts`,
   `apps/dashboard`, `apps/admin`, and `packages/*`. Identify any BFF `/api/*` contract changes,
   required `SDR` backend Worker deployments, Clerk configuration updates, or Cloudflare binding
   changes. Justify the SemVer bump; do not bump the version during ordinary feature work.
2. Keep version strings consistent across the root [package.json](../../package.json) and any
   workspace packages or release metadata that expose a release version.
3. Review [README.md](../../README.md),
   [BFF API Reference](../../apps/docs/architecture/bff-api.md),
   [Architecture](../../apps/docs/architecture/overview.md),
   [Deployment Guide](../../apps/docs/setup/deployment.md), and
   [Roadmap](../../apps/docs/roadmap.md) so documented behavior matches the release.
4. Confirm evidence for a clean install (`pnpm install --frozen-lockfile`), Biome lint
   (`pnpm lint`), strict typecheck (`pnpm typecheck`), production workspace builds (`pnpm build`),
   and the full test suite (`pnpm test`). Full-suite runs and Cloudflare deployments are
   developer-owned unless explicitly requested under [AGENTS.md](../../AGENTS.md).
5. Report any unresolved failures, known limitations, or missing deployment/binding checks before
   release.

Keep `"private": true` in root and internal workspace `package.json` files unless package
publication is explicitly decided. Never commit, tag, push, publish, or deploy as a side effect of
preparing release notes.
