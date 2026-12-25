import { beforeEach, expect, it, vi } from "vitest";
import worker from "./index";

const authenticateRequest = vi.hoisted(() => vi.fn<(request: Request) => Promise<unknown>>());
vi.mock("@clerk/backend", () => ({ createClerkClient: () => ({ authenticateRequest }) }));

const origin = "https://admin.example";
const issuer = "https://clerk.example";
const userId = "user_test_admin";
const sessionId = "sess_test_admin";
const claims = { sub: userId, sid: sessionId, sts: "active", iss: issuer, azp: origin };
const identity = { userId, sessionId, sessionStatus: "active", sessionClaims: claims };
const signedIn = {
  status: "signed-in",
  isAuthenticated: true,
  tokenType: "session_token",
  toAuth: () => identity,
};
const review = vi.fn();
const env = {
  CLERK_SECRET_KEY: "sk_test_synthetic",
  CLERK_PUBLISHABLE_KEY: `pk_test_${btoa("clerk.example$")}`,
  CLERK_ISSUER: issuer,
  ADMIN_ORIGIN: origin,
  ADMIN_USER_IDS: userId,
  WAITLIST_ADMIN: { review },
  SDR_API: { fetch: vi.fn() },
};

beforeEach(() => {
  authenticateRequest.mockReset();
  review.mockReset().mockResolvedValue("ok");
  env.SDR_API.fetch.mockReset();
});

function post(query = "") {
  return new Request(`${origin}/api/admin/waitlist/add${query}`, {
    method: "POST",
    headers: {
      Origin: origin,
      "Content-Type": "application/json",
      Cookie:
        "__session_abc=synthetic; __client_uat_abc=1; __clerk_handshake=private; other=private",
      Referer: `${origin}/waitlist?private=example`,
      "X-User-Id": "user_other",
    },
    body: JSON.stringify({ email: "reader@example.test" }),
  });
}

async function expectDenied(response: Response, status: 401 | 403 = 401) {
  expect(response.status).toBe(status);
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  const error =
    status === 401
      ? { code: "unauthorized", message: "Authentication required" }
      : { code: "forbidden", message: "Admin access required" };
  await expect(response.json()).resolves.toEqual({ error });
  expect(review).not.toHaveBeenCalled();
  expect(env.SDR_API.fetch).not.toHaveBeenCalled();
}

it("keeps the original body for the authorized operation and derives the actor from Clerk", async () => {
  authenticateRequest.mockResolvedValueOnce(signedIn);
  const response = await worker.fetch(post(), env);
  expect(response.status).toBe(200);
  expect(authenticateRequest).toHaveBeenCalledWith(expect.any(Request), {
    acceptsToken: "session_token",
    issuer,
    authorizedParties: [origin],
  });
  const credentials = authenticateRequest.mock.calls[0]?.[0];
  expect(credentials?.method).toBe("POST");
  expect(credentials?.body).toBeNull();
  expect(credentials?.headers.get("cookie")).toBe("__session_abc=synthetic; __client_uat_abc=1");
  expect(credentials?.headers.has("referer")).toBe(false);
  expect(credentials?.headers.has("x-user-id")).toBe(false);
  expect(review).toHaveBeenCalledExactlyOnceWith({
    action: "add",
    email: "reader@example.test",
    actor: userId,
  });
});

it("omits the query from verification but still rejects it before dispatch", async () => {
  authenticateRequest.mockResolvedValueOnce(signedIn);
  const response = await worker.fetch(post("?private=example"), env);
  expect(authenticateRequest.mock.calls[0]?.[0].url).toBe(`${origin}/api/admin/waitlist/add`);
  expect(response.status).toBe(400);
  expect(review).not.toHaveBeenCalled();
});

it("checks the current allowlist even when Clerk omits optional session status", async () => {
  authenticateRequest.mockResolvedValue({
    ...signedIn,
    toAuth: () => ({
      userId,
      sessionId,
      sessionStatus: null,
      sessionClaims: { sub: userId, sid: sessionId, iss: issuer, azp: origin },
    }),
  });
  const me = () =>
    new Request(`${origin}/api/admin/me`, { headers: { Cookie: "__session=synthetic" } });
  const response = await worker.fetch(me(), env);
  expect(response.status).toBe(200);
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  await expect(response.json()).resolves.toEqual({ data: { userId, role: "admin" } });
  await expectDenied(await worker.fetch(post(), { ...env, ADMIN_USER_IDS: "user_other" }), 403);
  await expectDenied(await worker.fetch(me(), { ...env, ADMIN_USER_IDS: "" }), 403);
});

it("never calls Clerk or the private binding with incomplete trust settings", async () => {
  await expectDenied(await worker.fetch(post(), { ...env, CLERK_SECRET_KEY: undefined }));
  await expectDenied(await worker.fetch(post(), { ...env, CLERK_PUBLISHABLE_KEY: " " }));
  await expectDenied(await worker.fetch(post(), { ...env, ADMIN_ORIGIN: undefined }));
  await expectDenied(await worker.fetch(post(), { ...env, CLERK_ISSUER: undefined }));
  expect(authenticateRequest).not.toHaveBeenCalled();
});

it("rejects mixed credentials before reading the command or calling Clerk", async () => {
  const request = post();
  request.headers.set("Authorization", "Bearer synthetic");
  await expectDenied(await worker.fetch(request, env));
  expect(request.bodyUsed).toBe(false);
  expect(authenticateRequest).not.toHaveBeenCalled();
});

it("checks the current write origin separately from a verified Admin session", async () => {
  authenticateRequest.mockResolvedValueOnce(signedIn);
  const request = post();
  request.headers.set("Origin", "https://dashboard.example");
  const response = await worker.fetch(request, env);
  expect(response.status).toBe(403);
  expect(review).not.toHaveBeenCalled();
  expect(request.bodyUsed).toBe(false);
});

it.each(["signed-out", "handshake"])("denies %s before reading the body", async (status) => {
  authenticateRequest.mockResolvedValueOnce({ ...signedIn, status, isAuthenticated: false });
  const request = post();
  await expectDenied(await worker.fetch(request, env));
  expect(request.bodyUsed).toBe(false);
});

it("denies an authenticated API key even with an allowlisted user ID", async () => {
  authenticateRequest.mockResolvedValueOnce({ ...signedIn, tokenType: "api_key" });
  await expectDenied(await worker.fetch(post(), env));
});

it.each([
  ["missing claims", { sessionClaims: null }],
  ["missing session claim", { sessionClaims: { ...claims, sid: undefined } }],
  ["missing issuer", { sessionClaims: { ...claims, iss: undefined } }],
  ["another issuer", { sessionClaims: { ...claims, iss: "https://staging.example" } }],
  ["missing party", { sessionClaims: { ...claims, azp: undefined } }],
  ["Dashboard party", { sessionClaims: { ...claims, azp: "https://dashboard.example" } }],
  ["blank session", { sessionId: " ", sessionClaims: { ...claims, sid: " " } }],
  ["different subject", { sessionClaims: { ...claims, sub: "user_other" } }],
  ["different session", { sessionClaims: { ...claims, sid: "sess_other" } }],
  ["pending session", { sessionStatus: "pending" }],
  ["revoked session", { sessionStatus: "revoked" }],
  ["expired session", { sessionStatus: "expired" }],
  ["pending claim", { sessionClaims: { ...claims, sts: "pending" } }],
])("rejects an allowlisted ID with %s before dispatch", async (_, overrides) => {
  authenticateRequest.mockResolvedValueOnce({
    ...signedIn,
    toAuth: () => ({ ...identity, ...overrides }),
  });
  await expectDenied(await worker.fetch(post(), env));
});

it("sanitizes failures while reading the authenticated identity", async () => {
  authenticateRequest.mockResolvedValueOnce({
    ...signedIn,
    toAuth: () => {
      throw new Error("private verifier details");
    },
  });
  await expectDenied(await worker.fetch(post(), env));
});

it("sanitizes Clerk request verification failures before reading the body", async () => {
  authenticateRequest.mockRejectedValueOnce(new Error("private jwks failure"));
  const request = post();
  await expectDenied(await worker.fetch(request, env));
  expect(request.bodyUsed).toBe(false);
});
