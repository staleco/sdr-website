import { Hono } from "hono";
import { describe, expect, it } from "vitest";
import type { DevVars } from "./dev-vars.ts";
import { createBffDispatcher, isApiRequest, requestPathname } from "./node-bff.ts";

function createStubApp(): Hono {
  const app = new Hono();
  app.get("/api/health", (c) => c.json({ data: { status: "ok" } }));
  return app;
}

describe("isApiRequest", () => {
  it("matches the BFF surface only", () => {
    expect(isApiRequest("/api")).toBe(true);
    expect(isApiRequest("/api/health")).toBe(true);
    expect(isApiRequest("/apix")).toBe(false);
    expect(isApiRequest("/")).toBe(false);
    expect(isApiRequest("/assets/main.js")).toBe(false);
  });
});

describe("requestPathname", () => {
  it("strips query strings and tolerates missing urls", () => {
    expect(requestPathname("/api/me?expand=1")).toBe("/api/me");
    expect(requestPathname(undefined)).toBe("/");
  });
});

describe("createBffDispatcher", () => {
  it("delegates to the Worker entry with the resolved environment", async () => {
    const seen: DevVars[] = [];
    const dispatch = createBffDispatcher({
      loadTarget: async () => createStubApp(),
      loadEnv: async () => {
        const env = { CLERK_SECRET_KEY: "sk_test_runtime" };
        seen.push(env);
        return env;
      },
    });

    const response = await dispatch(new Request("http://localhost/api/health"));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ data: { status: "ok" } });
    expect(seen).toEqual([{ CLERK_SECRET_KEY: "sk_test_runtime" }]);
  });

  it("returns a JSON 500 instead of crashing when the entry fails to load", async () => {
    const dispatch = createBffDispatcher({
      loadTarget: async () => {
        throw new Error("entry failed to load");
      },
      loadEnv: async () => ({}),
    });

    const response = await dispatch(new Request("http://localhost/api/health"));

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: { code: "dev_bff_failed", message: "entry failed to load" },
    });
  });

  it("returns a JSON 500 when the Worker handler throws", async () => {
    const dispatch = createBffDispatcher({
      loadTarget: async () => ({
        fetch: () => {
          throw new Error("handler exploded");
        },
      }),
      loadEnv: async () => ({}),
    });

    const response = await dispatch(new Request("http://localhost/api/me"));

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toMatchObject({
      error: { code: "dev_bff_failed" },
    });
  });
});
