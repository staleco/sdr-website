# Editing SDR Website documentation

Start with [README.md](../../README.md) and the files under `apps/docs/` (once scaffolded) to find the
authoritative page. For changes that affect placement or ownership, check
[information architecture](INFORMATION_ARCHITECTURE.md).

## Write for an SDR Website contributor or integrator

- Lead with the task, contract, or decision. Label planned behavior explicitly against
  [apps/docs/roadmap.md](../../apps/docs/roadmap.md) and actual files under `apps/` and `packages/`. Verify
  commands and workspace scripts against [package.json](../../package.json) and `turbo.json`.
- Prefer short, verifiable examples (e.g., `pnpm` workspace commands, synthetic BFF `/api/*`
  payloads, or CSS custom property usage) over vague descriptions. Clearly mark illustrative future
  examples.
- Use synthetic keys (`pk_test_example`, `sdr_dev_key_1`) and repo-relative paths. Never include
  real Clerk credentials, SDR API keys, private user data, or personal workstation paths.
- Explain why architectural constraints exist (for example, keeping `apps/marketing` free of Clerk
  auth, keeping `apps/dashboard` and `apps/admin` BFF Workers Web-standard, or routing browser
  requests through same-origin `/api/*`). Preserve rationale and deliberately deferred decisions
  during edits.
- Use repository-relative links. Avoid links tied to a particular workstation or external repo
  layout.

## Match the document type

- Keep `apps/docs/` concise, scannable Markdown readable without an agent or custom renderer.
- For `apps/dashboard` and `apps/admin` BFF `/api/*` routes use
  [API documentation style](API_DOCUMENTATION_STYLE.md).
- For architecture and deployment documents use
  [architecture guidance](../engineering/ARCHITECTURE_DOCUMENTATION.md).
- Review affected links, examples, and headings before handoff.
