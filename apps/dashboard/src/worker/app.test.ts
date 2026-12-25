import { describe, expect, it } from "vitest";
import { createBffApp } from "./app";

describe("dashboard BFF app", () => {
  it("serves public health status on GET /api/health", async () => {
    const app = createBffApp({
      verifySession: async () => null,
    });

    const response = await app.request("/api/health");

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      data: { status: "ok", service: "sdr-dashboard-bff" },
    });
  });

  it("fails closed with 401 on GET /api/me when Clerk session is missing or invalid", async () => {
    const app = createBffApp({
      verifySession: async () => null,
    });

    const response = await app.request("/api/me");

    expect(response.status).toBe(401);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    await expect(response.json()).resolves.toEqual({
      error: { code: "unauthorized", message: "Authentication required" },
    });
  });

  it("treats a verifier exception as a non-cacheable authentication failure", async () => {
    const app = createBffApp({
      verifySession: async () => {
        throw new Error("private verifier details");
      },
    });
    const response = await app.request("/api/me");
    expect(response.status).toBe(401);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    await expect(response.json()).resolves.toEqual({
      error: { code: "unauthorized", message: "Authentication required" },
    });
  });

  it("returns verified userId on GET /api/me for an authenticated Clerk session", async () => {
    const app = createBffApp({
      verifySession: async () => ({ userId: "user_test_123" }),
    });

    const response = await app.request("/api/me");

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    await expect(response.json()).resolves.toEqual({
      data: { userId: "user_test_123" },
    });
  });

  it("returns 404 JSON envelope for unknown /api/* routes", async () => {
    const app = createBffApp({
      verifySession: async () => ({ userId: "user_test_123" }),
    });

    const response = await app.request("/api/unknown");

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({
      error: { code: "not_found", message: "API route not found" },
    });
  });

  it("attaches API security headers on public, authenticated, and error responses", async () => {
    const app = createBffApp({
      verifySession: async () => null,
    });
    for (const path of ["/api/health", "/api/me", "/api/unknown"]) {
      const response = await app.request(path);
      expect(response.headers.get("Content-Security-Policy")).toBe(
        "default-src 'none'; frame-ancestors 'none'",
      );
      expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
      expect(response.headers.get("X-Frame-Options")).toBe("DENY");
      expect(response.headers.get("Referrer-Policy")).toBe("no-referrer");
      expect(response.headers.get("Permissions-Policy")).toContain("camera=()");
    }
  });
});
