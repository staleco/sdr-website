import { describe, expect, it } from "vitest";
import { createEnvLoader, loadDevVars, parseEnvFile } from "./dev-vars.ts";

describe("parseEnvFile", () => {
  it("parses comments, blank lines, export prefixes, and quoted values", () => {
    const parsed = parseEnvFile(
      [
        "# synthetic fixture only",
        "",
        "CLERK_SECRET_KEY=sk_test_placeholder",
        '  CLERK_PUBLISHABLE_KEY="pk_test_placeholder"  ',
        "export ADMIN_USER_IDS='user_a,user_b'",
        "TRAILING_COMMENT=value # ignored comment",
        "EMPTY=",
        "not an assignment",
        "=no_key",
        "1INVALID_KEY=value",
      ].join("\n"),
    );

    expect(parsed).toEqual({
      CLERK_SECRET_KEY: "sk_test_placeholder",
      CLERK_PUBLISHABLE_KEY: "pk_test_placeholder",
      ADMIN_USER_IDS: "user_a,user_b",
      TRAILING_COMMENT: "value",
      EMPTY: "",
    });
  });
});

describe("loadDevVars", () => {
  const keys = ["CLERK_SECRET_KEY", "ADMIN_USER_IDS"] as const;

  function readFileFrom(contents: Record<string, string>) {
    return async (path: string): Promise<string> => {
      const content = contents[path];
      if (content === undefined) {
        throw Object.assign(new Error(`${path} missing`), { code: "ENOENT" });
      }
      return content;
    };
  }

  it("copies only allowlisted keys, highest precedence file first", async () => {
    const env = await loadDevVars({
      files: ["/app/.dev.vars", "/repo/.env.local"],
      keys,
      readFile: readFileFrom({
        "/app/.dev.vars": "CLERK_SECRET_KEY=sk_test_first\nUNRELATED_SECRET=nope\n",
        "/repo/.env.local": "CLERK_SECRET_KEY=sk_test_second\nADMIN_USER_IDS=user_root\n",
      }),
    });

    expect(env).toEqual({
      CLERK_SECRET_KEY: "sk_test_first",
      ADMIN_USER_IDS: "user_root",
    });
  });

  it("skips missing files and lets the process environment win", async () => {
    const env = await loadDevVars({
      files: ["/app/.dev.vars", "/repo/.env.local"],
      keys,
      baseEnv: { CLERK_SECRET_KEY: "sk_test_from_shell" },
      readFile: readFileFrom({}),
    });

    expect(env).toEqual({ CLERK_SECRET_KEY: "sk_test_from_shell" });
  });

  it("rethrows read failures other than a missing file", async () => {
    await expect(
      loadDevVars({
        files: ["/app/.dev.vars"],
        keys,
        readFile: async () => {
          throw Object.assign(new Error("permission denied"), { code: "EACCES" });
        },
      }),
    ).rejects.toThrow("permission denied");
  });
});

describe("createEnvLoader", () => {
  it("caches until invalidated, then reloads from the files", async () => {
    const contents: Record<string, string> = {
      "/app/.dev.vars": "CLERK_SECRET_KEY=sk_test_first\n",
    };
    const loader = createEnvLoader({
      files: ["/app/.dev.vars"],
      keys: ["CLERK_SECRET_KEY"],
      readFile: async (path) => contents[path] ?? "",
    });

    const first = await loader.load();
    expect(first).toEqual({ CLERK_SECRET_KEY: "sk_test_first" });
    await expect(loader.load()).resolves.toBe(first);

    contents["/app/.dev.vars"] = "CLERK_SECRET_KEY=sk_test_second\n";
    await expect(loader.load()).resolves.toEqual({ CLERK_SECRET_KEY: "sk_test_first" });

    loader.invalidate();
    await expect(loader.load()).resolves.toEqual({ CLERK_SECRET_KEY: "sk_test_second" });
  });
});
