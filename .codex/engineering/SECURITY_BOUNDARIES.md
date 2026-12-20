# Reviewing SDR Website security boundaries

Use [Architecture](../../docs/architecture/overview.md) and
[BFF API Reference](../../docs/architecture/bff-api.md) as
the security contract. Trace every untrusted input from browser URLs, forms, headers, and cookies
through Clerk verification, the `apps/accounts` BFF Worker, and the SDR Service Binding.

## Authentication and BFF trust boundaries

1. **Public vs. protected apps and routes:** `apps/marketing` and `apps/accounts` sign-in/sign-up
   pages are public. All authenticated dashboard routes enforce Clerk route guards in the SPA, and
   **every** protected `/api/*` endpoint enforces server-side Clerk session verification
   (`@clerk/backend`) in the BFF Worker. Never rely on client-side route guards alone for
   authorization.
2. **Fail closed on auth:** If a Clerk session is missing, expired, malformed, or unverifiable,
   the BFF must return `401` immediately before touching the SDR Service Binding.
3. **Derive identity server-side:** Always extract the acting user ID from the verified Clerk
   session inside the BFF. Never trust a `userId`, account ID, or role supplied in a browser query
   string, request body, or custom header.
4. **Private Service Binding calls:** Forward authenticated account/key operations from the BFF to
   the SDR backend Worker over the Cloudflare Service Binding (`env.SDR_API`). Keep any internal
   service credentials strictly inside Worker secrets, never exposed to browser bundles.

## Environment variables and secret hygiene

- Treat every `VITE_*` variable (such as `VITE_CLERK_PUBLISHABLE_KEY`) as **public** browser code.
  Never prefix `CLERK_SECRET_KEY`, internal SDR service tokens, or webhook secrets with `VITE_`.
- Never persist plaintext user SDR API keys in `localStorage`, `sessionStorage`, IndexedDB,
  cookies, or error logs. When a user creates an SDR API key, display the raw secret once in
  memory and clear it on dismissal or navigation.
- Never echo raw session tokens, API keys, internal Worker bindings, or stack traces in HTTP
  responses, toast messages, or server logs.
- Use only synthetic keys in tests, `.env.example`, and docs. Never commit `.env*` or `.dev.vars`
  files.

## Browser and transport safety

- Validate post-login redirect targets to allow only relative same-origin paths (prevent open
  redirects).
- Avoid `dangerouslySetInnerHTML` and untrusted HTML injection; keep React escaping intact.
- Keep BFF routes same-origin under `apps/accounts` and avoid permissive wildcard CORS headers.
- Exercise both positive (valid Clerk session) and negative (missing/invalid session, cross-user
  attempt) cases in BFF tests for any auth or route change.
