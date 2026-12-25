import { afterEach, describe, expect, it, vi } from "vitest";
import { buildDocsHref, resolveDocsUrl } from "./docs-url";

afterEach(() => vi.unstubAllEnvs());

describe("docs-url", () => {
  it("returns undefined when unset and normalizes valid HTTPS docs URLs", () => {
    vi.stubEnv("DEV", false);
    expect(resolveDocsUrl(undefined)).toBeUndefined();
    expect(resolveDocsUrl("   ")).toBeUndefined();
    expect(resolveDocsUrl("https://docs.sdr.staleco.com/")).toBe("https://docs.sdr.staleco.com");
    expect(resolveDocsUrl("https://docs.sdr.staleco.com/reference/")).toBe(
      "https://docs.sdr.staleco.com/reference",
    );
  });

  it("rejects insecure, credentialed, malformed, and loopback destinations in production", () => {
    vi.stubEnv("DEV", false);
    for (const candidate of [
      "http://docs.sdr.staleco.com",
      "http://localhost:4321",
      "https://localhost",
      "https://docs.localhost",
      "https://user:pass@docs.sdr.staleco.com",
      "javascript:alert(1)",
      "not-a-url",
    ]) {
      expect(resolveDocsUrl(candidate)).toBeUndefined();
    }
  });

  it("allows loopback HTTP docs URLs in development and reads VITE_DOCS_URL", () => {
    vi.stubEnv("DEV", true);
    vi.stubEnv("VITE_DOCS_URL", "http://localhost:4321/docs/");
    expect(buildDocsHref()).toBe("http://localhost:4321/docs");
  });
});
