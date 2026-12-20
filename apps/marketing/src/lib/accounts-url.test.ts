import { describe, expect, it } from "vitest";
import { buildAccountsHref, resolveAccountsUrl } from "./accounts-url";

describe("accounts-url", () => {
  it("falls back to localhost:5174 when unset or invalid", () => {
    expect(resolveAccountsUrl(undefined)).toBe("http://localhost:5174");
    expect(resolveAccountsUrl("")).toBe("http://localhost:5174");
    expect(resolveAccountsUrl("javascript:alert(1)")).toBe("http://localhost:5174");
    expect(resolveAccountsUrl("not-a-url")).toBe("http://localhost:5174");
  });

  it("normalizes valid http/https origins and builds route hrefs", () => {
    expect(resolveAccountsUrl("https://accounts.sdr.example///")).toBe(
      "https://accounts.sdr.example",
    );
    expect(buildAccountsHref("/sign-in", "https://accounts.sdr.example/")).toBe(
      "https://accounts.sdr.example/sign-in",
    );
    expect(buildAccountsHref("/", "https://accounts.sdr.example")).toBe(
      "https://accounts.sdr.example",
    );
  });
});
