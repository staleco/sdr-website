import { beforeEach, expect, it, vi } from "vitest";
import worker from "./index";

const authenticateRequest = vi.hoisted(() => vi.fn<(request: Request) => Promise<unknown>>());
vi.mock("@clerk/backend", () => ({ createClerkClient: () => ({ authenticateRequest }) }));

const origin = "https://dashboard.example";
const issuer = "https://clerk.example";
const userId = "user_test_dashboard";
const sessionId = "sess_test_dashboard";
const claims = { sub: userId, sid: sessionId, iss: issuer, azp: origin };
const identity = { userId, sessionId, sessionStatus: null, sessionClaims: claims };
const signedIn = {
  status: "signed-in",
  isAuthenticated: true,
  tokenType: "session_token",
  toAuth: () => identity,
};
const env = {
  CLERK_SECRET_KEY: "sk_test_synthetic",
  CLERK_PUBLISHABLE_KEY: `pk_test_${btoa("clerk.example$")}`,
  CLERK_ISSUER: issuer,
  DASHBOARD_ORIGIN: origin,
  SDR_API: { fetch: vi.fn() },
};

beforeEach(() => {
  authenticateRequest.mockReset();
  env.SDR_API.fetch.mockReset();
});

function request() {
  return new Request("https://dashboard.example/api/me?userId=user_other", {
    headers: {
      Cookie: "__session=synthetic; __refresh_abc=private; __clerk_handshake_nonce=private",
      Referer: "https://dashboard.example/settings?private=example",
      "X-User-Id": "user_other",
    },
  });
}

async function expectDenied(response: Response) {
  expect(response.status).toBe(401);
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  await expect(response.json()).resolves.toEqual({
    error: { code: "unauthorized", message: "Authentication required" },
  });
  expect(env.SDR_API.fetch).not.toHaveBeenCalled();
}

it("verifies credentials without query or referral data and returns only the user ID when SDR_API is unbound", async () => {
  authenticateRequest.mockResolvedValueOnce(signedIn);
  const response = await worker.fetch(request(), { ...env, SDR_API: undefined });
  expect(response.status).toBe(200);
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  await expect(response.json()).resolves.toEqual({ data: { userId } });
  expect(authenticateRequest).toHaveBeenCalledWith(expect.any(Request), {
    acceptsToken: "session_token",
    issuer,
    authorizedParties: [origin],
  });
  const credentials = authenticateRequest.mock.calls[0]?.[0];
  expect(credentials?.url).toBe("https://dashboard.example/api/me");
  expect(credentials?.headers.get("cookie")).toBe("__session=synthetic");
  expect(credentials?.headers.has("referer")).toBe(false);
  expect(credentials?.headers.has("x-user-id")).toBe(false);
});

it("allows an explicitly active session with matching claims and enriches membership via SDR_API", async () => {
  const account = {
    status: "active",
    tier: "free",
    limits: { maxActiveKeys: 5, requestsPerDay: 1000 },
  };
  env.SDR_API.fetch.mockResolvedValueOnce(Response.json({ data: account }));
  authenticateRequest.mockResolvedValueOnce({
    ...signedIn,
    toAuth: () => ({
      ...identity,
      sessionStatus: "active",
      sessionClaims: { ...claims, sts: "active" },
    }),
  });
  const response = await worker.fetch(request(), env);
  expect(response.status).toBe(200);
  await expect(response.json()).resolves.toEqual({ data: { userId, account } });
  expect(env.SDR_API.fetch).toHaveBeenCalledWith(
    "https://sdr-api.internal/internal/accounts/me",
    expect.objectContaining({ method: "GET" }),
  );
});

it("denies unavailable configuration before invoking Clerk", async () => {
  await expectDenied(await worker.fetch(request(), { ...env, CLERK_SECRET_KEY: " " }));
  await expectDenied(await worker.fetch(request(), { ...env, CLERK_PUBLISHABLE_KEY: undefined }));
  await expectDenied(await worker.fetch(request(), { ...env, CLERK_ISSUER: "" }));
  await expectDenied(await worker.fetch(request(), { ...env, DASHBOARD_ORIGIN: undefined }));
  expect(authenticateRequest).not.toHaveBeenCalled();
});

it("rejects another host even if forwarding headers assert the trusted one", async () => {
  const other = new Request("https://dashboard.staging.example/api/me", {
    headers: {
      Cookie: "__session=synthetic",
      Origin: origin,
      "X-Forwarded-Host": "dashboard.example",
    },
  });
  await expectDenied(await worker.fetch(other, env));
  expect(authenticateRequest).not.toHaveBeenCalled();
});

it.each(["signed-out", "handshake"])("rejects %s without consuming an identity", async (status) => {
  const toAuth = vi.fn(() => identity);
  authenticateRequest.mockResolvedValueOnce({ status, isAuthenticated: false, toAuth });
  await expectDenied(await worker.fetch(request(), env));
  expect(toAuth).not.toHaveBeenCalled();
});

it("denies an authenticated machine token even with matching user claims", async () => {
  authenticateRequest.mockResolvedValueOnce({ ...signedIn, tokenType: "m2m_token" });
  await expectDenied(await worker.fetch(request(), env));
});

it.each([
  ["missing claims", { sessionClaims: null }],
  ["missing subject", { sessionClaims: { ...claims, sub: undefined } }],
  ["missing session", { sessionId: undefined, sessionClaims: { ...claims, sid: undefined } }],
  ["another issuer", { sessionClaims: { ...claims, iss: "https://clerk.staging.example" } }],
  ["missing party", { sessionClaims: { ...claims, azp: undefined } }],
  ["Admin party", { sessionClaims: { ...claims, azp: "https://admin.example" } }],
  ["blank subject", { userId: " ", sessionClaims: { ...claims, sub: " " } }],
  ["non-string session", { sessionId: 1, sessionClaims: { ...claims, sid: 1 } }],
  ["different subject", { sessionClaims: { ...claims, sub: "user_other" } }],
  ["different session", { sessionClaims: { ...claims, sid: "sess_other" } }],
  ["pending session", { sessionStatus: "pending" }],
  ["pending claim", { sessionClaims: { ...claims, sts: "pending" } }],
  ["unexpected status", { sessionStatus: "expired" }],
])("rejects a signed-in result with %s", async (_, overrides) => {
  authenticateRequest.mockResolvedValueOnce({
    ...signedIn,
    toAuth: () => ({ ...identity, ...overrides }),
  });
  await expectDenied(await worker.fetch(request(), env));
});

it("sanitizes Clerk failures", async () => {
  authenticateRequest.mockRejectedValueOnce(new Error("private verifier details"));
  await expectDenied(await worker.fetch(request(), env));
});
