import { describe, expect, it } from "vitest";
import { pickDevRuntime } from "./runtime.ts";

describe("pickDevRuntime", () => {
  it("falls back to Node on hosts that cannot run workerd", () => {
    const selection = pickDevRuntime({
      host: { platform: "darwin", release: "21.6.0" },
      requested: undefined,
    });

    expect(selection.runtime).toBe("node");
    expect(selection.reason).toContain("macOS 13.5+");
  });

  it("keeps workerd on supported hosts", () => {
    const selection = pickDevRuntime({
      host: { platform: "darwin", release: "22.5.0" },
      requested: undefined,
    });

    expect(selection.runtime).toBe("workerd");
  });

  it("honours an explicit override over host support", () => {
    const selection = pickDevRuntime({
      host: { platform: "darwin", release: "22.5.0" },
      requested: "node",
    });

    expect(selection.runtime).toBe("node");
    expect(selection.reason).toContain("SDR_DEV_RUNTIME");
  });

  it("rejects unknown override values", () => {
    expect(() => pickDevRuntime({ requested: "workers" })).toThrow(/Invalid SDR_DEV_RUNTIME/);
  });
});
