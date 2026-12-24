import { beforeEach, expect, it, vi } from "vitest";
import worker from "./index";

const authenticateRequest = vi.hoisted(() => vi.fn<(request: Request) => Promise<unknown>>());
vi.mock("@clerk/backend", () => ({ createClerkClient: () => ({ authenticateRequest }) }));

const userId = "user_test_dashboard";
const sessionId = "sess_test_dashboard";
const claims = { sub: userId, sid: sessionId };
const identity = { userId, sessionId, sessionStatus: null, sessionClaims: claims };
const signedIn = {
  status: "signed-in",
  isAuthenticated: true,
  tokenType: "session_token",
  toAuth: () => identity,
};
const env = {
  CLERK_SECRET_KEY: "sk_test_synthetic",
  CLERK_PUBLISHABLE_KEY: "pk_test_synthetic",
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

it("verifies credentials without query or referral data and returns only the user ID", async () => {
  authenticateRequest.mockResolvedValueOnce(signedIn);
  const response = await worker.fetch(request(), env);
  expect(response.status).toBe(200);
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  await expect(response.json()).resolves.toEqual({ data: { userId } });
  expect(authenticateRequest).toHaveBeenCalledWith(expect.any(Request), {
    acceptsToken: "session_token",
  });
  const credentials = authenticateRequest.mock.calls[0]?.[0];
  expect(credentials?.url).toBe("https://dashboard.example/api/me");
  expect(credentials?.headers.get("cookie")).toBe("__session=synthetic");
  expect(credentials?.headers.has("referer")).toBe(false);
  expect(credentials?.headers.has("x-user-id")).toBe(false);
  expect(env.SDR_API.fetch).not.toHaveBeenCalled();
});

it("allows an explicitly active session with matching claims", async () => {
  authenticateRequest.mockResolvedValueOnce({
    ...signedIn,
    toAuth: () => ({
      ...identity,
      sessionStatus: "active",
      sessionClaims: { ...claims, sts: "active" },
    }),
  });
  expect((await worker.fetch(request(), env)).status).toBe(200);
});

it("denies unavailable configuration before invoking Clerk", async () => {
  await expectDenied(await worker.fetch(request(), { ...env, CLERK_SECRET_KEY: " " }));
  await expectDenied(await worker.fetch(request(), { ...env, CLERK_PUBLISHABLE_KEY: undefined }));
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
  ["missing subject", { sessionClaims: { sid: sessionId } }],
  ["missing session", { sessionId: undefined, sessionClaims: { sub: userId } }],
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
