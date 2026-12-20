# Reviewing filesystem safety in SDR Website

Neither the browser apps (`apps/marketing`, `apps/accounts`, `apps/dashboard`, `apps/admin`) nor
the `apps/dashboard` / `apps/admin` BFF Workers perform **runtime filesystem I/O**. Keep all Worker
and app runtime code strictly Web-standard and stateless so deployments stay portable and safe on
Cloudflare Workers.

Apply these rules whenever build tooling, code generation, scripts, or tests touch disk (such as
TanStack Router `routeTree.gen.ts` generation, design-token export scripts, Vite builds, or test
fixtures).

## Keep runtime and build tooling separate

- Do not introduce `node:fs` or other Node-only imports inside `apps/dashboard` or `apps/admin`
  BFF Worker runtime code, React components, or `packages/api-client`.
- Isolate any disk operations inside build configs (`vite.config.ts`), workspace scripts
  (`scripts/`), or test setup files, and document exact target paths.

## Safe local writes (codegen, scripts, and tests)

- Validate path inputs in custom scripts before reading or writing. Reject path traversal (`..`),
  NUL bytes, and unexpected absolute overrides when resolving relative paths.
- Never create, overwrite, or truncate developer-owned environment files (`.env`, `.env.local`,
  `.env.*.local`, `.dev.vars`) or unrelated user configuration files.
- Keep generated files (`routeTree.gen.ts`, Vite `dist/`, `.turbo/`, `.wrangler/`) deterministic
  and cleanly separated from hand-authored source files; never hand-edit generated route trees.
- Write temporary script outputs or test fixtures only inside isolated temporary directories
  (`mktemp -d` or `os.tmpdir()`), and clean up temporary artifacts even when tests fail.
- Avoid leaving partial files on write failure in custom scripts; write to a sibling temp file and
  rename atomically where supported, cleaning up only files owned by the operation.
