import { beforeEach, expect, it, vi } from "vitest";
import { verifyClerkSession } from "./index";

const authenticateRequest = vi.hoisted(() => vi.fn());
vi.mock("@clerk/backend", () => ({ createClerkClient: () => ({ authenticateRequest }) }));

const env = {
  CLERK_SECRET_KEY: "sk_test_synthetic",
  CLERK_PUBLISHABLE_KEY: `pk_test_${btoa("clerk.example$")}`,
  CLERK_ISSUER: "https://clerk.example",
};
const origin = "https://dashboard.example";
const dashboard = { app: "dashboard", origin } as const;

beforeEach(() => {
  authenticateRequest.mockReset();
});

function request(headers: HeadersInit, target = origin) {
  return new Request(`${target}/api/me`, { headers });
}

it.each([
  { app: "dashboard", origin: "http://localhost:5175" },
  { app: "admin", origin: "http://localhost:5176" },
] as const)("accepts the configured $app development origin", async (application) => {
  const userId = "user_local";
  const sessionId = "sess_local";
  const claims = { iss: env.CLERK_ISSUER, azp: application.origin, sub: userId, sid: sessionId };
  authenticateRequest.mockResolvedValueOnce({
    status: "signed-in",
    isAuthenticated: true,
    tokenType: "session_token",
    toAuth: () => ({ userId, sessionId, sessionStatus: null, sessionClaims: claims }),
  });
  const req = request({ Cookie: "__session=test; __session_abcdefgh=test" }, application.origin);
  await expect(verifyClerkSession(req, env, application)).resolves.toEqual({ userId });
});

it.each([
  "http://localhost:5176",
  "http://dashboard.example",
  "https://*.example",
  "https://dashboard.example/",
  "https://dashboard.example?next",
  "https://dashboard.example#fragment",
  "https://user@dashboard.example",
  "https://dashboard.example,https://admin.example",
  "invalid",
])("rejects an invalid Dashboard origin: %s", async (value) => {
  const target = URL.canParse(value) ? new URL(value).origin : origin;
  const req = request({ Authorization: "Bearer test" }, target);
  await expect(verifyClerkSession(req, env, { ...dashboard, origin: value })).resolves.toBeNull();
  expect(authenticateRequest).not.toHaveBeenCalled();
});

it.each([
  { CLERK_ISSUER: "https://other.example" },
  { CLERK_ISSUER: "http://clerk.example" },
  { CLERK_ISSUER: "https://clerk.example/" },
  { CLERK_ISSUER: "https://clerk.example,https://other.example" },
  { CLERK_PUBLISHABLE_KEY: `pk_live_${btoa("clerk.example$")}` },
  { CLERK_SECRET_KEY: "sk_live_synthetic" },
])("rejects inconsistent instance settings (case %#)", async (settings) => {
  const req = request({ Authorization: "Bearer test" });
  await expect(verifyClerkSession(req, { ...env, ...settings }, dashboard)).resolves.toBeNull();
  expect(authenticateRequest).not.toHaveBeenCalled();
});

it.each<HeadersInit>([
  {},
  { Cookie: "__client_uat=1; __refresh_abc=test" },
  { Cookie: "__session=a; __session=b" },
  { Cookie: "__session=a; __session=a" },
  { Cookie: "__session=a; __session_abc=b" },
  { Cookie: "__session_abc=a; __session_def=b" },
  { Cookie: "__session=; __session_abc=b" },
  { Cookie: "__session_abc=a", Authorization: "Bearer a" },
  { Cookie: "__session=a", Authorization: "Basic b" },
  { Authorization: "Bearer a, Bearer b" },
  { Authorization: "Bearer a b" },
  { Authorization: "a" },
])("rejects missing or ambiguous credentials before Clerk (case %#)", async (headers) => {
  await expect(verifyClerkSession(request(headers), env, dashboard)).resolves.toBeNull();
  expect(authenticateRequest).not.toHaveBeenCalled();
});

it("returns null without throwing when Clerk verification or identity parsing fails", async () => {
  authenticateRequest.mockRejectedValueOnce(new Error("private jwks outage"));
  await expect(
    verifyClerkSession(request({ Authorization: "Bearer test" }), env, dashboard),
  ).resolves.toBeNull();

  authenticateRequest.mockResolvedValueOnce({
    status: "signed-in",
    isAuthenticated: true,
    tokenType: "session_token",
    toAuth: () => {
      throw new Error("private identity error");
    },
  });
  await expect(
    verifyClerkSession(request({ Authorization: "Bearer test" }), env, dashboard),
  ).resolves.toBeNull();
});
