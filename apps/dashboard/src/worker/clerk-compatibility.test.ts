import { verifyToken } from "@clerk/backend";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import worker from "./index";

// Clerk captures fetch at import time. Never fall through to the network.
const provider = vi.hoisted(() => {
  const requests: string[] = [];
  const keys: (JsonWebKey & { kid: string })[] = [];
  let status = 200;
  let respond: (() => Promise<Response>) | null = null;
  vi.stubGlobal("fetch", async (url: string) => {
    requests.push(url);
    if (url !== "https://api.clerk.com/v1/jwks") throw new Error("Unexpected SDK request");
    if (respond) return respond();
    if (status !== 200) return new Response(null, { status });
    return Response.json({ keys });
  });
  return {
    requests,
    keys,
    setStatus(next: number) {
      status = next;
    },
    setResponder(next: (() => Promise<Response>) | null) {
      respond = next;
    },
  };
});

const now = 1_800_000_000;
const origin = "https://dashboard.example";
const issuer = "clerk.example";
const env = {
  CLERK_SECRET_KEY: "sk_test_synthetic",
  CLERK_PUBLISHABLE_KEY: `pk_test_${btoa(`${issuer}$`)}`,
  CLERK_ISSUER: `https://${issuer}`,
  DASHBOARD_ORIGIN: origin,
};
const kid = "synthetic-key";
const userId = "user_synthetic";
const algorithm = "RSASSA-PKCS1-v1_5";
let keys: CryptoKeyPair;

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: now * 1000 });
  keys = await crypto.subtle.generateKey(
    {
      name: algorithm,
      modulusLength: 3072,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    false,
    ["sign", "verify"],
  );
  const jwk = await crypto.subtle.exportKey("jwk", keys.publicKey);
  provider.keys.push({ ...jwk, kid, use: "sig" });
});

afterEach(() => {
  for (const url of provider.requests.splice(0)) expect(url).toBe("https://api.clerk.com/v1/jwks");
});

afterAll(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

// Clerk 3.41 distinguishes session tokens from JWT templates using the signed cat header.
async function sign(
  overrides: Record<string, unknown> = {},
  cat = "cl_B7d4PD111AAA",
  signing: { kid: string; key: CryptoKey } = { kid, key: keys.privateKey },
) {
  const issuedAt = Math.floor(Date.now() / 1000);
  const header = { alg: "RS256", typ: "JWT", kid: signing.kid, cat };
  const claims = {
    iss: env.CLERK_ISSUER,
    azp: origin,
    sub: userId,
    sid: "sess_synthetic",
    iat: issuedAt,
    nbf: issuedAt - 5,
    exp: issuedAt + 60,
    ...overrides,
  };
  const input = [header, claims]
    .map((value) => Buffer.from(JSON.stringify(value)).toString("base64url"))
    .join(".");
  const signature = await crypto.subtle.sign(
    algorithm,
    signing.key,
    new TextEncoder().encode(input),
  );
  return `${input}.${Buffer.from(signature).toString("base64url")}`;
}

function me(headers: HeadersInit, secretKey = env.CLERK_SECRET_KEY) {
  return worker.fetch(new Request(`${origin}/api/me`, { headers }), {
    ...env,
    CLERK_SECRET_KEY: secretKey,
  });
}

it("accepts an active cookie session without exchanging other cookies", async () => {
  const token = await sign({ sts: "active" });
  const response = await me({
    Cookie: `__session=${token}; __client_uat=${now}; __clerk_db_jwt=test; __clerk_handshake_nonce=test`,
  });
  expect(response.status).toBe(200);
  await expect(response.json()).resolves.toEqual({ data: { userId } });
});

it("accepts a bearer session without optional status", async () => {
  const response = await me({ Authorization: `Bearer ${await sign()}` });
  expect(response.status).toBe(200);
  await expect(response.json()).resolves.toEqual({ data: { userId } });
});

it.each([
  ["missing issuer", () => sign({ iss: undefined })],
  ["a different environment's issuer", () => sign({ iss: "https://clerk.staging.example" })],
  ["a missing authorized party", () => sign({ azp: undefined })],
  ["an Admin token", () => sign({ azp: "https://admin.example" })],
  ["an unapproved sign-in origin", () => sign({ azp: "https://auth.example" })],
  ["a different port", () => sign({ azp: `${origin}:8443` })],
  ["a future session", () => sign({ nbf: now + 30 })],
  ["expired session", () => sign({ iat: now - 120, nbf: now - 125, exp: now - 60 })],
  ["pending session", () => sign({ sts: "pending" })],
  ["JWT template with session claims", () => sign({}, "cl_B7d4PD222AAA")],
  ["invalid signature", async () => (await sign()).replace(/[^.]+$/, (s) => "A".repeat(s.length))],
] as const)("denies %s", async (_, token) => {
  const response = await me({ Authorization: `Bearer ${await token()}` });
  expect(response.status).toBe(401);
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  await expect(response.json()).resolves.toEqual({
    error: { code: "unauthorized", message: "Authentication required" },
  });
});

it("denies a valid cookie from another party even with a matching current Origin", async () => {
  const token = await sign({ azp: "https://dashboard.staging.example" });
  const response = await me({
    Origin: origin,
    Cookie: `__session=${token}; __client_uat=${now}; __clerk_db_jwt=test`,
  });
  expect(response.status).toBe(401);
});

it("supports a 3072-bit pinned key independently of the Workers' JWKS configuration", async () => {
  const spki = await crypto.subtle.exportKey("spki", keys.publicKey);
  const body = Buffer.from(spki).toString("base64");
  const jwtKey = `-----BEGIN PUBLIC KEY-----\n${body}\n-----END PUBLIC KEY-----`;
  await expect(verifyToken(await sign(), { jwtKey })).resolves.toMatchObject({ sub: userId });
  expect(provider.requests).toHaveLength(0);
});

it("refreshes JWKS on key rotation and rejects retired or unknown key IDs", async () => {
  const scopeKey = "sk_test_synthetic_rotation";
  const initialKeys = [...provider.keys];
  const rotated = await crypto.subtle.generateKey(
    {
      name: algorithm,
      modulusLength: 3072,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    false,
    ["sign", "verify"],
  );
  const rotatedJwk = await crypto.subtle.exportKey("jwk", rotated.publicKey);
  try {
    provider.keys.splice(0, provider.keys.length, {
      ...rotatedJwk,
      kid: "rotated-key",
      use: "sig",
    });

    const rotatedToken = await sign({}, "cl_B7d4PD111AAA", {
      kid: "rotated-key",
      key: rotated.privateKey,
    });
    expect((await me({ Authorization: `Bearer ${rotatedToken}` }, scopeKey)).status).toBe(200);
    expect(provider.requests).toHaveLength(1);
    provider.requests.splice(0);

    expect((await me({ Authorization: `Bearer ${rotatedToken}` }, scopeKey)).status).toBe(200);
    expect(provider.requests).toHaveLength(0);

    const unknown = await sign({}, "cl_B7d4PD111AAA", {
      kid: "unknown-key",
      key: keys.privateKey,
    });
    const rejected = await me({ Authorization: `Bearer ${unknown}` }, scopeKey);
    expect(rejected.status).toBe(401);
    expect(rejected.headers.get("Cache-Control")).toBe("no-store");
    expect(provider.requests).toHaveLength(1);
  } finally {
    provider.keys.splice(0, provider.keys.length, ...initialKeys);
  }
});

it("supports overlapping keys during rotation and rejects retired keys after cache expiry", async () => {
  const scopeKey = "sk_test_synthetic_overlap";
  const initialJwk = await crypto.subtle.exportKey("jwk", keys.publicKey);
  const nextKeys = await crypto.subtle.generateKey(
    {
      name: algorithm,
      modulusLength: 3072,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    false,
    ["sign", "verify"],
  );
  const nextJwk = await crypto.subtle.exportKey("jwk", nextKeys.publicKey);
  try {
    provider.keys.splice(
      0,
      provider.keys.length,
      { ...initialJwk, kid, use: "sig" },
      { ...nextJwk, kid: "overlap-key", use: "sig" },
    );
    provider.requests.splice(0);

    expect((await me({ Authorization: `Bearer ${await sign()}` }, scopeKey)).status).toBe(200);
    const overlapToken = await sign({}, "cl_B7d4PD111AAA", {
      kid: "overlap-key",
      key: nextKeys.privateKey,
    });
    expect((await me({ Authorization: `Bearer ${overlapToken}` }, scopeKey)).status).toBe(200);
    expect(provider.requests).toHaveLength(1);

    provider.keys.splice(0, provider.keys.length, { ...nextJwk, kid: "overlap-key", use: "sig" });
    vi.advanceTimersByTime(5 * 60 * 1000);
    provider.requests.splice(0);

    expect((await me({ Authorization: `Bearer ${await sign()}` }, scopeKey)).status).toBe(401);
    expect(provider.requests).toHaveLength(1);
    const freshOverlap = await sign({}, "cl_B7d4PD111AAA", {
      kid: "overlap-key",
      key: nextKeys.privateKey,
    });
    expect((await me({ Authorization: `Bearer ${freshOverlap}` }, scopeKey)).status).toBe(200);
  } finally {
    vi.setSystemTime(now * 1000);
    provider.keys.splice(0, provider.keys.length, { ...initialJwk, kid, use: "sig" });
  }
});

it(
  "fails closed when JWKS returns an empty key set, malformed JSON, or network error",
  { timeout: 15_000 },
  async () => {
    const scopeKey = "sk_test_synthetic_jwks_errors";
    const initialKeys = [...provider.keys];
    try {
      provider.keys.splice(0);
      const missingKeyToken = await sign({}, "cl_B7d4PD111AAA", {
        kid: "empty-set-key",
        key: keys.privateKey,
      });
      const emptyRes = await me({ Authorization: `Bearer ${missingKeyToken}` }, scopeKey);
      expect(emptyRes.status).toBe(401);
      expect(emptyRes.headers.get("Cache-Control")).toBe("no-store");
      expect(provider.requests.splice(0)).toHaveLength(1);

      provider.setResponder(async () => new Response("not-json", { status: 200 }));
      const malformedToken = await sign({}, "cl_B7d4PD111AAA", {
        kid: "malformed-jwks-key",
        key: keys.privateKey,
      });
      const malformedRes = await me({ Authorization: `Bearer ${malformedToken}` }, scopeKey);
      expect(malformedRes.status).toBe(401);
      expect(malformedRes.headers.get("Cache-Control")).toBe("no-store");
      expect(provider.requests.splice(0)).toHaveLength(5);

      provider.setResponder(async () => {
        throw new TypeError("network failure");
      });
      const networkToken = await sign({}, "cl_B7d4PD111AAA", {
        kid: "network-error-key",
        key: keys.privateKey,
      });
      const networkRes = await me({ Authorization: `Bearer ${networkToken}` }, scopeKey);
      expect(networkRes.status).toBe(401);
      expect(networkRes.headers.get("Cache-Control")).toBe("no-store");
      expect(provider.requests.splice(0)).toHaveLength(5);
    } finally {
      provider.setResponder(null);
      provider.keys.splice(0, provider.keys.length, ...initialKeys);
    }
  },
);

it("bounds JWKS retries on upstream errors and fails closed", { timeout: 15_000 }, async () => {
  const scopeKey = "sk_test_synthetic_jwks_503";
  provider.setStatus(503);
  try {
    const token = await sign({}, "cl_B7d4PD111AAA", {
      kid: "outage-key",
      key: keys.privateKey,
    });
    const response = await me({ Authorization: `Bearer ${token}` }, scopeKey);
    expect(response.status).toBe(401);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    await expect(response.json()).resolves.toEqual({
      error: { code: "unauthorized", message: "Authentication required" },
    });
    expect(provider.requests).toHaveLength(5);
  } finally {
    provider.setStatus(200);
  }
});
