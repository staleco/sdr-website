import { describe, expect, it } from "vitest";
import { darwinReleaseToMacOSVersion, isWorkerdSupported } from "./macos.ts";

describe("darwinReleaseToMacOSVersion", () => {
  it("offsets Darwin kernel majors by nine", () => {
    expect(darwinReleaseToMacOSVersion("21.6.0")).toBe("12.6.0");
    expect(darwinReleaseToMacOSVersion("22.5.0")).toBe("13.5.0");
    expect(darwinReleaseToMacOSVersion("24.1.0")).toBe("15.1.0");
  });

  it("returns null for unparseable or pre-Darwin-20 releases", () => {
    expect(darwinReleaseToMacOSVersion("unknown")).toBeNull();
    expect(darwinReleaseToMacOSVersion("19.6.0")).toBeNull();
  });
});

describe("isWorkerdSupported", () => {
  it("rejects the macOS 12 host reported by the failing dev server", () => {
    expect(isWorkerdSupported({ platform: "darwin", release: "21.6.0" })).toBe(false);
  });

  it("accepts the documented macOS 13.5 minimum and newer", () => {
    expect(isWorkerdSupported({ platform: "darwin", release: "22.5.0" })).toBe(true);
    expect(isWorkerdSupported({ platform: "darwin", release: "22.4.9" })).toBe(false);
    expect(isWorkerdSupported({ platform: "darwin", release: "24.0.0" })).toBe(true);
  });

  it("treats non-darwin hosts and unknown releases as supported", () => {
    expect(isWorkerdSupported({ platform: "linux", release: "6.1.0" })).toBe(true);
    expect(isWorkerdSupported({ platform: "darwin", release: "19.6.0" })).toBe(true);
  });
});
